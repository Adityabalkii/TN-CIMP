import { createClient } from '@supabase/supabase-js'
import { classifyByRules } from '../lib/classifier'
import * as turf from '@turf/turf'
import * as fs from 'fs'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const HOTSPOT_TEMPLATES = [
  'Urgent: major pothole on {location} road causing frequent accidents',
  'Flooding after heavy rain near {location}, urgent action needed',
  'Fire hazard from exposed electrical wiring near {location}, dangerous situation',
  'Sewage overflow near {location} causing health emergency',
  'Water pipe burst flooding {location} street, urgent repair needed',
  'Transformer explosion risk near {location}, extremely dangerous',
  'Building near {location} declared unsafe, danger to residents',
  'Garbage dump catching fire near {location}, emergency response required',
  'Bridge near {location} partially collapsed, accident risk high',
  'Streetlight not working near {location} for over a month, safety risk',
  'Water shortage in {location} affecting hundreds of families',
  'Exposed electrical wire near {location} school entrance',
  'Broken drainage system causing waterlogging in {location}',
]

const BASELINE_CATEGORY_TEMPLATES = [
  'Pothole on {location} road needs repair',
  'Minor water leak near {location} tap needs attention',
  'Streetlight dim near {location}, requesting maintenance',
  'Garbage collection delayed in {location} this week',
  'Community requests better clinic hours in {location}',
  'School in {location} requests additional textbooks',
  'Minor drainage clog reported in {location}',
]

const BASELINE_GENERIC_TEMPLATES = [
  'General inquiry about local government services in {location}',
  'Request for information about welfare scheme enrollment in {location}',
  'Feedback about overall cleanliness in {location} area',
]

const LOCATIONS = ['main road', 'bus stand', 'market area', 'school zone', 'residential area', 'temple street', 'railway station', 'bridge area']

const HOTSPOT_STATUSES = ['open', 'in_progress', 'escalated', 'resolved']
const HOTSPOT_STATUS_WEIGHTS = [0.35, 0.30, 0.20, 0.15]

const BASELINE_STATUSES = ['open', 'in_progress', 'escalated', 'resolved']
const BASELINE_STATUS_WEIGHTS = [0.15, 0.10, 0.05, 0.70]

const SOURCES = ['app', 'whatsapp', 'field_officer']

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickWeighted<T>(items: T[], weights: number[]): T {
  const rand = Math.random()
  let cumulative = 0
  for (let i = 0; i < items.length; i++) {
    cumulative += weights[i]
    if (rand <= cumulative) return items[i]
  }
  return items[items.length - 1]
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomPastDate(maxDaysAgo: number): Date {
  const now = new Date()
  const daysAgo = randomInt(0, maxDaysAgo)
  const date = new Date(now)
  date.setDate(date.getDate() - daysAgo)
  return date
}

function calculateSlaDeadlineFrom(createdAt: Date, severity: number): string {
  const hoursMap: { [key: number]: number } = { 4: 6, 3: 24, 2: 72, 1: 168 }
  const hours = hoursMap[severity] || 168
  return new Date(createdAt.getTime() + hours * 60 * 60 * 1000).toISOString()
}

function generateHotspotText(): string {
  const template = pickRandom(HOTSPOT_TEMPLATES)
  return template.replace('{location}', pickRandom(LOCATIONS))
}

function generateBaselineText(): string {
  // 60% plain category complaints, 40% fully generic (no category match -> severity 1)
  const useGeneric = Math.random() < 0.4
  const template = useGeneric ? pickRandom(BASELINE_GENERIC_TEMPLATES) : pickRandom(BASELINE_CATEGORY_TEMPLATES)
  return template.replace('{location}', pickRandom(LOCATIONS))
}

// Generates a random point guaranteed to be inside the actual polygon shape,
// not just inside its bounding box. Retries if a generated point misses.
function randomPointInFeature(feature: any, maxAttempts = 50): [number, number] | null {
  const bbox = turf.bbox(feature)
  for (let i = 0; i < maxAttempts; i++) {
    const candidate = turf.randomPoint(1, { bbox }).features[0]
    if (turf.booleanPointInPolygon(candidate, feature)) {
      return candidate.geometry.coordinates as [number, number] // [lng, lat]
    }
  }
  return null // signals malformed/problematic polygon geometry
}

async function main() {
  console.log('Reading GeoJSON boundaries...')
  const geo = JSON.parse(fs.readFileSync('./public/tn-constituencies.geojson', 'utf-8'))
  const featureByName = new Map<string, any>()
  for (const f of geo.features) {
    featureByName.set(f.properties.AC_NAME1, f)
  }

  console.log('Fetching constituencies from Supabase...')
  const { data: constituencies, error } = await supabase
    .from('constituencies')
    .select('id, name, district')

  if (error || !constituencies) {
    console.error('Failed to fetch constituencies:', error)
    return
  }
  console.log(`Found ${constituencies.length} constituencies.`)

  // Pick 8-12 random hotspot constituencies
  const shuffled = [...constituencies].sort(() => Math.random() - 0.5)
  const hotspotCount = randomInt(8, 12)
  const hotspotIds = new Set(shuffled.slice(0, hotspotCount).map((c) => c.id))
  const hotspotNames = shuffled.slice(0, hotspotCount).map((c) => c.name)
  console.log(`Selected ${hotspotCount} hotspots:`, hotspotNames)

  const reports: any[] = []
  const geometryFailures: string[] = []

  for (const c of constituencies) {
    const feature = featureByName.get(c.name)
    if (!feature) {
      console.warn(`No GeoJSON boundary found for "${c.name}" — skipping.`)
      continue
    }

    const isHotspot = hotspotIds.has(c.id)
    const count = isHotspot ? randomInt(15, 30) : randomInt(3, 8)

    for (let i = 0; i < count; i++) {
      const point = randomPointInFeature(feature)
      if (!point) {
        geometryFailures.push(c.name)
        continue
      }
      const [lng, lat] = point

      const complaintText = isHotspot ? generateHotspotText() : generateBaselineText()
      const classification = classifyByRules(complaintText)
      const status = isHotspot
        ? pickWeighted(HOTSPOT_STATUSES, HOTSPOT_STATUS_WEIGHTS)
        : pickWeighted(BASELINE_STATUSES, BASELINE_STATUS_WEIGHTS)
      const createdAt = randomPastDate(56) // spread over last ~8 weeks
      const resolvedAt = status === 'resolved'
        ? new Date(Math.min(createdAt.getTime() + randomInt(1, 14) * 86400000, Date.now())).toISOString()
        : null

      reports.push({
        source: pickRandom(SOURCES),
        citizen_name: `Seed Citizen ${c.id}-${i + 1}`,
        citizen_phone: `9${String(Math.floor(100000000 + Math.random() * 900000000))}`,
        district: c.district,
        constituency: null, // old text column: left null, would violate check constraint otherwise
        constituency_id: c.id,
        lat,
        lng,
        raw_text: complaintText,
        category: classification.category,
        severity: classification.severity,
        department_id: classification.department_id,
        status,
        classified_by: 'rules',
        sla_deadline: calculateSlaDeadlineFrom(createdAt, classification.severity),
        created_at: createdAt.toISOString(),
        resolved_at: resolvedAt,
      })
    }
  }

  console.log(`Generated ${reports.length} reports.`)
  if (geometryFailures.length > 0) {
    console.warn(`Point-in-polygon generation failed ${geometryFailures.length} times for:`, [...new Set(geometryFailures)])
  }

  const batchSize = 50
  let inserted = 0
  for (let i = 0; i < reports.length; i += batchSize) {
    const batch = reports.slice(i, i + batchSize)
    const { error: insertError } = await supabase.from('reports').insert(batch)
    if (insertError) {
      console.error('Error inserting batch:', insertError)
      return
    }
    inserted += batch.length
    console.log(`Inserted ${inserted}/${reports.length}`)
  }

  console.log('Done seeding statewide report history.')
}

main()
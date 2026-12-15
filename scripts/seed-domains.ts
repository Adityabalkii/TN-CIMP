import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const PROJECT_TEMPLATES = [
  { text: 'Renovation of {location} Government School', category: 'education' },
  { text: '{location} Road Widening Project', category: 'transport' },
  { text: 'New Water Pipeline in {location}', category: 'water' },
  { text: 'Streetlight Installation, {location}', category: 'infrastructure' },
  { text: '{location} Drainage Improvement Works', category: 'infrastructure' },
  { text: 'Construction of Community Hall, {location}', category: 'civic' },
  { text: 'Upgrade of Primary Health Centre, {location}', category: 'health' },
  { text: '{location} Bridge Reconstruction', category: 'transport' },
  { text: 'Rural Electrification Project, {location}', category: 'infrastructure' },
  { text: 'Anganwadi Building Renovation, {location}', category: 'education' },
]

const ASSET_TEMPLATES = [
  { text: 'Primary Health Centre, {location}', type: 'health' },
  { text: 'Government School, {location}', type: 'education' },
  { text: 'Bridge on {location} Road', type: 'transport' },
  { text: 'Water Overhead Tank, {location}', type: 'water' },
  { text: 'Bus Stand, {location}', type: 'transport' },
  { text: 'Community Hall, {location}', type: 'civic' },
  { text: 'Public Library, {location}', type: 'education' },
  { text: 'Anganwadi Centre, {location}', type: 'education' },
]

const LOCATIONS = ['North', 'South', 'East', 'West', 'Central', 'Rural', 'Town']

const PROJECT_STATUSES = ['on_track', 'at_risk', 'delayed']
const PROJECT_STATUS_WEIGHTS = [0.55, 0.25, 0.2]

const ASSET_CONDITIONS = ['minor', 'major', 'critical']
const ASSET_CONDITION_WEIGHTS = [0.5, 0.35, 0.15]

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

function randomFutureDate(maxDaysAhead: number): Date {
  const now = new Date()
  const daysAhead = randomInt(30, maxDaysAhead)
  const date = new Date(now)
  date.setDate(date.getDate() + daysAhead)
  return date
}

async function main() {
  console.log('Fetching constituencies...')
  const { data: constituencies, error: fetchError } = await supabase
    .from('constituencies')
    .select('id, name, centroid_lat, centroid_lng')

  if (fetchError || !constituencies) {
    console.error('Failed to fetch constituencies:', fetchError)
    return
  }

  console.log(`Found ${constituencies.length} constituencies.`)

  const projects: any[] = []
  const assets: any[] = []

  for (const c of constituencies) {
    const projectCount = randomInt(3, 6)
    for (let i = 0; i < projectCount; i++) {
      const template = pickRandom(PROJECT_TEMPLATES)
      const location = pickRandom(LOCATIONS)
      const startDate = randomPastDate(365)
      projects.push({
        constituency_id: c.id,
        name: template.text.replace('{location}', location),
        category: template.category,
        status: pickWeighted(PROJECT_STATUSES, PROJECT_STATUS_WEIGHTS),
        start_date: startDate.toISOString().split('T')[0],
        target_date: randomFutureDate(365).toISOString().split('T')[0],
      })
    }

    const assetCount = randomInt(3, 6)
    for (let i = 0; i < assetCount; i++) {
      const template = pickRandom(ASSET_TEMPLATES)
      const location = pickRandom(LOCATIONS)
      const jitter = () => (Math.random() - 0.5) * 0.04
      assets.push({
        constituency_id: c.id,
        name: template.text.replace('{location}', location),
        type: template.type,
        condition: pickWeighted(ASSET_CONDITIONS, ASSET_CONDITION_WEIGHTS),
        lat: c.centroid_lat != null ? c.centroid_lat + jitter() : null,
        lng: c.centroid_lng != null ? c.centroid_lng + jitter() : null,
      })
    }
  }

  console.log(`Generated ${projects.length} projects, ${assets.length} assets.`)

  async function insertBatched(table: string, rows: any[]) {
    const batchSize = 50
    let inserted = 0
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize)
      const { error } = await supabase.from(table).insert(batch)
      if (error) {
        console.error(`Error inserting into ${table}:`, error)
        return
      }
      inserted += batch.length
      console.log(`${table}: inserted ${inserted}/${rows.length}`)
    }
  }

  await insertBatched('projects', projects)
  await insertBatched('assets', assets)

  console.log('Done seeding projects and assets.')
}

main()
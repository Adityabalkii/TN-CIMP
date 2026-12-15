import { createClient } from '@supabase/supabase-js'
import { classifyByRules, calculateSlaDeadline } from '../lib/classifier'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const CONSTITUENCIES = ['Andipatti', 'Periyakulam', 'Bodinayakanur', 'Cumbum']

const COMPLAINT_TEMPLATES = [
  'Pothole on {location} road causing accidents',
  'No water supply for {days} days in {location}',
  'Streetlight not working near {location} for {days} days',
  'Garbage not collected in {location} for over a week',
  'Open electrical wire hanging near {location}, urgent',
  'Government school in {location} missing textbooks',
  'Primary health center in {location} out of basic medicines',
  'Pension not credited for {location} residents',
  'Broken water pipe flooding {location} street',
  'Sewage overflow near {location} causing health hazard',
  'Bridge near {location} needs urgent repair',
  'Illegal dumping of waste near {location}',
  'Power outage in {location} for {days} hours',
  'Road widening work in {location} incomplete for months',
  'Drainage blocked in {location}, water logging issue',
]

const LOCATIONS = ['main road', 'bus stand', 'market area', 'school zone', 'residential area', 'temple street', 'railway station', 'bridge area']

const STATUSES = ['open', 'in_progress', 'escalated', 'resolved']
const STATUS_WEIGHTS = [0.4, 0.25, 0.15, 0.2] // 40% open, 25% in progress, 15% escalated, 20% resolved

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickWeightedStatus(): string {
  const rand = Math.random()
  let cumulative = 0
  for (let i = 0; i < STATUSES.length; i++) {
    cumulative += STATUS_WEIGHTS[i]
    if (rand <= cumulative) return STATUSES[i]
  }
  return 'open'
}

function randomDateInLast30Days(): Date {
  const now = new Date()
  const daysAgo = Math.floor(Math.random() * 30)
  const date = new Date(now)
  date.setDate(date.getDate() - daysAgo)
  return date
}

function generateComplaintText(): string {
  const template = pickRandom(COMPLAINT_TEMPLATES)
  const location = pickRandom(LOCATIONS)
  const days = Math.floor(Math.random() * 10) + 1
  return template.replace('{location}', location).replace('{days}', String(days))
}

async function seedReports(count: number) {
  console.log(`Generating ${count} fake reports...`)

  const reports = []

  for (let i = 0; i < count; i++) {
    const complaintText = generateComplaintText()
    const classification = classifyByRules(complaintText)
    const createdAt = randomDateInLast30Days()
    const status = pickWeightedStatus()
    const slaDeadline = calculateSlaDeadline(classification.severity)

    reports.push({
      source: pickRandom(['app', 'whatsapp', 'field_officer']),
      citizen_name: `Test Citizen ${i + 1}`,
      citizen_phone: `9${String(Math.floor(100000000 + Math.random() * 900000000))}`,
      district: 'Theni',
      constituency: pickRandom(CONSTITUENCIES),
      raw_text: complaintText,
      category: classification.category,
      severity: classification.severity,
      department_id: classification.department_id,
      status: status,
      classified_by: 'rules',
      sla_deadline: slaDeadline,
      created_at: createdAt.toISOString(),
      resolved_at: status === 'resolved' ? createdAt.toISOString() : null,
    })
  }

  console.log('Inserting into Supabase in batches...')

  const batchSize = 50
  let inserted = 0

  for (let i = 0; i < reports.length; i += batchSize) {
    const batch = reports.slice(i, i + batchSize)
    const { error } = await supabase.from('reports').insert(batch)

    if (error) {
      console.error('Error inserting batch:', error)
      return
    }

    inserted += batch.length
    console.log(`Inserted ${inserted}/${reports.length}`)
  }

  console.log('Done! Seeded', inserted, 'reports.')
}

const COUNT = 200
seedReports(COUNT)
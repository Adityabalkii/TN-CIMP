import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const CONFIRM = process.argv.includes('--confirm')
const WEEKS_OF_HISTORY = 10
const BATCH_SIZE = 500

// Real hotspots, from actual reports.constituency_id counts (verified via SQL)
const HOTSPOT_IDS = new Set([105, 127, 134, 130, 158, 185, 123, 42, 28, 147])

// ---- Tuning knobs ----
const HOTSPOT_TIER: [number, number] = [0.05, 0.25]
const BASELINE_TIER: [number, number] = [0.65, 0.92]
const DEPT_VARIANCE = 0.08
const METRIC_VARIANCE = 0.06
const WEEKLY_NOISE = 0.03
const TIER_FLOOR = 0.02
const TIER_CEIL = 0.97

type MetricDef = {
  name: string
  unit: string
  target: number
  worst: number
  best: number
  min: number
  max: number
  decimals: number
}

const DEPARTMENT_METRICS: Record<string, MetricDef[]> = {
  'Water Supply': [
    { name: 'lpcd', unit: 'liters/capita/day', target: 135, worst: 70, best: 145, min: 40, max: 200, decimals: 1 },
    { name: 'supply_duration_hours', unit: 'hours/day', target: 8, worst: 2, best: 9, min: 0.5, max: 12, decimals: 1 },
    { name: 'nrw_percent', unit: '%', target: 20, worst: 55, best: 12, min: 5, max: 70, decimals: 1 },
    { name: 'pipe_leak_count', unit: 'count/month', target: 5, worst: 25, best: 1, min: 1, max: 40, decimals: 0 },
  ],
  'Electricity': [
    { name: 'atc_losses_percent', unit: '%', target: 15, worst: 40, best: 8, min: 3, max: 60, decimals: 1 },
    { name: 'saifi', unit: 'interruptions/month', target: 5, worst: 18, best: 2, min: 1, max: 30, decimals: 0 },
    { name: 'saidi', unit: 'minutes/month', target: 400, worst: 1400, best: 200, min: 50, max: 2000, decimals: 0 },
    { name: 'load_shedding_hours', unit: 'hours/week', target: 1, worst: 6, best: 0.2, min: 0.1, max: 20, decimals: 1 },
  ],
  'Sanitation': [
    { name: 'collection_coverage_percent', unit: '%', target: 95, worst: 40, best: 98, min: 5, max: 99, decimals: 1 },
    { name: 'segregation_compliance_percent', unit: '%', target: 80, worst: 15, best: 85, min: 3, max: 99, decimals: 1 },
    { name: 'garbage_free_star_rating', unit: 'stars (1-7)', target: 5, worst: 1.3, best: 6.5, min: 1.2, max: 6.8, decimals: 1 },
    { name: 'drainage_blockage_frequency', unit: 'incidents/month', target: 2, worst: 9, best: 1, min: 1, max: 15, decimals: 0 },
  ],
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v))
}
function randBetween([lo, hi]: [number, number]) {
  return lo + Math.random() * (hi - lo)
}
function sym(amount: number) {
  return (Math.random() * 2 - 1) * amount
}
function round(v: number, decimals: number) {
  const f = Math.pow(10, decimals)
  return Math.round(v * f) / f
}

function valueAt(m: MetricDef, tier: number): number {
  const span = m.best - m.worst
  const jittered = m.worst + tier * span + sym(WEEKLY_NOISE) * Math.abs(span)
  return round(clamp(jittered, m.min, m.max), m.decimals)
}

function weeklyPeriodDates(weeks: number): string[] {
  const dates: string[] = []
  const now = new Date()
  for (let i = 0; i < weeks; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i * 7)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

async function countRows(): Promise<number | null> {
  const { count, error } = await supabase
    .from('department_metrics')
    .select('*', { count: 'exact', head: true })
  if (error) {
    console.error('Count failed:', error)
    return null
  }
  return count ?? 0
}

async function run() {
  const { data: departments, error: deptError } = await supabase
    .from('departments')
    .select('id, name')
    .in('name', Object.keys(DEPARTMENT_METRICS))

  if (deptError || !departments || departments.length !== 3) {
    console.error('Failed to fetch expected 3 departments:', deptError, departments)
    return
  }

  const { data: constituencies, error: constError } = await supabase
    .from('constituencies')
    .select('id')

  if (constError || !constituencies || constituencies.length === 0) {
    console.error('Failed to fetch constituencies:', constError)
    return
  }

  const deptIdByName = Object.fromEntries(departments.map((d) => [d.name, d.id]))
  const periods = weeklyPeriodDates(WEEKS_OF_HISTORY)

  const rows: Record<string, unknown>[] = []

  for (const c of constituencies) {
    const isHotspot = HOTSPOT_IDS.has(c.id)
    const constTier = randBetween(isHotspot ? HOTSPOT_TIER : BASELINE_TIER)

    for (const [deptName, metrics] of Object.entries(DEPARTMENT_METRICS)) {
      const deptTier = clamp(constTier + sym(DEPT_VARIANCE), TIER_FLOOR, TIER_CEIL)

      for (const m of metrics) {
        const metricTier = clamp(deptTier + sym(METRIC_VARIANCE), TIER_FLOOR, TIER_CEIL)
        for (const periodDate of periods) {
          rows.push({
            constituency_id: c.id,
            department_id: deptIdByName[deptName],
            metric_name: m.name,
            value: valueAt(m, metricTier),
            unit: m.unit,
            target_value: m.target,
            period_date: periodDate,
          })
        }
      }
    }
  }

  console.log(`Generated ${rows.length} rows for ${constituencies.length} constituencies.`)

  if (!CONFIRM) {
    console.log('\nDRY RUN: nothing was written or deleted.')
    console.log('To wipe department_metrics and insert these rows, run:')
    console.log('  npx tsx scripts/seed-metrics.ts --confirm')
    return
  }

  // ---------- DESTRUCTIVE SECTION: only department_metrics ----------
  const before = await countRows()
  if (before === null) return
  console.log(`\nRows in department_metrics before wipe: ${before}`)

  console.log('Deleting all rows from department_metrics...')
  const { error: delError } = await supabase
    .from('department_metrics')
    .delete()
    .not('id', 'is', null)

  if (delError) {
    console.error('Delete failed, aborting before insert:', delError)
    return
  }

  const afterDelete = await countRows()
  if (afterDelete === null) return
  if (afterDelete !== 0) {
    console.error(`ABORT: ${afterDelete} rows still remain after delete (likely blocked by RLS). Nothing inserted.`)
    return
  }
  console.log('Table is empty. Inserting new rows...')

  let inserted = 0
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE)
    const { error } = await supabase.from('department_metrics').insert(batch)
    if (error) {
      console.error(`Insert failed at offset ${i}. Re-run with --confirm to wipe and retry:`, error)
      return
    }
    inserted += batch.length
    if (inserted % 5000 === 0 || inserted === rows.length) {
      console.log(`Inserted ${inserted}/${rows.length}`)
    }
  }

  const finalCount = await countRows()
  console.log(`\nDone. Rows in department_metrics now: ${finalCount} (expected ${rows.length})`)
}

run()
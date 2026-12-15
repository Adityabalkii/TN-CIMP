import { createClient } from '@supabase/supabase-js'
import { classifyByRules, calculateSlaDeadline } from '../lib/classifier'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const CONFIRM = process.argv.includes('--confirm')
const BATCH_SIZE = 100
const TAG = 'DEMO-SEED'

// Same dates as the metric periods (4 Aug - 6 Oct 2026)
const START = new Date('2026-08-04T06:00:00Z').getTime()
const END = new Date('2026-10-06T18:00:00Z').getTime()

// 10 hotspots + 2 healthy contrast constituencies
const HOTSPOT_IDS = [105, 127, 134, 130, 158, 185, 123, 42, 28, 147]
const BASELINE_IDS = [6] // Royapuram; Alangulam is looked up by name below

const DEPARTMENT_NAMES = ['Water Supply', 'Electricity', 'Sanitation']

const LOCATIONS = ['main road', 'bus stand', 'market area', 'school zone', 'residential area', 'temple street', 'railway station', 'bridge area']

type IssueDef = { type: string; weight: number; texts: string[] }

const ISSUES: Record<string, IssueDef[]> = {
  'Water Supply': [
    { type: 'pipeline_leakage', weight: 0.35, texts: ['Main pipeline leaking near {loc}, water wasted for days', 'Pipe burst on {loc} street, supply interrupted'] },
    { type: 'no_water_supply', weight: 0.25, texts: ['No water supply for {days} days in {loc}', 'Taps dry in {loc} since {days} days, residents buying water'] },
    { type: 'poor_quality', weight: 0.2, texts: ['Muddy, foul-smelling tap water in {loc}', 'Contaminated drinking water supplied in {loc}'] },
    { type: 'low_pressure', weight: 0.2, texts: ['Very low water pressure in {loc}, upper floors get nothing', 'Water barely trickles from taps in {loc}'] },
  ],
  Electricity: [
    { type: 'power_outage', weight: 0.6, texts: ['Frequent power cuts in {loc}, outage lasted {days} hours', 'Long unannounced power outage in {loc}'] },
    { type: 'voltage_fluctuation', weight: 0.4, texts: ['Voltage fluctuation near {loc} damaging appliances', 'Low voltage in {loc} every evening'] },
  ],
  Sanitation: [
    { type: 'garbage_not_collected', weight: 0.45, texts: ['Garbage not collected in {loc} for {days} days', 'Overflowing garbage bins at {loc}, no pickup'] },
    { type: 'drain_blockage', weight: 0.35, texts: ['Drain blocked near {loc}, sewage overflowing', 'Clogged drainage in {loc} causing waterlogging'] },
    { type: 'foul_smell', weight: 0.2, texts: ['Strong foul smell from waste dump near {loc}', 'Unbearable stench near {loc} from open waste'] },
  ],
}

// Unlabeled complaints (no issue_type), so labeled counts stay a subset
const GENERIC_TEXTS: Record<string, string[]> = {
  'Water Supply': ['Water tank cleaning overdue in {loc}', 'Public tap damaged near {loc}'],
  Electricity: ['Streetlight not working near {loc} for {days} days', 'Electric pole leaning dangerously near {loc}'],
  Sanitation: ['Illegal dumping of waste near {loc}', 'Public toilet at {loc} not cleaned'],
}

const HOT_STATUS: [string, number][] = [['open', 0.4], ['in_progress', 0.25], ['escalated', 0.25], ['resolved', 0.1]]
const BASE_STATUS: [string, number][] = [['open', 0.1], ['in_progress', 0.1], ['escalated', 0], ['resolved', 0.8]]
const HOT_SEVERITY: [number, number][] = [[2, 0.2], [3, 0.4], [4, 0.4]]
const BASE_SEVERITY: [number, number][] = [[1, 0.6], [2, 0.4]]

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}
function pickWeighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0)
  let r = Math.random() * total
  for (const [v, w] of items) {
    r -= w
    if (r <= 0) return v
  }
  return items[items.length - 1][0]
}
function randInt(lo: number, hi: number) {
  return lo + Math.floor(Math.random() * (hi - lo + 1))
}
function randomDate(lateBias: boolean): Date {
  const r = Math.random()
  const t = lateBias ? 1 - Math.pow(r, 1.8) : r // hotspots: complaints cluster toward recent weeks
  return new Date(START + t * (END - START))
}
function fill(template: string) {
  return template.replace('{loc}', pick(LOCATIONS)).replace('{days}', String(randInt(2, 9)))
}

async function run() {
  const { data: departments, error: deptError } = await supabase
    .from('departments')
    .select('id, name')
    .in('name', DEPARTMENT_NAMES)
  if (deptError || !departments || departments.length !== 3) {
    console.error('Failed to fetch the 3 departments:', deptError, departments)
    return
  }
  const deptIdByName: Record<string, number> = Object.fromEntries(departments.map((d) => [d.name, d.id]))

  const { data: byId, error: idErr } = await supabase
    .from('constituencies')
    .select('id, name')
    .in('id', [...HOTSPOT_IDS, ...BASELINE_IDS])
  const { data: alangulam, error: nameErr } = await supabase
    .from('constituencies')
    .select('id, name')
    .eq('name', 'Alangulam')
  if (idErr || nameErr || !byId || !alangulam || alangulam.length !== 1 || byId.length !== HOTSPOT_IDS.length + BASELINE_IDS.length) {
    console.error('Constituency lookup failed:', idErr, nameErr, byId?.length, alangulam?.length)
    return
  }

  const nameById = new Map<number, string>()
  for (const c of [...byId, ...alangulam]) nameById.set(c.id, c.name)
  const baselineIds = new Set<number>([...BASELINE_IDS, alangulam[0].id])
  const targets = [...HOTSPOT_IDS, ...Array.from(baselineIds)]

  const rows: Record<string, unknown>[] = []
  const summary: { constituency: string; kind: string; dept: string; complaints: number; labeled: number; ratings: number }[] = []
  let seq = 0

  targets.forEach((cid, idx) => {
    const isBaseline = baselineIds.has(cid)
    const rich = !isBaseline && idx % 2 === 0 // rich = enough labeled reports to show the composition chart

    for (const deptName of DEPARTMENT_NAMES) {
      const complaints = isBaseline ? 5 : randInt(9, 11)
      const labeled = rich ? complaints - 1 : Math.min(3, complaints)
      const issues = ISSUES[deptName]

      for (let i = 0; i < complaints; i++) {
        const isLabeled = i < labeled
        let text: string
        let issueType: string | null = null
        if (isLabeled) {
          const issue = pickWeighted(issues.map((x) => [x, x.weight] as [IssueDef, number]))
          issueType = issue.type
          text = fill(pick(issue.texts))
        } else {
          text = fill(pick(GENERIC_TEXTS[deptName]))
        }

        const severity = pickWeighted(isBaseline ? BASE_SEVERITY : HOT_SEVERITY)
        const status = pickWeighted(isBaseline ? BASE_STATUS : HOT_STATUS)
        const createdAt = randomDate(!isBaseline)
        const resolvedAt =
          status === 'resolved'
            ? new Date(Math.min(createdAt.getTime() + randInt(1, 4) * 86400000, Date.now()))
            : null
        const source = isLabeled ? 'app' : pick(['whatsapp', 'field_officer'])

        seq++
        rows.push({
          source,
          report_type: isLabeled ? 'structured' : source === 'field_officer' ? 'field' : 'freeform',
          citizen_name: `${TAG} ${seq}`,
          constituency_id: cid,
          department_id: deptIdByName[deptName],
          raw_text: text,
          category: classifyByRules(text).category,
          severity,
          status,
          issue_type: issueType,
          classified_by: 'rules',
          sla_deadline: calculateSlaDeadline(severity),
          created_at: createdAt.toISOString(),
          resolved_at: resolvedAt ? resolvedAt.toISOString() : null,
        })
      }

      // Rating-only rows (no text, no severity): feed the satisfaction half of the citizen signal
      const ratings = 3
      for (let i = 0; i < ratings; i++) {
        seq++
        rows.push({
          source: 'app',
          report_type: 'structured',
          citizen_name: `${TAG} ${seq}`,
          constituency_id: cid,
          department_id: deptIdByName[deptName],
          raw_text: null,
          satisfaction_rating: isBaseline ? randInt(4, 5) : randInt(1, 3),
          status: 'resolved',
          classified_by: 'rules',
          created_at: randomDate(!isBaseline).toISOString(),
        })
      }

      summary.push({
        constituency: nameById.get(cid) ?? String(cid),
        kind: isBaseline ? 'baseline' : rich ? 'hotspot (chart)' : 'hotspot (limited)',
        dept: deptName,
        complaints,
        labeled,
        ratings,
      })
    }
  })

  console.log(`Generated ${rows.length} rows for ${targets.length} constituencies.\n`)
  console.table(summary)

  if (!CONFIRM) {
    console.log('\nDRY RUN: nothing was written.')
    console.log('To insert these rows, run:  npx tsx scripts/seed-demo-reports.ts --confirm')
    return
  }

  // Safety: never double-seed
  const { count: existing, error: countErr } = await supabase
    .from('reports')
    .select('*', { count: 'exact', head: true })
    .like('citizen_name', `${TAG}%`)
  if (countErr) {
    console.error('Could not check for existing demo rows, aborting:', countErr)
    return
  }
  if ((existing ?? 0) > 0) {
    console.error(`ABORT: ${existing} ${TAG} rows already exist. Delete them first (SQL in the instructions), then re-run.`)
    return
  }

  let inserted = 0
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE)
    const { error } = await supabase.from('reports').insert(batch)
    if (error) {
      console.error(`Insert failed at offset ${i}. Already inserted ${inserted}. Error:`, error)
      return
    }
    inserted += batch.length
    console.log(`Inserted ${inserted}/${rows.length}`)
  }
  console.log(`\nDone. Inserted ${inserted} ${TAG} rows.`)
}

run()
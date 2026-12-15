import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const METRICS_WEIGHT = 0.7
const CITIZEN_WEIGHT = 0.3

// Max points a single worst-case (severity 4, open) complaint can subtract
const MAX_SEVERITY_PENALTY = 60

const STATUS_PENALTY_WEIGHT: Record<string, number> = {
  open: 1.0,
  in_progress: 0.6,
  escalated: 1.3,
  resolved: 0.1,
}

type MetricRow = {
  metric_name: string
  value: number | null
  target_value: number | null
}

export type PeriodMetricRow = MetricRow & { period_date: string }

export type ReportRow = {
  severity: number | null
  status: string
  raw_text: string | null
  satisfaction_rating: number | null
}

export type MetricDirection = 'higher_better' | 'lower_better'

export const METRIC_DIRECTION: Record<string, MetricDirection> = {
  lpcd: 'higher_better',
  supply_duration_hours: 'higher_better',
  nrw_percent: 'lower_better',
  pipe_leak_count: 'lower_better',
  atc_losses_percent: 'lower_better',
  saifi: 'lower_better',
  saidi: 'lower_better',
  load_shedding_hours: 'lower_better',
  collection_coverage_percent: 'higher_better',
  segregation_compliance_percent: 'higher_better',
  garbage_free_star_rating: 'higher_better',
  drainage_blockage_frequency: 'lower_better',
}

// One line of the "where points were lost" breakdown.
// points is <= 0 (0 = on/better than target). pointsLost = -points.
// Invariant: 100 + sum(points) === composite score (unrounded).
export type Contribution = {
  key: string
  kind: 'metric' | 'citizen'
  label: string
  metric_name?: string
  value?: number
  target_value?: number
  direction?: MetricDirection
  itemScore: number // 0-100 performance score of this metric / of the citizen signal
  points: number
  pointsLost: number
}

export type HealthScoreResult = {
  score: number
  metricsScore: number | null
  citizenScore: number | null
  contributions: Contribution[]
}

// Returns a 0-100 performance score, or null if the metric can't be scored
// (unknown metric, missing value, missing/zero target). Null = exclude from average.
export function scoreMetric(row: MetricRow): number | null {
  const direction = METRIC_DIRECTION[row.metric_name]
  if (!direction) {
    console.warn(`Unknown metric "${row.metric_name}", excluded from score`)
    return null
  }
  if (!Number.isFinite(row.value) || !Number.isFinite(row.target_value) || row.target_value === 0) {
    return null
  }
  const value = row.value as number
  const target = row.target_value as number

  let raw: number
  if (direction === 'higher_better') {
    raw = (value / target) * 100
  } else {
    // value of 0 on a lower-is-better metric (e.g. zero leaks) is genuinely perfect
    raw = value <= 0 ? 100 : (target / value) * 100
  }

  return Math.max(0, Math.min(100, raw))
}

export type ScoredMetric = {
  metric_name: string
  value: number
  target_value: number
  direction: MetricDirection
  itemScore: number
}

export type MetricsDetail = { score: number; items: ScoredMetric[] }

// PURE. Keeps only the rows from the most recent period_date in the given rows.
export function latestPeriodRows<T extends { period_date: string }>(rows: T[]): T[] {
  if (rows.length === 0) return []
  let latest = rows[0].period_date
  for (const r of rows) if (r.period_date > latest) latest = r.period_date
  return rows.filter((r) => r.period_date === latest)
}

// PURE. Input: metric rows of ONE constituency+department for ONE period.
export function metricsDetailFromRows(metricRows: MetricRow[]): MetricsDetail | null {
  const items: ScoredMetric[] = []
  for (const row of metricRows) {
    const s = scoreMetric(row)
    if (s === null) continue
    items.push({
      metric_name: row.metric_name,
      value: row.value as number,
      target_value: row.target_value as number,
      direction: METRIC_DIRECTION[row.metric_name],
      itemScore: s,
    })
  }
  if (items.length === 0) return null
  const score = items.reduce((sum, i) => sum + i.itemScore, 0) / items.length
  return { score, items }
}

// PURE. Input: report rows of ONE constituency+department.
export function citizenScoreFromRows(rows: ReportRow[]): number | null {
  // No reports = no signal. Excluded from the composite, not scored as perfect.
  if (!rows || rows.length === 0) return null

  // Complaints = rows that carry text. Rating-only rows have none, so they are
  // not scored as complaints (they have no severity and would look like open severity-2 issues).
  const complaints = rows.filter((r) => r.raw_text !== null)

  // Ratings = any row with a 1-5 rating: rating-only rows, or taps where stars were set first.
  const ratings: number[] = rows
    .map((r) => r.satisfaction_rating)
    .filter((v): v is number => v !== null)

  const components: number[] = []

  if (complaints.length > 0) {
    const totalPenalty = complaints.reduce((sum, r) => {
      const severity = r.severity ?? 2
      const statusWeight = STATUS_PENALTY_WEIGHT[r.status] ?? 1.0
      const severityPenalty = (severity / 4) * MAX_SEVERITY_PENALTY
      return sum + severityPenalty * statusWeight
    }, 0)
    const avgPenalty = totalPenalty / complaints.length
    components.push(Math.max(0, Math.min(100, 100 - avgPenalty)))
  }

  if (ratings.length > 0) {
    const avgRating = ratings.reduce((sum, v) => sum + v, 0) / ratings.length
    components.push(((avgRating - 1) / 4) * 100) // 1 star = 0, 5 stars = 100
  }

  if (components.length === 0) return null

  return components.reduce((sum, c) => sum + c, 0) / components.length
}

function metricLabel(name: string) {
  return name.replace(/_/g, ' ')
}

// PURE. The ONE place the composite score and contributions are built.
// Used by the single-constituency panel AND by the peer ranking, so they cannot disagree.
export function assembleScore(
  metricsDetail: MetricsDetail | null,
  citizenScore: number | null,
  logContext = ''
): HealthScoreResult {
  const metricsScore = metricsDetail ? metricsDetail.score : null

  if (metricsScore === null && citizenScore === null) {
    return { score: 0, metricsScore: null, citizenScore: null, contributions: [] }
  }

  // Effective weights: when only one source exists it carries the full 100%.
  const bothExist = metricsScore !== null && citizenScore !== null
  const metricsWeight = bothExist ? METRICS_WEIGHT : 1
  const citizenWeight = bothExist ? CITIZEN_WEIGHT : 1

  let score: number
  if (bothExist) {
    score = metricsScore! * METRICS_WEIGHT + citizenScore! * CITIZEN_WEIGHT
  } else if (metricsScore !== null) {
    score = metricsScore
  } else {
    score = citizenScore!
  }

  // Each metric's share of the lost points: (100 - itemScore) * weight / metricCount.
  // Sum over metrics = (100 - metricsScore) * weight, so 100 + sum(all) = score exactly.
  const contributions: Contribution[] = []

  if (metricsDetail) {
    const n = metricsDetail.items.length
    for (const item of metricsDetail.items) {
      const pointsLost = ((100 - item.itemScore) * metricsWeight) / n
      contributions.push({
        key: `metric:${item.metric_name}`,
        kind: 'metric',
        label: metricLabel(item.metric_name),
        metric_name: item.metric_name,
        value: item.value,
        target_value: item.target_value,
        direction: item.direction,
        itemScore: item.itemScore,
        points: -pointsLost,
        pointsLost,
      })
    }
  }

  if (citizenScore !== null) {
    const pointsLost = (100 - citizenScore) * citizenWeight
    contributions.push({
      key: 'citizen',
      kind: 'citizen',
      label: 'citizen signal',
      itemScore: citizenScore,
      points: -pointsLost,
      pointsLost,
    })
  }

  contributions.sort((a, b) => b.pointsLost - a.pointsLost)

  // Guard: if this ever fires, the breakdown no longer matches the score (same class of bug as the inversion fix).
  const reconstructed = 100 + contributions.reduce((sum, c) => sum + c.points, 0)
  if (Math.abs(reconstructed - score) > 0.01) {
    console.warn(
      `Health score contribution mismatch (${logContext}): score=${score}, 100+sum(contributions)=${reconstructed}`
    )
  }

  return { score, metricsScore, citizenScore, contributions }
}

async function fetchMetricsDetail(constituencyId: number, departmentId: number): Promise<MetricsDetail | null> {
  const { data: latestPeriodRows, error: periodError } = await supabase
    .from('department_metrics')
    .select('period_date')
    .eq('constituency_id', constituencyId)
    .eq('department_id', departmentId)
    .order('period_date', { ascending: false })
    .limit(1)

  if (periodError || !latestPeriodRows || latestPeriodRows.length === 0) return null

  const latestPeriod = latestPeriodRows[0].period_date

  const { data: metricRows, error: metricsError } = await supabase
    .from('department_metrics')
    .select('metric_name, value, target_value')
    .eq('constituency_id', constituencyId)
    .eq('department_id', departmentId)
    .eq('period_date', latestPeriod)

  if (metricsError || !metricRows || metricRows.length === 0) return null

  return metricsDetailFromRows(metricRows)
}

async function fetchCitizenScore(constituencyId: number, departmentId: number): Promise<number | null> {
  // No report_type filter on purpose: structured, freeform and field reports all count.
  const { data: rows, error } = await supabase
    .from('reports')
    .select('severity, status, raw_text, satisfaction_rating')
    .eq('constituency_id', constituencyId)
    .eq('department_id', departmentId)

  if (error) {
    console.error('Error fetching reports for citizen score:', error)
    return null
  }

  return citizenScoreFromRows(rows ?? [])
}

export async function computeDepartmentHealthScore(
  constituencyId: number,
  departmentId: number
): Promise<HealthScoreResult> {
  const [metricsDetail, citizenScore] = await Promise.all([
    fetchMetricsDetail(constituencyId, departmentId),
    fetchCitizenScore(constituencyId, departmentId),
  ])
  return assembleScore(metricsDetail, citizenScore, `constituency ${constituencyId}, dept ${departmentId}`)
}
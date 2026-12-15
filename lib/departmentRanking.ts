import { supabase } from '@/lib/supabase'
import {
  assembleScore,
  citizenScoreFromRows,
  latestPeriodRows,
  metricsDetailFromRows,
  type PeriodMetricRow,
  type ReportRow,
} from '@/lib/departmentHealthScore'

const PAGE = 1000
const CACHE_MS = 60_000

export type RankResult = {
  rank: number | null // null = this constituency is not rankable (no scorable metrics)
  total: number // how many constituencies are ranked for this department
  score: number | null
}

// Supabase returns max 1000 rows per request, so page through.
async function fetchAllPages<T>(
  makeQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<T[] | null> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery(from, from + PAGE - 1)
    if (error || !data) return null
    all.push(...data)
    if (data.length < PAGE) break
  }
  return all
}

type MetricFetchRow = PeriodMetricRow & { constituency_id: number }
type ReportFetchRow = ReportRow & { constituency_id: number | null }

function groupBy<T>(rows: T[], keyOf: (r: T) => number | null): Map<number, T[]> {
  const map = new Map<number, T[]>()
  for (const r of rows) {
    const k = keyOf(r)
    if (k === null || k === undefined) continue
    const list = map.get(k)
    if (list) list.push(r)
    else map.set(k, [r])
  }
  return map
}

// constituency_id -> composite score, for every RANKABLE constituency of this department.
// Rankable = has at least one scorable metric. Citizen-only constituencies are excluded.
async function buildScoreMap(departmentId: number): Promise<Map<number, number> | null> {
  const metricRows = await fetchAllPages<MetricFetchRow>((from, to) =>
    supabase
      .from('department_metrics')
      .select('id, constituency_id, metric_name, value, target_value, period_date')
      .eq('department_id', departmentId)
      .order('id')
      .range(from, to)
  )
  if (!metricRows) return null

  const reportRows = await fetchAllPages<ReportFetchRow>((from, to) =>
    supabase
      .from('reports')
      .select('id, constituency_id, severity, status, raw_text, satisfaction_rating')
      .eq('department_id', departmentId)
      .order('id')
      .range(from, to)
  )
  if (!reportRows) return null

  const metricsByC = groupBy(metricRows, (r) => r.constituency_id)
  const reportsByC = groupBy(reportRows, (r) => r.constituency_id)

  const scores = new Map<number, number>()
  for (const [constituencyId, rows] of metricsByC) {
    // Same logic as the panel: latest period for this constituency+department only.
    const detail = metricsDetailFromRows(latestPeriodRows(rows))
    if (!detail) continue // missing/unscorable metrics: excluded, no crash
    const citizen = citizenScoreFromRows(reportsByC.get(constituencyId) ?? [])
    scores.set(constituencyId, assembleScore(detail, citizen).score)
  }
  return scores
}

const cache = new Map<number, { at: number; promise: Promise<Map<number, number> | null> }>()

function getScoreMap(departmentId: number) {
  const hit = cache.get(departmentId)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise
  const promise = buildScoreMap(departmentId)
  cache.set(departmentId, { at: Date.now(), promise })
  promise.then((m) => {
    if (m === null) cache.delete(departmentId) // don't cache failures
  })
  return promise
}

const round2 = (n: number) => Math.round(n * 100) / 100

// Standard competition ranking: ties share a rank (1, 2, 2, 4).
export async function rankDepartmentScore(
  constituencyId: number,
  departmentId: number
): Promise<RankResult | null> {
  const scores = await getScoreMap(departmentId)
  if (!scores) return null

  const mine = scores.get(constituencyId)
  if (mine === undefined) return { rank: null, total: scores.size, score: null }

  const mineR = round2(mine)
  let better = 0
  for (const s of scores.values()) if (round2(s) > mineR) better++

  return { rank: better + 1, total: scores.size, score: mine }
}
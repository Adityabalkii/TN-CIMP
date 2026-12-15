import { supabase } from '@/lib/supabase'

// Fewer labeled complaints than this = show a "limited data" note instead of a chart.
export const MIN_LABELED = 5

const ISSUE_LABELS: Record<string, string> = {
  no_water_supply: 'No water supply',
  poor_quality: 'Poor quality',
  low_pressure: 'Low pressure',
  pipeline_leakage: 'Pipeline leakage',
  power_outage: 'Power outage',
  foul_smell: 'Foul smell',
}

export function issueLabel(issueType: string): string {
  if (ISSUE_LABELS[issueType]) return ISSUE_LABELS[issueType]
  const s = issueType.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export type CompositionEntry = {
  issue_type: string
  label: string
  count: number
  pct: number // whole number; all pct values sum to exactly 100
}

export type Composition = {
  total: number
  limited: boolean
  entries: CompositionEntry[]
}

// PURE. Input: issue_type values of ONE constituency+department. Null/empty values are ignored.
// Percentages use the largest-remainder method so they always sum to exactly 100.
export function buildComposition(types: (string | null | undefined)[]): Composition {
  const counts = new Map<string, number>()
  for (const t of types) {
    if (!t) continue
    counts.set(t, (counts.get(t) ?? 0) + 1)
  }

  const total = Array.from(counts.values()).reduce((s, n) => s + n, 0)
  if (total === 0) return { total: 0, limited: true, entries: [] }

  const rows = Array.from(counts.entries())
    .map(([issue_type, count]) => {
      const exact = (count / total) * 100
      return { issue_type, count, floor: Math.floor(exact), remainder: exact - Math.floor(exact) }
    })
    .sort((a, b) => b.count - a.count || a.issue_type.localeCompare(b.issue_type))

  const leftover = 100 - rows.reduce((s, r) => s + r.floor, 0)
  const byRemainder = [...rows].sort((a, b) => b.remainder - a.remainder || b.count - a.count)
  const bonus = new Set(byRemainder.slice(0, leftover).map((r) => r.issue_type))

  const entries: CompositionEntry[] = rows.map((r) => ({
    issue_type: r.issue_type,
    label: issueLabel(r.issue_type),
    count: r.count,
    pct: r.floor + (bonus.has(r.issue_type) ? 1 : 0),
  }))

  return { total, limited: total < MIN_LABELED, entries }
}

export async function fetchComposition(constituencyId: number, departmentId: number): Promise<Composition | null> {
  const { data, error } = await supabase
    .from('reports')
    .select('issue_type')
    .eq('constituency_id', constituencyId)
    .eq('department_id', departmentId)
    .not('issue_type', 'is', null)

  if (error || !data) return null
  return buildComposition(data.map((r) => r.issue_type as string | null))
}
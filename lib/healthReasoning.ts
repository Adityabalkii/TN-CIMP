import type { Contribution } from '@/lib/departmentHealthScore'

// A factor is only named if it lost at least this many points.
export const NAME_THRESHOLD = 3
// Below this many total points lost, the department counts as healthy.
export const HEALTHY_THRESHOLD = 10

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

// Describes a contribution in plain English. Reads value/target only to fill in numbers,
// never to decide which factor is "worst" (that comes from pointsLost).
function describe(c: Contribution): string {
  if (c.kind === 'citizen') return 'weak citizen feedback (complaints and ratings)'

  const v = c.value as number
  const t = c.target_value as number
  const times = `${fmt(Math.round((v / t) * 10) / 10)}x target`

  switch (c.metric_name) {
    case 'lpcd':
      return `low per-capita water supply (${fmt(v)} LPCD vs target of ${fmt(t)})`
    case 'supply_duration_hours':
      return `short supply hours (${fmt(v)} hrs vs target of ${fmt(t)})`
    case 'nrw_percent':
      return `excessive water loss (NRW% at ${fmt(v)}%, ${times})`
    case 'pipe_leak_count':
      return `frequent pipe failures (${fmt(v)} leaks vs target of ${fmt(t)})`
    case 'atc_losses_percent':
      return `high power distribution losses (AT&C losses at ${fmt(v)}%, ${times})`
    case 'saifi':
      return `frequent power interruptions (SAIFI at ${fmt(v)}, ${times})`
    case 'saidi':
      return `long power outages (SAIDI at ${fmt(v)}, ${times})`
    case 'load_shedding_hours':
      return `excessive load shedding (${fmt(v)} hrs vs target of ${fmt(t)})`
    case 'collection_coverage_percent':
      return `low waste collection coverage (${fmt(v)}% vs target of ${fmt(t)}%)`
    case 'segregation_compliance_percent':
      return `poor waste segregation (${fmt(v)}% vs target of ${fmt(t)}%)`
    case 'garbage_free_star_rating':
      return `low garbage-free star rating (${fmt(v)} vs target of ${fmt(t)})`
    case 'drainage_blockage_frequency':
      return `frequent drainage blockages (${fmt(v)} vs target of ${fmt(t)})`
    default:
      return `${c.label} (${fmt(v)} vs target of ${fmt(t)})`
  }
}

function joinTwo(parts: string[]) {
  return parts.length === 2 ? `${parts[0]} and ${parts[1]}` : parts[0]
}

// Pure string logic. Input is the direction-aware contributions from computeDepartmentHealthScore.
export function buildReasoning(contributions: Contribution[]): string {
  if (contributions.length === 0) return 'Not enough data to explain this score.'

  const sorted = [...contributions].sort((a, b) => b.pointsLost - a.pointsLost)
  const totalLost = sorted.reduce((sum, c) => sum + c.pointsLost, 0)
  const named = sorted.filter((c) => c.pointsLost >= NAME_THRESHOLD).slice(0, 2)
  const healthy = totalLost < HEALTHY_THRESHOLD

  if (healthy) {
    if (named.length > 0) {
      return `Performing well, with minor losses from ${joinTwo(named.map(describe))}.`
    }
    // Healthy and nothing worth naming
    const hasMetrics = sorted.some((c) => c.kind === 'metric')
    const hasCitizen = sorted.some((c) => c.kind === 'citizen')
    if (totalLost < 0.05) {
      if (hasMetrics && hasCitizen) return 'All metrics meet or beat targets and citizen feedback is strong.'
      if (hasMetrics) return 'All metrics meet or beat targets; no citizen reports on record.'
      return 'Citizen feedback is strong; no metric data on record.'
    }
    return 'Performing well, with only minor losses spread across several factors.'
  }

  if (named.length === 0) return 'Points are being lost across several factors, none dominant.'
  return `Primarily driven by ${joinTwo(named.map(describe))}.`
}
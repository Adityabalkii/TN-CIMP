export type ReportForScoring = {
  status: string
  severity: number | null
}

export function calculateHealthScore(reports: ReportForScoring[]): number {
  if (reports.length === 0) return 100 // no reports = nothing wrong, treat as fully healthy

  const resolvedCount = reports.filter((r) => r.status === 'resolved').length
  const resolutionRate = resolvedCount / reports.length

  const severities = reports
    .map((r) => r.severity)
    .filter((s): s is number => s !== null)

  const avgSeverity =
    severities.length > 0
      ? severities.reduce((sum, s) => sum + s, 0) / severities.length
      : 1 // no classified severity = assume mild

  const resolutionScore = resolutionRate * 50
  const severityScore = (1 - (avgSeverity - 1) / 3) * 50

  return Math.round(resolutionScore + severityScore)
}

export type ConstituencyForScoring = {
  id: number
  name: string
}

export function calculateHealthScoresByConstituency(
  constituencies: ConstituencyForScoring[],
  reports: { constituency_id: number | null; status: string; severity: number | null }[]
): Record<string, number> {
  const grouped = new Map<number, { status: string; severity: number | null }[]>()

  for (const r of reports) {
    if (r.constituency_id === null) continue
    if (!grouped.has(r.constituency_id)) grouped.set(r.constituency_id, [])
    grouped.get(r.constituency_id)!.push({ status: r.status, severity: r.severity })
  }

  const result: Record<string, number> = {}
  for (const c of constituencies) {
    result[c.name] = calculateHealthScore(grouped.get(c.id) || [])
  }

  return result
}

export type ReportWithConstituencyId = {
  constituency_id: number | null
  status: string
}

export function groupReportsByConstituencyName(
  constituencies: ConstituencyForScoring[],
  reports: ReportWithConstituencyId[]
): Record<string, ReportWithConstituencyId[]> {
  const idToName = new Map(constituencies.map((c) => [c.id, c.name]))
  const grouped: Record<string, ReportWithConstituencyId[]> = {}

  for (const r of reports) {
    const name = r.constituency_id !== null ? idToName.get(r.constituency_id) : undefined
    const key = name || 'Unassigned'
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(r)
  }

  return grouped
}
'use client'
 
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
 
type Report = {
  constituency_id: number | null
  category: string | null
  status: string
  severity: number | null
  created_at: string
}
 
type Constituency = {
  id: number
  name: string
}
 
type KpiCardsProps = {
  filteredReports: Report[]
  constituencies: Constituency[]
  healthScores: Record<string, number>
  selectedConstituencyName: string | null // null means "All Constituencies"
}
 
function getColorForScore(score: number): string {
  if (score >= 75) return '#16a34a'
  if (score >= 50) return '#84cc16'
  if (score >= 25) return '#f97316'
  return '#dc2626'
}
 
/* ---------- Small inline icon set (no external deps) ---------- */
function IconHeart() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.6z" />
    </svg>
  )
}
function IconFlame() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 17a2.5 2.5 0 0 0 2.5-2.5c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7.5 7.5 0 1 1-15 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  )
}
function IconShield() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  )
}
function IconTrendUp() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  )
}
 
function CardShell({
  children,
  accentColor,
}: {
  children: React.ReactNode
  accentColor: string
}) {
  return (
    <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md hover:-translate-y-1 transition-all duration-300">
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{ background: `linear-gradient(90deg, ${accentColor}, transparent)` }}
      />
      {children}
    </div>
  )
}
 
export default function KpiCards({
  filteredReports,
  constituencies,
  healthScores,
  selectedConstituencyName,
}: KpiCardsProps) {
  // Health Score: either the selected constituency's own score, or the
  // average across all constituencies currently in scope. NOTE: when a
  // department filter narrows the data, constituencies with zero matching
  // reports default to 100 (per calculateHealthScore's design), which can
  // pull this average up — a known limitation, not a bug.
  const scopeHealthScore = selectedConstituencyName
    ? healthScores[selectedConstituencyName] ?? null
    : Math.round(
        Object.values(healthScores).reduce((sum, s) => sum + s, 0) /
          Math.max(Object.values(healthScores).length, 1)
      )
 
  // Issue Hotspots: total open/escalated count + breakdown by category
  const openIssues = filteredReports.filter((r) => r.status === 'open' || r.status === 'escalated')
  const categoryBreakdown: Record<string, number> = {}
  for (const r of openIssues) {
    const cat = r.category || 'Uncategorized'
    categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1
  }
  const topCategories = Object.entries(categoryBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
 
  // Vulnerable Areas: constituencies (within scope) with average severity >= 3.5
  const idToName = new Map(constituencies.map((c) => [c.id, c.name]))
  const severityByConstituency = new Map<number, number[]>()
  for (const r of filteredReports) {
    if (r.constituency_id === null || r.severity === null) continue
    if (!severityByConstituency.has(r.constituency_id)) severityByConstituency.set(r.constituency_id, [])
    severityByConstituency.get(r.constituency_id)!.push(r.severity)
  }
  let vulnerableAreasCount = 0
  for (const severities of severityByConstituency.values()) {
    const avg = severities.reduce((sum, s) => sum + s, 0) / severities.length
    if (avg >= 3.5) vulnerableAreasCount++
  }
 
  // Citizen Priority Zones: constituencies with rising report volume —
  // more reports in the last 7 days than in the 7 days before that.
  const now = new Date()
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000)
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000)
 
  const recentByConstituency = new Map<number, number>()
  const priorByConstituency = new Map<number, number>()
  for (const r of filteredReports) {
    if (r.constituency_id === null) continue
    const created = new Date(r.created_at)
    if (created >= sevenDaysAgo) {
      recentByConstituency.set(r.constituency_id, (recentByConstituency.get(r.constituency_id) || 0) + 1)
    } else if (created >= fourteenDaysAgo) {
      priorByConstituency.set(r.constituency_id, (priorByConstituency.get(r.constituency_id) || 0) + 1)
    }
  }
  let risingZonesCount = 0
  for (const [id, recentCount] of recentByConstituency.entries()) {
    const priorCount = priorByConstituency.get(id) || 0
    if (recentCount > priorCount && recentCount > 0) risingZonesCount++
  }
 
  const donutData = scopeHealthScore !== null
    ? [
        { name: 'Score', value: scopeHealthScore },
        { name: 'Remainder', value: 100 - scopeHealthScore },
      ]
    : []
 
  return (
    <div className="grid grid-cols-2 gap-4 mb-6">
      {/* Constituency Health Score */}
      <CardShell accentColor={scopeHealthScore !== null ? getColorForScore(scopeHealthScore) : '#94a3b8'}>
        <div className="flex items-center gap-2.5 mb-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${scopeHealthScore !== null ? getColorForScore(scopeHealthScore) : '#94a3b8'}18`,
              color: scopeHealthScore !== null ? getColorForScore(scopeHealthScore) : '#94a3b8',
            }}
          >
            <IconHeart />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">
            {selectedConstituencyName || 'Statewide'} Health
          </h4>
        </div>
        {scopeHealthScore !== null ? (
          <div className="relative" style={{ height: '140px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  innerRadius={45}
                  outerRadius={60}
                  startAngle={90}
                  endAngle={-270}
                  cornerRadius={8}
                  paddingAngle={2}
                >
                  <Cell fill={getColorForScore(scopeHealthScore)} />
                  <Cell fill="#f1f5f9" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-display font-bold text-[#1C2321]">{scopeHealthScore}</span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wide">/ 100</span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No data available.</p>
        )}
      </CardShell>
 
      {/* Issue Hotspots */}
      <CardShell accentColor="#F26522">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-orange-50 text-[#F26522]">
            <IconFlame />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">Issue Hotspots</h4>
        </div>
        <p className="text-3xl font-display font-bold text-[#F26522] mb-3">{openIssues.length}</p>
        <div className="space-y-2">
          {topCategories.map(([cat, count]) => (
            <div key={cat} className="flex items-center justify-between text-xs">
              <span className="text-slate-500">{cat}</span>
              <span className="font-semibold text-slate-700 bg-orange-50 rounded-full px-2 py-0.5 text-[11px]">{count}</span>
            </div>
          ))}
          {topCategories.length === 0 && <p className="text-xs text-slate-400">No open issues in scope.</p>}
        </div>
      </CardShell>
 
      {/* Vulnerable Areas */}
      <CardShell accentColor="#dc2626">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-red-50 text-red-500">
            <IconShield />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">Vulnerable Areas</h4>
        </div>
        <p className="text-3xl font-display font-bold text-red-500">{vulnerableAreasCount}</p>
        <p className="text-xs text-slate-400 mt-2">Average severity ≥ 3.5</p>
      </CardShell>
 
      {/* Citizen Priority Zones */}
      <CardShell accentColor="#E9A23B">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 text-[#E9A23B]">
            <IconTrendUp />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">Priority Zones</h4>
        </div>
        <p className="text-3xl font-display font-bold text-[#E9A23B]">{risingZonesCount}</p>
        <p className="text-xs text-slate-400 mt-2">Rising volume, last 7 days</p>
      </CardShell>
    </div>
  )
}
 
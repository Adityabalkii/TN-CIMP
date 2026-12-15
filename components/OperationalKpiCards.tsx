'use client'
 
type Props = {
  projects: { constituency_id: number; status: string }[]
  assets: { constituency_id: number; condition: string }[]
  schemes: { constituency_id: number; category: string; coverage_percent: number }[]
  selectedConstituencyId: string
}
 
function filterByConstituency<T extends { constituency_id: number }>(items: T[], id: string): T[] {
  if (id === 'all') return items
  return items.filter((i) => i.constituency_id === Number(id))
}
 
function IconClipboard() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" />
    </svg>
  )
}
function IconTool() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  )
}
function IconUsers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}
 
function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0
  return (
    <div className="h-1.5 flex-1 bg-slate-100 rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  )
}
 
export default function OperationalKpiCards({ projects, assets, schemes, selectedConstituencyId }: Props) {
  const p = filterByConstituency(projects, selectedConstituencyId)
  const a = filterByConstituency(assets, selectedConstituencyId)
  const s = filterByConstituency(schemes, selectedConstituencyId)
 
  const projectCounts = {
    on_track: p.filter((x) => x.status === 'on_track').length,
    at_risk: p.filter((x) => x.status === 'at_risk').length,
    delayed: p.filter((x) => x.status === 'delayed').length,
  }
  const projectMax = Math.max(projectCounts.on_track, projectCounts.at_risk, projectCounts.delayed, 1)
 
  const assetCounts = {
    minor: a.filter((x) => x.condition === 'minor').length,
    major: a.filter((x) => x.condition === 'major').length,
    critical: a.filter((x) => x.condition === 'critical').length,
  }
  const assetMax = Math.max(assetCounts.minor, assetCounts.major, assetCounts.critical, 1)
 
  const avgCoverage = s.length > 0
    ? Math.round(s.reduce((sum, x) => sum + x.coverage_percent, 0) / s.length)
    : null
 
  return (
    <div className="grid grid-cols-2 gap-4 mb-6">
      {/* Projects */}
      <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md hover:-translate-y-1 transition-all duration-300">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B6E5C] via-[#E9A23B] to-red-400" />
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-teal-50 text-[#0B6E5C]">
            <IconClipboard />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">Projects</h4>
        </div>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#0B6E5C] font-medium">On Track</span>
              <span className="font-semibold text-slate-700">{projectCounts.on_track}</span>
            </div>
            <Bar value={projectCounts.on_track} max={projectMax} color="#0B6E5C" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#E9A23B] font-medium">At Risk</span>
              <span className="font-semibold text-slate-700">{projectCounts.at_risk}</span>
            </div>
            <Bar value={projectCounts.at_risk} max={projectMax} color="#E9A23B" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-red-500 font-medium">Delayed</span>
              <span className="font-semibold text-slate-700">{projectCounts.delayed}</span>
            </div>
            <Bar value={projectCounts.delayed} max={projectMax} color="#ef4444" />
          </div>
        </div>
      </div>
 
      {/* Asset Condition */}
      <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md hover:-translate-y-1 transition-all duration-300">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B6E5C] via-[#E9A23B] to-red-400" />
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-teal-50 text-[#0B6E5C]">
            <IconTool />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">Asset Condition</h4>
        </div>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#0B6E5C] font-medium">Minor</span>
              <span className="font-semibold text-slate-700">{assetCounts.minor}</span>
            </div>
            <Bar value={assetCounts.minor} max={assetMax} color="#0B6E5C" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#E9A23B] font-medium">Major</span>
              <span className="font-semibold text-slate-700">{assetCounts.major}</span>
            </div>
            <Bar value={assetCounts.major} max={assetMax} color="#E9A23B" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-red-500 font-medium">Critical</span>
              <span className="font-semibold text-slate-700">{assetCounts.critical}</span>
            </div>
            <Bar value={assetCounts.critical} max={assetMax} color="#ef4444" />
          </div>
        </div>
      </div>
 
      {/* Welfare Coverage */}
      <div className="col-span-2 group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md hover:-translate-y-1 transition-all duration-300">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#E9A23B]" />
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-orange-50 text-[#F26522]">
            <IconUsers />
          </div>
          <h4 className="font-display font-semibold text-sm text-[#1C2321]">Welfare Coverage</h4>
        </div>
        <p className="text-3xl font-display font-bold bg-gradient-to-r from-[#F26522] to-[#E9A23B] bg-clip-text text-transparent">
          {avgCoverage !== null ? `${avgCoverage}%` : 'N/A'}
        </p>
        <p className="text-xs text-slate-400 mt-2">Average across {s.length} scheme{s.length !== 1 ? 's' : ''}</p>
      </div>
    </div>
  )
}
 
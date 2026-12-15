'use client'
 
type Report = {
  id: string
  constituency_id: number | null
  category: string | null
  status: string
  ai_summary: string | null
  updated_at: string
}
 
type Constituency = { id: number; name: string }
 
function timeAgo(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime()
  const hours = Math.floor(diffMs / 3600000)
  if (hours < 1) return 'Just now'
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}
 
export default function LiveInsightsFeed({ reports, constituencies }: { reports: Report[]; constituencies: Constituency[] }) {
  const idToName = new Map(constituencies.map((c) => [c.id, c.name]))
 
  const recent = reports
    .filter((r) => r.status === 'escalated' || r.status === 'resolved')
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 8)
 
  return (
    <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 mb-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B6E5C] via-[#E9A23B] to-[#F26522]" />
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-teal-50 text-[#0B6E5C] relative">
          <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0B6E5C] opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0B6E5C]" />
          </span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        </div>
        <h3 className="font-display font-semibold text-lg text-[#1C2321]">Live Insights</h3>
      </div>
 
      <div className="relative">
        {recent.length > 0 && (
          <div className="absolute left-[5px] top-2 bottom-2 w-px bg-slate-100" />
        )}
        <div className="space-y-0">
          {recent.map((r) => (
            <div
              key={r.id}
              className="relative flex justify-between items-start text-sm py-3 pl-6 rounded-lg hover:bg-orange-50/40 transition-colors"
            >
              <span
                className={`absolute left-0 top-[18px] w-2.5 h-2.5 rounded-full ring-4 ring-white ${
                  r.status === 'escalated' ? 'bg-red-500' : 'bg-[#0B6E5C]'
                }`}
              />
              <div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold mr-2 ${
                    r.status === 'escalated'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-teal-50 text-[#0B6E5C]'
                  }`}
                >
                  {r.status === 'escalated' ? 'Escalated' : 'Resolved'}
                </span>
                <span className="text-slate-600 font-medium">
                  {r.constituency_id ? idToName.get(r.constituency_id) || 'Unknown' : 'Unassigned'}
                </span>
                <span className="text-slate-400"> · {r.category || 'Uncategorized'}</span>
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap ml-4 pt-0.5">{timeAgo(r.updated_at)}</span>
            </div>
          ))}
          {recent.length === 0 && <p className="text-sm text-slate-400">No recent activity for this filter.</p>}
        </div>
      </div>
    </div>
  )
}
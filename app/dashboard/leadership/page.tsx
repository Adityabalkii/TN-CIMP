'use client'

import DepartmentDrilldownPanel from '@/components/DepartmentDrilldownPanel' 
import LiveInsightsFeed from '@/components/LiveInsightsFeed'
import OperationalKpiCards from '@/components/OperationalKpiCards'
import KpiCards from '@/components/KpiCards'
import StyledSelect from '@/components/Styledselect'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { fetchAllReportsFull, fetchAllRows, FullReport } from '@/lib/fetchAllReports'
import { calculateHealthScoresByConstituency, groupReportsByConstituencyName } from '@/lib/healthScore'
 
const TNMap = dynamic(() => import('@/components/TNMap'), { ssr: false })

// DEMO LOCK: the dropdowns only offer these, because only these have data in every feature.
// To unlock everything, set DEMO_LOCK to false.
const DEMO_LOCK = true
const DEMO_CONSTITUENCY_NAMES = new Set([
  'Singanallur',
  'Tiruttani',
  'Nannilam',
  'Manamadurai',
  'Sankari',
  'Gangavalli',
  'Royapuram',
  'Alangulam',
])
const DEMO_DEPARTMENT_ORDER = ['Water Supply', 'Electricity', 'Sanitation']
 
type Constituency = {
  id: number
  name: string
  population: number | null
  area: number | null
}
 
type Department = {
  id: number
  name: string
}
 
export default function LeadershipDashboardPage() {
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [allReports, setAllReports] = useState<FullReport[]>([])
  const [constituencies, setConstituencies] = useState<Constituency[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [selectedConstituencyId, setSelectedConstituencyId] = useState<string>('all')
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('all')
  const [projects, setProjects] = useState<{ constituency_id: number; status: string }[]>([])
  const [assets, setAssets] = useState<{ constituency_id: number; condition: string }[]>([])
  const [schemes, setSchemes] = useState<{ constituency_id: number; category: string; coverage_percent: number }[]>([])
  const router = useRouter()
 
  useEffect(() => {
    async function checkAuth() {
      const { data } = await supabase.auth.getSession()
      const userId = data.session?.user?.id
 
      if (!userId) {
        router.push('/login')
        return
      }
 
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single()
 
      if (profile?.role !== 'minister_cmo') {
        if (profile?.role === 'district_admin') router.push('/dashboard/district')
        else router.push('/dashboard')
        return
      }
 
      setChecking(false)
      loadAllData()
    }
    checkAuth()
  }, [router])
 
  async function loadAllData() {
    const [{ data: constituenciesData }, { data: departmentsData }, reportsData, projectsData, assetsData, schemesData] = await Promise.all([
      supabase.from('constituencies').select('id, name, population, area'),
      supabase.from('departments').select('id, name'),
      fetchAllReportsFull(supabase),
      fetchAllRows<{ constituency_id: number; status: string }>(supabase, 'projects', 'constituency_id, status'),
      fetchAllRows<{ constituency_id: number; condition: string }>(supabase, 'assets', 'constituency_id, condition'),
      fetchAllRows<{ constituency_id: number; category: string; coverage_percent: number }>(supabase, 'schemes', 'constituency_id, category, coverage_percent'),
    ])
 
    if (constituenciesData) setConstituencies(constituenciesData)
    if (departmentsData) setDepartments(departmentsData)
    setAllReports(reportsData)
    setProjects(projectsData)
    setAssets(assetsData)
    setSchemes(schemesData)
    setLoading(false)
  }
 
  if (checking || loading) {
    return (
      <div className="min-h-screen bg-[#FFFAF3] flex items-center justify-center" style={{ fontFamily: "'Inter', sans-serif" }}>
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <div className="w-4 h-4 border-2 border-[#F26522] border-t-transparent rounded-full animate-spin" />
          Loading leadership overview…
        </div>
      </div>
    )
  }
 
  const filteredReports = allReports.filter((r) => {
    const matchesConstituency =
      selectedConstituencyId === 'all' || r.constituency_id === Number(selectedConstituencyId)
    const matchesDepartment =
      selectedDepartmentId === 'all' || r.department_id === Number(selectedDepartmentId)
    return matchesConstituency && matchesDepartment
  })
 
  const scopedConstituencies = selectedConstituencyId === 'all'
    ? constituencies
    : constituencies.filter((c) => c.id === Number(selectedConstituencyId))
  const healthScores = calculateHealthScoresByConstituency(scopedConstituencies, filteredReports)
  const constituencyGroups = groupReportsByConstituencyName(scopedConstituencies, filteredReports)
  const reportPoints = filteredReports.map((r) => ({ lat: r.lat, lng: r.lng, severity: r.severity }))
 
  // Hotspots/Leaderboard are comparison panels — they stay statewide even
  // when a specific constituency is selected (a "leaderboard of 1" isn't
  // meaningful), but still respect the Department filter.
  const reportsForRanking = allReports.filter((r) =>
    selectedDepartmentId === 'all' || r.department_id === Number(selectedDepartmentId)
  )
  const healthScoresForRanking = calculateHealthScoresByConstituency(constituencies, reportsForRanking)
  const constituencyGroupsForRanking = groupReportsByConstituencyName(constituencies, reportsForRanking)
 
  const hotspots = Object.entries(healthScoresForRanking)
    .map(([constituency, score]) => ({
      constituency,
      healthScore: score,
      openCount: (constituencyGroupsForRanking[constituency] || []).filter(
        (r) => r.status === 'open' || r.status === 'escalated'
      ).length,
    }))
    .sort((a, b) => a.healthScore - b.healthScore)
    .slice(0, 5)
 
  const leaderboard = Object.entries(healthScoresForRanking)
    .map(([constituency, score]) => {
      const group = constituencyGroupsForRanking[constituency] || []
      const total = group.length
      const resolved = group.filter((r) => r.status === 'resolved').length
      return { constituency, total, resolved, healthScore: score }
    })
    .sort((a, b) => b.healthScore - a.healthScore)
 
  const today = new Date()
  const trendData: { date: string; count: number }[] = []
  for (let i = 29; i >= 0; i--) {
    const day = new Date(today)
    day.setDate(day.getDate() - i)
    const dayStr = day.toISOString().split('T')[0]
    const count = filteredReports.filter((r) => r.created_at.startsWith(dayStr)).length
    trendData.push({ date: dayStr.slice(5), count })
  }
 
  const totalOpen = filteredReports.filter((r) => r.status === 'open' || r.status === 'escalated').length
  const totalResolved = filteredReports.filter((r) => r.status === 'resolved').length
  const overallRate = filteredReports.length > 0 ? Math.round((totalResolved / filteredReports.length) * 100) : 0
 
  const selectedConstituencyName = selectedConstituencyId === 'all'
    ? null
    : constituencies.find((c) => c.id === Number(selectedConstituencyId))?.name || null
  const selectedConstituency = selectedConstituencyId === 'all'
    ? null
    : constituencies.find((c) => c.id === Number(selectedConstituencyId))

  // Dropdown option lists (display only; the data and every calculation above are unchanged)
  const constituencyOptions = constituencies
    .filter((c) => !DEMO_LOCK || DEMO_CONSTITUENCY_NAMES.has(c.name))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({ value: String(c.id), label: c.name }))

  const departmentOptions = departments
    .filter((d) => !DEMO_LOCK || DEMO_DEPARTMENT_ORDER.includes(d.name))
    .slice()
    .sort((a, b) =>
      DEMO_LOCK
        ? DEMO_DEPARTMENT_ORDER.indexOf(a.name) - DEMO_DEPARTMENT_ORDER.indexOf(b.name)
        : a.id - b.id
    )
    .map((d) => ({ value: String(d.id), label: d.name }))
 
  return (
    <div className="min-h-screen bg-[#FFFAF3] relative overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
 
      {/* Top navigation bar */}
      <header className="sticky top-0 z-50 bg-gradient-to-r from-[#12211D] via-[#5C3A22] to-[#12211D] border-b border-black/20">
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#F26522] to-[#0B6E5C]" />
        <div className="max-w-[1600px] mx-auto px-6 py-3 grid grid-cols-3 items-center">
          <div className="flex items-center gap-3 justify-self-start">
            <div className="w-12 h-12 rounded-full bg-white ring-1 ring-white/10 flex items-center justify-center overflow-hidden shrink-0">
              <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={38} height={38} />
            </div>
            <div>
              <p className="font-display font-semibold text-sm text-white leading-tight">
                Government of Tamil Nadu
              </p>
              <p className="text-[#F5B87A] text-[11px] font-semibold tracking-[0.18em] uppercase">
                Leadership Overview
              </p>
            </div>
          </div>
 
          <h1 className="font-display font-bold text-lg sm:text-xl text-white justify-self-center text-center hidden md:block">
            Tamil Nadu State Government Intelligence
          </h1>
 
          <Link
            href="/"
            className="text-sm font-medium text-white/70 hover:text-[#F26522] transition-colors justify-self-end"
          >
            Home
          </Link>
        </div>
      </header>
 
      <svg className="absolute -right-40 -top-40 w-[700px] h-[700px] pointer-events-none select-none" viewBox="0 0 720 720" fill="none">
        <path
          d="M720,120 C560,20 480,180 560,320 C640,460 480,560 340,540 C200,520 120,640 0,720 L720,720 Z"
          fill="#F26522"
          opacity="0.08"
        />
      </svg>
 
      <div className="max-w-[1600px] mx-auto px-6 py-8 relative">
        {/* Filter bar */}
        <div className="relative bg-gradient-to-br from-white to-orange-50/30 rounded-2xl border border-orange-100 shadow-sm px-6 py-5 mb-6 flex flex-wrap gap-4 items-end">
          <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl bg-gradient-to-r from-[#F26522] via-[#E9A23B] to-[#0B6E5C]" />
 
          <StyledSelect
            label="Constituency"
            value={selectedConstituencyId}
            onChange={setSelectedConstituencyId}
            searchable
            options={[
              { value: 'all', label: 'All Constituencies' },
              ...constituencyOptions,
            ]}
          />
 
          <StyledSelect
            label="Department"
            value={selectedDepartmentId}
            onChange={setSelectedDepartmentId}
            options={[
              { value: 'all', label: 'All Departments' },
              ...departmentOptions,
            ]}
          />
 
          <div className="ml-auto text-sm text-slate-500 whitespace-nowrap pb-0.5">
            <span className="font-display font-semibold text-[#1C2321]">{filteredReports.length}</span> reports
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="font-display font-semibold text-[#F26522]">{totalOpen}</span> active
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="font-display font-semibold text-[#0B6E5C]">{overallRate}%</span> resolved overall
          </div>
        </div>

        {selectedConstituencyId !== 'all' && selectedDepartmentId !== 'all' && selectedConstituency && (
          <DepartmentDrilldownPanel
            constituencyId={Number(selectedConstituencyId)}
            departmentId={Number(selectedDepartmentId)}
            constituencyName={selectedConstituency.name}
            departmentName={departments.find((d) => d.id === Number(selectedDepartmentId))?.name || ''}
          />
        )}
 
        {/* ---------- Two-column dashboard: map pinned left, cards stacked right ---------- */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
          {/* Left column — map + trend chart, stays in view while the right column scrolls */}
          <div className="lg:sticky lg:top-6 space-y-6">
            <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#0B6E5C]" />
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-orange-50 text-[#F26522]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <path d="M20.42 4.58a5.4 5.4 0 0 0-7.65 0l-.77.78-.77-.78a5.4 5.4 0 0 0-7.65 7.65l.77.78L12 20.66l7.65-7.65.77-.78a5.4 5.4 0 0 0 0-7.65z" />
                  </svg>
                </div>
                <h3 className="font-display font-semibold text-lg text-[#1C2321]">Live Report Map</h3>
              </div>
              <TNMap
                healthScores={healthScores}
                reportPoints={reportPoints}
                selectedConstituencyName={selectedConstituencyName}
              />
            </div>
 
            {selectedConstituency && (
              <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-5 flex gap-8">
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Population (Electors)</p>
                  <p className="text-xl font-display font-bold text-[#1C2321]">
                    {selectedConstituency.population !== null ? selectedConstituency.population.toLocaleString() : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Area</p>
                  <p className="text-xl font-display font-bold text-[#1C2321]">
                    {selectedConstituency.area !== null ? `${selectedConstituency.area.toLocaleString()} km²` : 'N/A'}
                  </p>
                </div>
              </div>
            )}
 
            <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#E9A23B]" />
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 text-[#E9A23B]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                    <polyline points="17 6 23 6 23 12" />
                  </svg>
                </div>
                <h3 className="font-display font-semibold text-lg text-[#1C2321]">30-Day Trend</h3>
              </div>
              <div style={{ height: '220px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trendGradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#F26522" />
                        <stop offset="100%" stopColor="#0B6E5C" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1EDE4" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={{ stroke: '#F1EDE4' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #F1EDE4', fontSize: '13px' }} />
                    <Line type="monotone" dataKey="count" stroke="url(#trendGradient)" strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
 
            <LiveInsightsFeed reports={filteredReports} constituencies={constituencies} />
          </div>
 
          {/* Right column — every stat/card packed as densely as possible, scrolls independently of the map */}
          <div className="space-y-6">
            <KpiCards
              filteredReports={filteredReports}
              constituencies={constituencies}
              healthScores={healthScores}
              selectedConstituencyName={selectedConstituencyName}
            />
 
            <OperationalKpiCards
              projects={projects}
              assets={assets}
              schemes={schemes}
              selectedConstituencyId={selectedConstituencyId}
            />
 
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#E9A23B]" />
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-orange-50 text-[#F26522]">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 17a2.5 2.5 0 0 0 2.5-2.5c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7.5 7.5 0 1 1-15 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                    </svg>
                  </div>
                  <h3 className="font-display font-semibold text-lg text-[#1C2321]">Top Hotspots</h3>
                </div>
                <div className="space-y-4">
                  {hotspots.map((h) => (
                    <div key={h.constituency}>
                      <div className="flex justify-between text-sm mb-1.5">
                        <span className="text-slate-700 font-medium">{h.constituency}</span>
                        <span className="text-slate-500">{h.openCount} open</span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#F26522] to-[#E9A23B] transition-all duration-500"
                          style={{ width: `${100 - h.healthScore}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  {hotspots.length === 0 && (
                    <p className="text-sm text-slate-400">No data for this filter selection.</p>
                  )}
                </div>
              </div>
 
              <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B6E5C] to-[#F26522]" />
                <div className="flex items-center gap-2.5 mb-5">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-teal-50 text-[#0B6E5C]">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
                      <path d="M17 5h2a2 2 0 0 1 2 2v1a3 3 0 0 1-3 3M7 5H5a2 2 0 0 0-2 2v1a3 3 0 0 0 3 3" />
                    </svg>
                  </div>
                  <h3 className="font-display font-semibold text-lg text-[#1C2321]">Leaderboard</h3>
                </div>
                <div className="max-h-[420px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-slate-100">
                        <th className="pb-2.5 font-medium text-slate-400 text-xs uppercase tracking-wide">Area</th>
                        <th className="pb-2.5 font-medium text-slate-400 text-xs uppercase tracking-wide text-right">Health</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((l, i) => (
                        <tr key={l.constituency} className="border-b border-slate-50 last:border-0">
                          <td className="py-2.5 text-slate-700 flex items-center gap-2 text-xs">
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 ${
                                i === 0 ? 'bg-[#F26522]' : 'bg-slate-300'
                              }`}
                            >
                              {i + 1}
                            </span>
                            {l.constituency}
                          </td>
                          <td className="py-2.5 text-right">
                            <span
                              className={`font-semibold text-xs ${
                                l.healthScore >= 75 ? 'text-[#0B6E5C]' : l.healthScore >= 50 ? 'text-lime-600' : l.healthScore >= 25 ? 'text-[#E9A23B]' : 'text-red-500'
                              }`}
                            >
                              {l.healthScore}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
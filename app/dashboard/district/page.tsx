'use client'
 
import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import dynamic from 'next/dynamic'
import type { TNMapProps } from '@/components/TNMap'
import StyledSelect from '@/components/Styledselect'
 
const TNMap = dynamic<TNMapProps>(() => import('@/components/TNMap'), { ssr: false })
 
type Report = {
  id: string
  district: string
  constituency: string | null
  constituency_id: number | null
  category: string | null
  severity: number | null
  status: string
  ai_summary: string | null
  raw_text: string
  lat: number | null
  lng: number | null
}
 
const STATUS_STYLES: Record<string, string> = {
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  escalated: 'bg-red-50 text-red-700 border-red-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}
 
const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  escalated: 'Escalated',
  resolved: 'Resolved',
}
 
function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-600 border-slate-200'
  const label = STATUS_LABELS[status] || status
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${style}`}>
      {label}
    </span>
  )
}
 
function SeverityBadge({ severity }: { severity: number | null }) {
  if (severity === null) return <span className="text-slate-400 text-sm">—</span>
  const colors: Record<number, string> = {
    1: 'bg-slate-100 text-slate-600',
    2: 'bg-amber-100 text-amber-700',
    3: 'bg-orange-100 text-orange-700',
    4: 'bg-red-100 text-red-700',
  }
  return (
    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-semibold ${colors[severity] || 'bg-slate-100 text-slate-600'}`}>
      {severity}
    </span>
  )
}
 
/* ---------- Top nav bar, matching the leadership dashboard ---------- */
function TopNav({ subtitle }: { subtitle: string }) {
  return (
    <header className="sticky top-0 z-50 bg-gradient-to-r from-[#12211D] via-[#5C3A22] to-[#12211D] border-b border-black/20">
      <div className="max-w-7xl mx-auto px-6 py-3 grid grid-cols-[auto_1fr_auto] items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
            <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={38} height={38} />
          </div>
          <div>
            <p className="font-display font-semibold text-sm text-white leading-tight">Government of Tamil Nadu</p>
            <p className="text-[#F5B87A] text-[11px] font-semibold tracking-[0.18em] uppercase">{subtitle}</p>
          </div>
        </div>
        <div />
        <Link href="/" className="text-sm font-medium text-white/80 hover:text-[#F5B87A] transition-colors whitespace-nowrap">
          Home
        </Link>
      </div>
    </header>
  )
}
 
export default function DistrictDashboardPage() {
  const [checking, setChecking] = useState(true)
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [constituencyFilter, setConstituencyFilter] = useState<number | 'all'>('all')
  const [districtCounts, setDistrictCounts] = useState<{ district: string; count: number }[]>([])
  const [gridLoading, setGridLoading] = useState(false)
  const [districtSearch, setDistrictSearch] = useState('')
  const [constituencyList, setConstituencyList] = useState<{ id: number; name: string }[]>([])
  const router = useRouter()
  const searchParams = useSearchParams()
  const districtParam = searchParams.get('district')
 
  const [adminDistrict, setAdminDistrict] = useState<string | null>(null)
 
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
        .select('role, district')
        .eq('id', userId)
        .single()
 
      if (profile?.role !== 'district_admin') {
        // Not a district admin — send them to the page that's actually theirs.
        if (profile?.role === 'minister_cmo') router.push('/dashboard/leadership')
        else router.push('/dashboard')
        return
      }
 
      setChecking(false)
 
      if (districtParam) {
        setLoading(true)
        setAdminDistrict(districtParam)
        fetchReports(districtParam)
        fetchConstituencyList(districtParam)
      } else {
        setAdminDistrict(profile.district)
        setGridLoading(true)
        const counts = await fetchDistrictCounts()
        setDistrictCounts(counts)
        setGridLoading(false)
        setLoading(false)
      }
    }
    checkAuth()
  }, [router, districtParam])
 
  async function fetchDistrictCounts() {
    const { data: districts } = await supabase
      .from('constituencies')
      .select('district')
 
    const uniqueDistricts = Array.from(new Set(districts?.map(d => d.district) || []))
 
    const counts = await Promise.all(
      uniqueDistricts.map(async (district) => {
        const { count } = await supabase
          .from('reports')
          .select('*', { count: 'exact', head: true })
          .eq('district', district)
          .not('raw_text', 'is', null)
        return { district, count: count || 0 }
      })
    )
 
    counts.sort((a, b) => b.count - a.count)
 
    return counts
  }
 
  async function fetchConstituencyList(district: string) {
    const { data, error } = await supabase
      .from('constituencies')
      .select('id, name')
      .eq('district', district)
 
    if (error) {
      console.error('fetchConstituencyList error:', error)
    }
    if (!error && data) {
      setConstituencyList(data)
    }
  }
 
  async function fetchReports(district: string) {
    const { data, error } = await supabase
      .from('reports')
      .select('id, district, constituency, constituency_id, category, severity, status, ai_summary, raw_text, lat, lng')
      .eq('district', district)
      .not('raw_text', 'is', null)
      .order('created_at', { ascending: false })
 
    if (error) {
      console.error('fetchReports error:', error)
    }
    if (!error && data) {
      setReports(data)
    }
    setLoading(false)
  }
 
  if (checking || loading) {
    return (
      <div className="min-h-screen bg-[#FFFAF3] flex items-center justify-center" style={{ fontFamily: "'Inter', sans-serif" }}>
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <div className="w-4 h-4 border-2 border-[#F26522] border-t-transparent rounded-full animate-spin" />
          Loading reports…
        </div>
      </div>
    )
  }
 
  if (!districtParam) {
    const filteredDistricts = districtSearch
      ? districtCounts.filter((d) => d.district.toLowerCase().includes(districtSearch.toLowerCase()))
      : districtCounts
 
    return (
      <div className="min-h-screen bg-[#FFFAF3]" style={{ fontFamily: "'Inter', sans-serif" }}>
        <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
        <TopNav subtitle="District Overview" />
 
        <div className="max-w-7xl mx-auto px-6 py-10">
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
              <span className="text-[#F26522] text-xs font-semibold tracking-[0.2em] uppercase">Choose a district</span>
            </div>
            <h1 className="font-display font-bold text-3xl text-[#1C2321]">Select a District</h1>
          </div>
 
          <div className="mb-6 max-w-sm">
            <input
              value={districtSearch}
              onChange={(e) => setDistrictSearch(e.target.value)}
              placeholder="Search districts…"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/30 focus:border-[#F26522] transition-colors"
            />
          </div>
 
          {gridLoading ? (
            <div className="text-slate-500 text-sm">Loading districts…</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredDistricts.map(({ district, count }, i) => (
                <button
                  key={district}
                  onClick={() => router.push(`/dashboard/district?district=${encodeURIComponent(district)}`)}
                  className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-4 text-left overflow-hidden hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#0B6E5C]" />
                  <div className="flex items-start justify-between mb-2">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-orange-50 text-[#F26522]">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                    </div>
                    {i < 3 && (
                      <span className="w-5 h-5 rounded-full bg-[#F26522] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                    )}
                  </div>
                  <p className="font-display font-semibold text-lg text-[#1C2321]">{district}</p>
                  <p className="text-sm text-slate-500 mt-1">{count} reports</p>
                </button>
              ))}
              {filteredDistricts.length === 0 && (
                <p className="col-span-full text-sm text-slate-400 py-8 text-center">No districts match your search.</p>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }
 
  const filteredReports = reports.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false
    if (severityFilter !== 'all' && String(r.severity) !== severityFilter) return false
    if (constituencyFilter !== 'all' && r.constituency_id !== constituencyFilter) return false
    return true
  })
 
  const total = filteredReports.length
  const open = filteredReports.filter((r) => r.status === 'open').length
  const inProgress = filteredReports.filter((r) => r.status === 'in_progress').length
  const escalated = filteredReports.filter((r) => r.status === 'escalated').length
  const resolved = filteredReports.filter((r) => r.status === 'resolved').length
 
  const categoryCounts: { [key: string]: number } = {}
  filteredReports.forEach((r) => {
    const cat = r.category || 'Unclassified'
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1
  })
  const chartData = Object.entries(categoryCounts).map(([category, count]) => ({ category, count }))
 
  const uniqueCategories = Array.from(new Set(reports.map((r) => r.category).filter(Boolean)))
 
  return (
    <div className="min-h-screen bg-[#FFFAF3] relative overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
      <TopNav subtitle="District Overview" />
 
      {/* Decorative waves, same motif as the rest of the site */}
      <svg className="absolute -right-40 -top-20 w-[700px] h-[700px] pointer-events-none select-none" viewBox="0 0 720 720" fill="none">
        <path
          d="M720,120 C560,20 480,180 560,320 C640,460 480,560 340,540 C200,520 120,640 0,720 L720,720 Z"
          fill="#0B6E5C"
          opacity="0.08"
        />
      </svg>
      <div
        className="absolute right-16 top-96 w-40 h-40 pointer-events-none select-none hidden lg:block"
        style={{
          backgroundImage: 'radial-gradient(#F26522 1.5px, transparent 1.5px)',
          backgroundSize: '18px 18px',
          opacity: 0.15,
        }}
      />
 
      <div className="max-w-7xl mx-auto px-6 py-10 relative">
        {/* Header */}
        <div className="mb-6">
          <Link
            href="/dashboard/district"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#F26522] transition-colors mb-3"
          >
            <span aria-hidden>←</span> All Districts
          </Link>
          <h1 className="font-display font-bold text-3xl text-[#1C2321]">{adminDistrict} District Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1.5">
            {total} reports across your constituencies
          </p>
        </div>
 
        {/* Map */}
        <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 mb-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B6E5C] to-[#F26522]" />
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-teal-50 text-[#0B6E5C]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <h3 className="font-display font-semibold text-lg text-[#1C2321]">Live Report Map</h3>
          </div>
          <TNMap
            healthScores={{}}
            reportPoints={filteredReports.map((r) => ({ lat: r.lat, lng: r.lng, severity: r.severity }))}
            selectedConstituencyName={
              constituencyFilter !== 'all'
                ? constituencyList.find((c) => c.id === constituencyFilter)?.name || null
                : null
            }
            boundedConstituencyNames={constituencyList.map((c) => c.name)}
            showSeverityBlips={true}
          />
        </div>
 
        {/* Constituency chips */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setConstituencyFilter('all')}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition-all duration-200 ${
              constituencyFilter === 'all'
                ? 'bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white border-transparent shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-[#F26522]/40'
            }`}
          >
            All Constituencies
          </button>
          {constituencyList.map((c) => (
            <button
              key={c.id}
              onClick={() => setConstituencyFilter(c.id)}
              className={`px-4 py-2 rounded-full text-sm font-medium border transition-all duration-200 ${
                constituencyFilter === c.id
                  ? 'bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white border-transparent shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#F26522]/40'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
 
        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total</p>
            <p className="font-display font-bold text-2xl text-[#1C2321] mt-1">{total}</p>
          </div>
          <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Open</p>
            <p className="font-display font-bold text-2xl text-[#F26522] mt-1">{open}</p>
          </div>
          <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">In Progress</p>
            <p className="font-display font-bold text-2xl text-blue-500 mt-1">{inProgress}</p>
          </div>
          <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Escalated</p>
            <p className="font-display font-bold text-2xl text-red-500 mt-1">{escalated}</p>
          </div>
          <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Resolved</p>
            <p className="font-display font-bold text-2xl text-[#0B6E5C] mt-1">{resolved}</p>
          </div>
        </div>
 
        {/* Chart */}
        <div className="group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 mb-6 overflow-hidden hover:shadow-md transition-shadow duration-300">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#E9A23B]" />
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 text-[#E9A23B]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <path d="M3 3v18h18" />
                <rect x="7" y="12" width="3" height="6" />
                <rect x="12" y="8" width="3" height="10" />
                <rect x="17" y="5" width="3" height="13" />
              </svg>
            </div>
            <h3 className="font-display font-semibold text-lg text-[#1C2321]">Reports by Category</h3>
          </div>
          {chartData.length === 0 ? (
            <div className="h-[280px] flex items-center justify-center text-sm text-slate-400">
              No active reports {constituencyFilter !== 'all' ? 'in this constituency' : 'in this district'} yet.
            </div>
          ) : (
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="districtBarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F26522" />
                      <stop offset="100%" stopColor="#0B6E5C" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1EDE4" />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 12, fill: '#94A3B8' }}
                    axisLine={{ stroke: '#F1EDE4' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #F1EDE4',
                      fontSize: '13px',
                    }}
                    cursor={{ fill: '#FFFAF3' }}
                  />
                  <Bar dataKey="count" fill="url(#districtBarGradient)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
 
        {/* Filters */}
        <div className="relative bg-gradient-to-br from-white to-orange-50/30 rounded-2xl border border-orange-100 shadow-sm px-6 py-5 mb-4 flex flex-wrap gap-4 items-end">
          <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl bg-gradient-to-r from-[#F26522] via-[#E9A23B] to-[#0B6E5C]" />
 
          <StyledSelect
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'open', label: 'Open' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'escalated', label: 'Escalated' },
              { value: 'resolved', label: 'Resolved' },
            ]}
          />
 
          <StyledSelect
            label="Category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'all', label: 'All Categories' },
              ...uniqueCategories.map((c) => ({ value: c as string, label: c as string })),
            ]}
          />
 
          <StyledSelect
            label="Severity"
            value={severityFilter}
            onChange={setSeverityFilter}
            options={[
              { value: 'all', label: 'All Severities' },
              { value: '1', label: 'Severity 1' },
              { value: '2', label: 'Severity 2' },
              { value: '3', label: 'Severity 3' },
              { value: '4', label: 'Severity 4' },
            ]}
          />
 
          {(statusFilter !== 'all' || categoryFilter !== 'all' || severityFilter !== 'all' || constituencyFilter !== 'all') && (
            <button
              onClick={() => {
                setStatusFilter('all')
                setCategoryFilter('all')
                setSeverityFilter('all')
                setConstituencyFilter('all')
              }}
              className="text-sm text-[#F26522] font-medium hover:underline px-2 pb-2.5 transition-colors"
            >
              Clear filters
            </button>
          )}
 
          <span className="ml-auto text-sm text-slate-400 pb-2.5">
            {filteredReports.length} of {total} shown
          </span>
        </div>
 
        {/* Table */}
        <div className="bg-white rounded-2xl border border-orange-50 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-[#FFFAF3]/60">
                  <th className="text-left px-5 py-3.5 font-medium text-slate-400 text-xs uppercase tracking-wide">Constituency</th>
                  <th className="text-left px-5 py-3.5 font-medium text-slate-400 text-xs uppercase tracking-wide">Category</th>
                  <th className="text-left px-5 py-3.5 font-medium text-slate-400 text-xs uppercase tracking-wide">Severity</th>
                  <th className="text-left px-5 py-3.5 font-medium text-slate-400 text-xs uppercase tracking-wide">Status</th>
                  <th className="text-left px-5 py-3.5 font-medium text-slate-400 text-xs uppercase tracking-wide">Summary</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                      No active reports {constituencyFilter !== 'all' ? 'in this constituency' : 'in this district'} yet.
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((report) => (
                    <tr key={report.id} className="border-b border-slate-50 last:border-0 hover:bg-orange-50/30 transition-colors">
                      <td className="px-5 py-3.5 text-slate-700 font-medium">
                        {constituencyList.find((c) => c.id === report.constituency_id)?.name || report.constituency || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{report.category || 'Unclassified'}</td>
                      <td className="px-5 py-3.5"><SeverityBadge severity={report.severity} /></td>
                      <td className="px-5 py-3.5"><StatusBadge status={report.status} /></td>
                      <td className="px-5 py-3.5 text-slate-500 max-w-md">{report.ai_summary || report.raw_text}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
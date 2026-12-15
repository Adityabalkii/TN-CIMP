'use client'
 
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
 
type Report = {
  id: string
  district: string
  category: string | null
  severity: number | null
  status: string
  ai_summary: string | null
  raw_text: string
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
 
export default function DashboardPage() {
  const [checking, setChecking] = useState(true)
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()
 
  useEffect(() => {
    async function checkAuth() {
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        router.push('/login')
      } else {
        setChecking(false)
        fetchReports()
      }
    }
    checkAuth()
  }, [router])
 
  async function fetchReports() {
    const { data, error } = await supabase
      .from('reports')
      .select('id, district, category, severity, status, ai_summary, raw_text')
      .not('raw_text', 'is', null)
      .order('created_at', { ascending: false })
 
    if (!error && data) {
      setReports(data)
    }
    setLoading(false)
  }
 
  if (checking || loading) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <div className="w-4 h-4 border-2 border-[#1B2A4A] border-t-transparent rounded-full animate-spin" />
          Loading reports…
        </div>
      </div>
    )
  }
 
  const open = reports.filter((r) => r.status === 'open').length
  const inProgress = reports.filter((r) => r.status === 'in_progress').length
  const escalated = reports.filter((r) => r.status === 'escalated').length
  const resolved = reports.filter((r) => r.status === 'resolved').length
 
  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#C98A3E]" />
            <span className="text-[#C98A3E] text-xs font-medium tracking-[0.2em] uppercase">
              Theni District
            </span>
          </div>
          <h1 className="font-serif text-3xl text-[#1B2A4A]">Reports Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">{reports.length} reports across all constituencies</p>
        </div>
 
        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg border border-slate-200 px-5 py-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Open</p>
            <p className="text-2xl font-serif text-[#1B2A4A] mt-1">{open}</p>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 px-5 py-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">In Progress</p>
            <p className="text-2xl font-serif text-[#1B2A4A] mt-1">{inProgress}</p>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 px-5 py-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Escalated</p>
            <p className="text-2xl font-serif text-red-600 mt-1">{escalated}</p>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 px-5 py-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Resolved</p>
            <p className="text-2xl font-serif text-emerald-600 mt-1">{resolved}</p>
          </div>
        </div>
 
        {/* Table */}
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">District</th>
                  <th className="text-left px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Category</th>
                  <th className="text-left px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Severity</th>
                  <th className="text-left px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Status</th>
                  <th className="text-left px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Summary</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3 text-slate-700">{report.district}</td>
                    <td className="px-5 py-3 text-slate-700">{report.category || 'Unclassified'}</td>
                    <td className="px-5 py-3"><SeverityBadge severity={report.severity} /></td>
                    <td className="px-5 py-3"><StatusBadge status={report.status} /></td>
                    <td className="px-5 py-3 text-slate-600 max-w-md">{report.ai_summary || report.raw_text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
 
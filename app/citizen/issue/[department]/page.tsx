'use client'
 
import { useState } from 'react'
import { useRouter, useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { classifyByRules, calculateSlaDeadline } from '@/lib/classifier'
import CitizenNavbar from '@/components/CitizenNavbar'
 
/* ---------- Department config ---------- */
type IssueConfig = {
  label: string
  issueType: string
  synthetic: string
}
 
type DepartmentConfig = {
  id: number
  name: string
  color: string
  bg: string
  gradient: string
  issues: IssueConfig[]
}
 
const DEPARTMENT_MAP: Record<string, DepartmentConfig> = {
  'water-supply': {
    id: 2,
    name: 'Water Supply',
    color: '#0B6E5C',
    bg: 'bg-teal-50',
    gradient: 'from-[#0B6E5C] to-[#16a34a]',
    issues: [
      {
        label: 'No water supply',
        issueType: 'no_water_supply',
        synthetic: 'No water supply for several days in our area.',
      },
      {
        label: 'Water came late',
        issueType: 'water_late',
        synthetic: 'Water supply shortage, water arriving very late every day.',
      },
      {
        label: 'Irregular supply',
        issueType: 'irregular_supply',
        synthetic: 'Water supply disruption, irregular and unreliable every day.',
      },
      {
        label: 'Leakage in pipeline',
        issueType: 'pipeline_leakage',
        synthetic: 'Water pipe leak causing flooding in our street, urgent repair needed.',
      },
      {
        label: 'Poor water quality',
        issueType: 'poor_quality',
        synthetic: 'Contaminated water supply, unsafe to drink and a danger to people.',
      },
      {
        label: 'Low pressure',
        issueType: 'low_pressure',
        synthetic: 'Water supply shortage, low pressure disruption in our area.',
      },
    ],
  },
  electricity: {
    id: 3,
    name: 'Electricity',
    color: '#E9A23B',
    bg: 'bg-amber-50',
    gradient: 'from-[#E9A23B] to-[#F26522]',
    issues: [
      {
        label: 'Power outage',
        issueType: 'power_outage',
        synthetic: 'Electricity power outage in our area for several hours.',
      },
      {
        label: 'Frequent power cuts',
        issueType: 'frequent_cuts',
        synthetic: 'Electricity disruption, frequent power cuts every day.',
      },
      {
        label: 'Voltage fluctuation',
        issueType: 'voltage_fluctuation',
        synthetic: 'Electric voltage disruption causing problems to power supply.',
      },
      {
        label: 'Exposed / damaged wiring',
        issueType: 'damaged_wiring',
        synthetic: 'Dangerous exposed electric wiring near public area, emergency danger to lives.',
      },
      {
        label: 'Delayed restoration',
        issueType: 'delayed_restoration',
        synthetic: 'Electricity power outage urgent, restoration is taking too long.',
      },
    ],
  },
  sanitation: {
    id: 4,
    name: 'Sanitation',
    color: '#F26522',
    bg: 'bg-orange-50',
    gradient: 'from-[#F26522] to-[#E9A23B]',
    issues: [
      {
        label: 'Garbage not collected',
        issueType: 'garbage_not_collected',
        synthetic: 'Garbage and waste not collected for several days, dirty area.',
      },
      {
        label: 'Drainage blocked',
        issueType: 'drainage_blocked',
        synthetic: 'Sewage drainage flooding and waste blockage emergency in our street.',
      },
      {
        label: 'Public toilet not functional',
        issueType: 'toilet_not_functional',
        synthetic: 'Blocked drain with sewage overflow and waste in our lane, sanitation emergency.',
      },
      {
        label: 'Waste not segregated',
        issueType: 'waste_not_segregated',
        synthetic: 'Garbage waste not segregated, sanitation issue in our area.',
      },
      {
        label: 'Foul smell / unhygienic',
        issueType: 'foul_smell',
        synthetic: 'Garbage waste dirty, sewage smell and sanitation disruption.',
      },
    ],
  },
}
 
/* ---------- Satisfaction rating ---------- */
function StarRating({
  value,
  onChange,
}: {
  value: number | null
  onChange: (v: number) => void
}) {
  return (
    <div className="flex gap-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className={`w-10 h-10 rounded-xl text-xl transition-all duration-150 ${
            value !== null && star <= value
              ? 'bg-[#F26522] text-white scale-110'
              : 'bg-white border border-slate-200 text-slate-400 hover:border-[#F26522]/40'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  )
}
 
/* ---------- Page ---------- */
export default function DepartmentIssuePage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
 
  const slug = params.department as string
  const dept = DEPARTMENT_MAP[slug]
 
  const citizenId = searchParams.get('citizenId') === 'null' ? null : searchParams.get('citizenId')
  const constituencyId = searchParams.get('constituencyId') === 'null' ? null : searchParams.get('constituencyId')
  const constituencyName = searchParams.get('constituencyName')
 
  const [satisfaction, setSatisfaction] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState<string | null>(null) // holds issueType being submitted
  const [submitted, setSubmitted] = useState<string | null>(null) // holds what was submitted
  const [error, setError] = useState('')
 
  if (!dept) {
    return (
      <div className="min-h-screen bg-[#FFFAF3] flex items-center justify-center">
        <p className="text-slate-500 text-sm">Unknown department. <Link href="/citizen/identify" className="text-[#F26522] underline">Start again</Link></p>
      </div>
    )
  }
 
  async function handleIssueTap(issue: IssueConfig) {
    if (submitting) return
    setSubmitting(issue.issueType)
    setError('')
 
    const classification = classifyByRules(issue.synthetic)
    const slaDeadline = calculateSlaDeadline(classification.severity)
 
    const { error: insertError, data } = await supabase
      .from('reports')
      .insert({
        source: 'app',
        report_type: 'structured',
        citizen_id: citizenId || null,
        constituency_id: constituencyId ? Number(constituencyId) : null,
        department_id: dept.id, // set directly — no classifier override needed
        issue_type: issue.issueType,
        raw_text: issue.synthetic,
        category: classification.category,
        severity: classification.severity,
        satisfaction_rating: satisfaction,
        status: 'open',
        classified_by: 'rules',
        sla_deadline: slaDeadline,
      })
      .select()
 
    if (insertError) {
      setError(`Could not submit: ${insertError.message}`)
      setSubmitting(null)
      return
    }
 
    // Fire-and-forget AI enrichment, same as the existing form
    if (data && data[0]) {
      fetch('/api/classify-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportId: data[0].id }),
      })
    }
 
    setSubmitted(issue.label)
    setSubmitting(null)
  }
 
  async function handleSatisfactionOnly() {
    if (!satisfaction || submitting) return
    setSubmitting('satisfaction_only')
    setError('')
 
    const { error: insertError } = await supabase
      .from('reports')
      .insert({
        source: 'app',
        report_type: 'structured',
        citizen_id: citizenId || null,
        constituency_id: constituencyId ? Number(constituencyId) : null,
        department_id: dept.id,
        issue_type: null,
        raw_text: null,
        satisfaction_rating: satisfaction,
        status: 'open',
        classified_by: 'rules',
      })
 
    if (insertError) {
      setError(`Could not submit: ${insertError.message}`)
      setSubmitting(null)
      return
    }
 
    setSubmitted('Your satisfaction rating')
    setSubmitting(null)
  }
 
  /* ---------- Success screen ---------- */
  if (submitted) {
    return (
      <div className="min-h-screen bg-[#FFFAF3] flex items-center justify-center p-6">
        <div className="w-full max-w-sm text-center">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ backgroundColor: `${dept.color}18` }}
          >
            <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke={dept.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <h2
            className="font-display font-bold text-2xl mb-2"
            style={{ color: dept.color }}
          >
            Submitted
          </h2>
          <p className="text-sm text-slate-500 mb-8">
            "{submitted}" has been reported. We'll route it to the right team.
          </p>
          <button
            onClick={() => {
              setSubmitted(null)
              setSatisfaction(null)
            }}
            className="w-full py-3 rounded-xl text-white font-display font-semibold text-sm mb-3 transition-all hover:-translate-y-0.5"
            style={{ background: `linear-gradient(to right, ${dept.color}, #F26522)` }}
          >
            Report another issue
          </button>
          <Link
            href="/citizen/departments"
            className="block text-sm text-slate-500 hover:text-[#F26522] transition-colors"
          >
            Back to departments
          </Link>
        </div>
      </div>
    )
  }
 
  /* ---------- Main screen ---------- */
  return (
    <div className="min-h-screen bg-[#FFFAF3]" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>

      <CitizenNavbar />
 
      {/* Top bar */}
      <div
        className="sticky top-0 z-10 px-6 py-4 flex items-center gap-3 border-b border-orange-50"
        style={{ background: '#FFFAF3' }}
      >
        <button
          onClick={() => router.back()}
          className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:border-[#F26522]/40 transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-slate-500">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${dept.bg}`}
            style={{ color: dept.color }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <div>
            <p className="font-display font-semibold text-sm text-[#1C2321]">{dept.name}</p>
            <p className="text-[11px] text-slate-400">{decodeURIComponent(constituencyName || '')}</p>
          </div>
        </div>
      </div>
 
      <div className="max-w-lg mx-auto px-6 py-8">
        {/* Issue buttons */}
        <h2 className="font-display font-bold text-xl text-[#1C2321] mb-1.5">
          What's the issue?
        </h2>
        <p className="text-sm text-slate-500 mb-6">Tap once to report immediately.</p>
 
        <div className="grid grid-cols-2 gap-3 mb-8">
          {dept.issues.map((issue) => (
            <button
              key={issue.issueType}
              onClick={() => handleIssueTap(issue)}
              disabled={!!submitting}
              className="relative bg-white rounded-2xl border border-orange-50 shadow-sm px-4 py-4 text-left overflow-hidden hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <div
                className="absolute top-0 left-0 right-0 h-0.5"
                style={{ background: `linear-gradient(to right, ${dept.color}, #F26522)` }}
              />
              {submitting === issue.issueType ? (
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 border-2 border-t-transparent rounded-full animate-spin shrink-0"
                    style={{ borderColor: dept.color, borderTopColor: 'transparent' }}
                  />
                  <span className="text-xs text-slate-500">Submitting…</span>
                </div>
              ) : (
                <p className="text-sm font-medium text-[#1C2321] leading-snug">{issue.label}</p>
              )}
            </button>
          ))}
        </div>
 
        {/* Satisfaction rating */}
        <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-5 mb-6">
          <p className="font-display font-semibold text-sm text-[#1C2321] mb-1">
            Rate your satisfaction
          </p>
          <p className="text-xs text-slate-400 mb-4">
            How satisfied are you with {dept.name} in your area?
          </p>
          <StarRating value={satisfaction} onChange={setSatisfaction} />
          {satisfaction && (
            <button
              onClick={handleSatisfactionOnly}
              disabled={!!submitting}
              className="mt-4 w-full py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:-translate-y-0.5 disabled:opacity-60"
              style={{ background: `linear-gradient(to right, ${dept.color}, #F26522)` }}
            >
              {submitting === 'satisfaction_only' ? 'Submitting…' : 'Submit rating only'}
            </button>
          )}
        </div>
 
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 mb-4">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
 
        {/* Fallback to free-text */}
        <p className="text-center text-xs text-slate-400">
          Issue not listed?{' '}
          <Link
            href={`/report?citizenId=${citizenId}&constituencyId=${constituencyId}`}
            className="font-medium hover:underline"
            style={{ color: dept.color }}
          >
            Describe it in your own words →
          </Link>
        </p>
      </div>
    </div>
  )
}
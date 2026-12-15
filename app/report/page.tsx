'use client'
 
import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { supabase } from '@/lib/supabase'
import { classifyByRules, calculateSlaDeadline } from '@/lib/classifier'
 
const CONSTITUENCIES = ['Andipatti', 'Periyakulam', 'Bodinayakanur', 'Cumbum']
 
export default function ReportPage() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [constituency, setConstituency] = useState('')
  const [complaint, setComplaint] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
 
  function getLocation(): Promise<{ lat: number | null; lng: number | null }> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ lat: null, lng: null })
        return
      }
      navigator.geolocation.getCurrentPosition(
        (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
        () => resolve({ lat: null, lng: null }),
        { timeout: 5000 }
      )
    })
  }
 
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
 
    const classification = classifyByRules(complaint)
    const slaDeadline = calculateSlaDeadline(classification.severity)
    const { lat, lng } = await getLocation()
 
    const payload: Record<string, unknown> = {
      source: 'app',
      citizen_name: name,
      citizen_phone: phone,
      district: 'Theni',
      constituency: constituency,
      raw_text: complaint,
      category: classification.category,
      severity: classification.severity,
      department_id: classification.department_id,
      classified_by: 'rules',
      sla_deadline: slaDeadline,
    }
    if (lat !== null && lng !== null) {
      payload.lat = lat
      payload.lng = lng
    }
 
    const { error, data } = await supabase.from('reports').insert(payload).select()
 
    setSubmitting(false)
 
    if (error) {
      setError(error.message)
    } else {
      setSubmitted(true)
 
      if (data && data[0]) {
        fetch('/api/classify-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reportId: data[0].id }),
        })
      }
    }
  }
 
  const sharedBg = (
    <>
      <svg
        className="absolute -right-32 -top-32 w-[600px] h-[600px] pointer-events-none select-none"
        viewBox="0 0 720 720"
        fill="none"
      >
        <path
          d="M720,120 C560,20 480,180 560,320 C640,460 480,560 340,540 C200,520 120,640 0,720 L720,720 Z"
          fill="#F26522"
          opacity="0.12"
        />
      </svg>
      <svg
        className="absolute -left-32 -bottom-32 w-[600px] h-[600px] pointer-events-none select-none"
        viewBox="0 0 720 720"
        fill="none"
      >
        <path
          d="M0,600 C160,700 240,540 160,400 C80,260 240,160 380,180 C520,200 600,100 720,0 L0,0 Z"
          fill="#0B6E5C"
          opacity="0.1"
        />
      </svg>
      <div
        className="absolute left-10 top-16 w-40 h-40 pointer-events-none select-none hidden lg:block"
        style={{
          backgroundImage: 'radial-gradient(#0B6E5C 1.5px, transparent 1.5px)',
          backgroundSize: '18px 18px',
          opacity: 0.18,
        }}
      />
    </>
  )
 
  if (submitted) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden bg-[#FFFAF3]"
        style={{ fontFamily: "'Inter', sans-serif" }}
      >
        <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
        {sharedBg}
        <div className="w-full max-w-sm relative">
          <div className="bg-white rounded-3xl shadow-xl shadow-orange-100/60 border border-orange-50 px-8 py-10 text-center">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#F26522] to-[#0B6E5C] flex items-center justify-center mx-auto mb-5">
              <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </div>
            <h1 className="font-display font-bold text-2xl text-[#1C2321] mb-2">Thank you</h1>
            <p className="text-sm text-slate-500">
              Your report has been submitted. We&apos;ll look into it and route it to the right department.
            </p>
            <button
              onClick={() => {
                setSubmitted(false)
                setName('')
                setPhone('')
                setConstituency('')
                setComplaint('')
              }}
              className="mt-8 w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-display font-semibold text-sm shadow-lg shadow-orange-100 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
            >
              Submit another report
            </button>
          </div>
        </div>
      </div>
    )
  }
 
  return (
    <div
      className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden bg-[#FFFAF3]"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
      {sharedBg}
 
      <div className="w-full max-w-lg relative">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#F26522] transition-colors mb-6"
        >
          <span aria-hidden>←</span> Back to home
        </Link>
 
        <div className="bg-white rounded-3xl shadow-xl shadow-orange-100/60 border border-orange-50 px-8 py-10 sm:px-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
              <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={30} height={30} />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.15em] uppercase text-[#0B6E5C]">
                Tamil Nadu
              </p>
              <p className="text-xs text-slate-400">Constituency Intelligence Platform</p>
            </div>
          </div>
 
          <h1 className="font-display font-bold text-2xl text-[#1C2321] mb-1.5">Report an issue</h1>
          <p className="text-sm text-slate-500 mb-8">
            Tell us what&apos;s wrong — we&apos;ll route it to the right department and track it through to resolution.
          </p>
 
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                Your name
              </label>
              <input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
                placeholder="Full name"
              />
            </div>
 
            <div>
              <label htmlFor="phone" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                Phone number
              </label>
              <input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                type="tel"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
                placeholder="10-digit mobile number"
              />
            </div>
 
            <div>
              <label htmlFor="constituency" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                Constituency
              </label>
              <select
                id="constituency"
                value={constituency}
                onChange={(e) => setConstituency(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
              >
                <option value="">Select constituency</option>
                {CONSTITUENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
 
            <div>
              <label htmlFor="complaint" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                Describe the issue
              </label>
              <textarea
                id="complaint"
                value={complaint}
                onChange={(e) => setComplaint(e.target.value)}
                required
                rows={5}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors resize-none"
                placeholder="What's the problem? Where exactly is it happening?"
              />
            </div>
 
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}
 
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-display font-semibold text-sm shadow-lg shadow-orange-100 hover:shadow-xl hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#F26522] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-200"
            >
              {submitting ? 'Submitting…' : 'Submit report'}
            </button>
 
            <p className="text-xs text-slate-400 text-center">
              If you allow location access, we&apos;ll use it to pinpoint the issue more precisely.
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}
 
// 'use client'

// import { useState } from 'react'
// import { supabase } from '@/lib/supabase'
// import { classifyByRules, calculateSlaDeadline } from '@/lib/classifier'

// const CONSTITUENCIES = ['Andipatti', 'Periyakulam', 'Bodinayakanur', 'Cumbum']

// export default function FieldReportPage() {
//   const [name, setName] = useState('')
//   const [phone, setPhone] = useState('')
//   const [constituency, setConstituency] = useState('')
//   const [complaint, setComplaint] = useState('')
//   const [submitting, setSubmitting] = useState(false)
//   const [submitted, setSubmitted] = useState(false)
//   const [error, setError] = useState('')
//   const [locationStatus, setLocationStatus] = useState('')

//   async function handleSubmit(e: React.FormEvent) {
//     e.preventDefault()
//     setSubmitting(true)
//     setError('')
//     setLocationStatus('Getting location...')

//     navigator.geolocation.getCurrentPosition(
//       async (position) => {
//         const lat = position.coords.latitude
//         const lng = position.coords.longitude
//         setLocationStatus(`Location captured: ${lat.toFixed(4)}, ${lng.toFixed(4)}`)

//         const classification = classifyByRules(complaint)
//         const slaDeadline = calculateSlaDeadline(classification.severity)

//         const { error, data } = await supabase.from('reports').insert({
//           source: 'field_officer',
//           citizen_name: name,
//           citizen_phone: phone,
//           district: 'Theni',
//           constituency: constituency,
//           raw_text: complaint,
//           lat: lat,
//           lng: lng,
//           category: classification.category,
//           severity: classification.severity,
//           department_id: classification.department_id,
//           classified_by: 'rules',
//           sla_deadline: slaDeadline,
//         }).select()

//         setSubmitted(true)

//         if (data && data[0]) {
//           fetch('/api/classify-ai', {
//             method: 'POST',
//             headers: { 'Content-Type': 'application/json' },
//             body: JSON.stringify({ reportId: data[0].id }),
//           })
//         }
//       },
//       async (geoError) => {
//         setLocationStatus('Location permission denied or unavailable — submitting without location')

//         const classification = classifyByRules(complaint)

//         const { error, data } = await supabase.from('reports').insert({
//           source: 'field_officer',
//           citizen_name: name,
//           citizen_phone: phone,
//           district: 'Theni',
//           constituency: constituency,
//           raw_text: complaint,
//           category: classification.category,
//           severity: classification.severity,
//           department_id: classification.department_id,
//           classified_by: 'rules',
//         }).select()

//         setSubmitted(true)

//         if (data && data[0]) {
//           fetch('/api/classify-ai', {
//             method: 'POST',
//             headers: { 'Content-Type': 'application/json' },
//             body: JSON.stringify({ reportId: data[0].id }),
//           })
//         }
//       }
//     )
//   }

//   if (submitted) {
//     return (
//       <div style={{ padding: '2rem', maxWidth: '500px', margin: '0 auto' }}>
//         <h1>Report Submitted</h1>
//         <p>{locationStatus}</p>
//       </div>
//     )
//   }

//   return (
//     <div style={{ padding: '2rem', maxWidth: '500px', margin: '0 auto' }}>
//       <h1>Field Officer — Log Issue</h1>
//       <form onSubmit={handleSubmit}>
//         <div style={{ marginBottom: '1rem' }}>
//           <label>Citizen Name</label><br />
//           <input value={name} onChange={(e) => setName(e.target.value)} required style={{ width: '100%', padding: '0.5rem' }} />
//         </div>

//         <div style={{ marginBottom: '1rem' }}>
//           <label>Citizen Phone</label><br />
//           <input value={phone} onChange={(e) => setPhone(e.target.value)} required style={{ width: '100%', padding: '0.5rem' }} />
//         </div>

//         <div style={{ marginBottom: '1rem' }}>
//           <label>Constituency</label><br />
//           <select value={constituency} onChange={(e) => setConstituency(e.target.value)} required style={{ width: '100%', padding: '0.5rem' }}>
//             <option value="">Select constituency</option>
//             {CONSTITUENCIES.map((c) => (
//               <option key={c} value={c}>{c}</option>
//             ))}
//           </select>
//         </div>

//         <div style={{ marginBottom: '1rem' }}>
//           <label>Describe the Issue</label><br />
//           <textarea value={complaint} onChange={(e) => setComplaint(e.target.value)} required rows={5} style={{ width: '100%', padding: '0.5rem' }} />
//         </div>

//         {error && <p style={{ color: 'red' }}>{error}</p>}

//         <button type="submit" disabled={submitting} style={{ padding: '0.5rem 1rem' }}>
//           {submitting ? 'Submitting...' : 'Submit Report'}
//         </button>
//       </form>
//     </div>
//   )
// }


'use client'
 
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { classifyByRules, calculateSlaDeadline } from '@/lib/classifier'
 
const CONSTITUENCIES = ['Andipatti', 'Periyakulam', 'Bodinayakanur', 'Cumbum']
 
export default function FieldReportPage() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [constituency, setConstituency] = useState('')
  const [complaint, setComplaint] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [locationStatus, setLocationStatus] = useState('')
 
  async function saveReport(lat: number | null, lng: number | null) {
    const classification = classifyByRules(complaint)
    const slaDeadline = lat !== null ? calculateSlaDeadline(classification.severity) : undefined
 
    const payload: Record<string, unknown> = {
      source: 'field_officer',
      citizen_name: name,
      citizen_phone: phone,
      district: 'Theni',
      constituency: constituency,
      raw_text: complaint,
      category: classification.category,
      severity: classification.severity,
      department_id: classification.department_id,
      classified_by: 'rules',
    }
    if (lat !== null && lng !== null) {
      payload.lat = lat
      payload.lng = lng
    }
    if (slaDeadline) {
      payload.sla_deadline = slaDeadline
    }
 
    const { error: insertError, data } = await supabase.from('reports').insert(payload).select()
 
    if (insertError) {
      setError(`Could not save report: ${insertError.message}`)
      setSubmitting(false)
      return
    }
 
    setSubmitted(true)
 
    if (data && data[0]) {
      fetch('/api/classify-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportId: data[0].id }),
      })
    }
  }
 
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    setLocationStatus('Getting location…')
 
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        setLocationStatus(`Location captured: ${lat.toFixed(4)}, ${lng.toFixed(4)}`)
        await saveReport(lat, lng)
      },
      async () => {
        setLocationStatus('Location unavailable — submitting without it')
        await saveReport(null, null)
      }
    )
  }
 
  if (submitted) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center p-6">
        <div className="w-full max-w-sm text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-5">
            <svg className="w-7 h-7 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <h1 className="font-serif text-2xl text-[#1B2A4A] mb-2">Report logged</h1>
          <p className="text-sm text-slate-500">{locationStatus}</p>
          <button
            onClick={() => {
              setSubmitted(false)
              setName('')
              setPhone('')
              setConstituency('')
              setComplaint('')
              setLocationStatus('')
            }}
            className="mt-8 w-full bg-[#1B2A4A] text-white text-sm font-medium py-2.5 rounded-md hover:bg-[#243761] transition-colors"
          >
            Log another issue
          </button>
        </div>
      </div>
    )
  }
 
  return (
    <div className="min-h-screen bg-[#F7F6F3] p-6 sm:p-10">
      <div className="w-full max-w-lg mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#C98A3E]" />
            <span className="text-[#C98A3E] text-xs font-medium tracking-[0.2em] uppercase">
              Field Officer
            </span>
          </div>
          <h1 className="font-serif text-2xl text-[#1B2A4A] mb-1.5">Log an issue</h1>
          <p className="text-sm text-slate-500">
            Record a citizen&apos;s complaint on their behalf. Your current location will be captured automatically.
          </p>
        </div>
 
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="name" className="block text-xs font-medium text-slate-600 uppercase tracking-wide mb-2">
              Citizen name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C98A3E] focus:border-[#C98A3E] transition-colors"
              placeholder="Full name"
            />
          </div>
 
          <div>
            <label htmlFor="phone" className="block text-xs font-medium text-slate-600 uppercase tracking-wide mb-2">
              Citizen phone
            </label>
            <input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              type="tel"
              className="w-full px-3.5 py-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C98A3E] focus:border-[#C98A3E] transition-colors"
              placeholder="10-digit mobile number"
            />
          </div>
 
          <div>
            <label htmlFor="constituency" className="block text-xs font-medium text-slate-600 uppercase tracking-wide mb-2">
              Constituency
            </label>
            <select
              id="constituency"
              value={constituency}
              onChange={(e) => setConstituency(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#C98A3E] focus:border-[#C98A3E] transition-colors"
            >
              <option value="">Select constituency</option>
              {CONSTITUENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
 
          <div>
            <label htmlFor="complaint" className="block text-xs font-medium text-slate-600 uppercase tracking-wide mb-2">
              Describe the issue
            </label>
            <textarea
              id="complaint"
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              required
              rows={5}
              className="w-full px-3.5 py-2.5 rounded-md border border-slate-300 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C98A3E] focus:border-[#C98A3E] transition-colors resize-none"
              placeholder="What did the citizen report? Be specific about location and severity."
            />
          </div>
 
          {submitting && locationStatus && (
            <p className="text-xs text-slate-500 flex items-center gap-2">
              <span className="w-3 h-3 border-2 border-[#1B2A4A] border-t-transparent rounded-full animate-spin inline-block" />
              {locationStatus}
            </p>
          )}
 
          {error && (
            <div className="rounded-md bg-red-50 border border-red-200 px-3.5 py-2.5">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
 
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#1B2A4A] text-white text-sm font-medium py-2.5 rounded-md hover:bg-[#243761] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#C98A3E] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'Submitting…' : 'Submit report'}
          </button>
        </form>
      </div>
    </div>
  )
}
 
'use client'
 
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import StyledSelect from '@/components/Styledselect'
import CitizenNavbar from '@/components/CitizenNavbar'
 
type Constituency = {
  id: number
  name: string
}
 
export default function CitizenIdentifyPage() {
  const router = useRouter()
  const [constituencies, setConstituencies] = useState<Constituency[]>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [selectedConstituencyId, setSelectedConstituencyId] = useState<string>('')
  const [loadingLookup, setLoadingLookup] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
 
  useEffect(() => {
    async function loadConstituencies() {
      const { data } = await supabase.from('constituencies').select('id, name').order('name')
      if (data) setConstituencies(data)
    }
    loadConstituencies()
  }, [])
 
  // Look up this phone number once it looks complete (10 digits), to pre-fill
  // their last-used constituency. Still fully editable after pre-fill.
  async function handlePhoneBlur() {
    if (phone.length < 10) return
    setLoadingLookup(true)
    setError(null)
 
    const { data } = await supabase
      .from('citizens')
      .select('name, last_constituency_id')
      .eq('phone', phone)
      .maybeSingle()
 
    if (data) {
      if (!name) setName(data.name)
      if (data.last_constituency_id) setSelectedConstituencyId(String(data.last_constituency_id))
    }
    setLoadingLookup(false)
  }
 
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
 
    if (!name.trim() || phone.length < 10 || !selectedConstituencyId) {
      setError('Please fill in name, mobile number, and constituency.')
      return
    }
 
    setSubmitting(true)
 
    const constituencyId = Number(selectedConstituencyId)
 
    const { data: citizen, error: upsertError } = await supabase
      .from('citizens')
      .upsert(
        { phone, name: name.trim(), last_constituency_id: constituencyId },
        { onConflict: 'phone' }
      )
      .select('id')
      .single()
 
    setSubmitting(false)
 
    if (upsertError || !citizen) {
      setError('Something went wrong saving your details. Please try again.')
      console.error(upsertError)
      return
    }
 
    // This session's constituency choice - kept separate from last_constituency_id
    // so a citizen reporting somewhere other than home doesn't silently change their default.
    sessionStorage.setItem('citizen_id', citizen.id)
    sessionStorage.setItem('session_constituency_id', String(constituencyId))
 
    const constituencyName = constituencies.find((c) => c.id === constituencyId)?.name || ''
 
    router.push(
      `/citizen/departments?citizenId=${citizen.id}&constituencyId=${constituencyId}&constituencyName=${encodeURIComponent(constituencyName)}`
    )
  }
 
  return (
    <div
      className="min-h-screen bg-[#FFFAF3] relative overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
 
      <CitizenNavbar />
 
      <div className="flex items-center justify-center px-6 py-12 relative">
 
      {/* Background wave */}
      <svg
        className="absolute -right-32 -top-32 w-[500px] h-[500px] pointer-events-none select-none"
        viewBox="0 0 720 720"
        fill="none"
      >
        <path
          d="M720,120 C560,20 480,180 560,320 C640,460 480,560 340,540 C200,520 120,640 0,720 L720,720 Z"
          fill="#F26522"
          opacity="0.08"
        />
      </svg>
      <svg
        className="absolute -left-32 -bottom-32 w-[500px] h-[500px] pointer-events-none select-none"
        viewBox="0 0 720 720"
        fill="none"
      >
        <path
          d="M0,600 C160,700 240,540 160,400 C80,260 240,160 380,180 C520,200 600,80 720,0 L0,0 Z"
          fill="#0B6E5C"
          opacity="0.07"
        />
      </svg>
 
      <div className="w-full max-w-md relative">
        {/* Card */}
        <div className="bg-white rounded-3xl border border-orange-50 shadow-xl shadow-orange-100/60 px-8 py-10">
          <h1 className="font-display font-bold text-2xl text-[#1C2321] mb-1.5">
            Report an Issue
          </h1>
          <p className="text-sm text-slate-500 mb-8">
            Enter your details to get started.
          </p>
 
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
                placeholder="Your name"
              />
            </div>
 
            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                Mobile Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                onBlur={handlePhoneBlur}
                maxLength={10}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
                placeholder="10-digit mobile number"
              />
              {loadingLookup && (
                <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 border border-slate-400 border-t-transparent rounded-full animate-spin inline-block" />
                  Checking your details…
                </p>
              )}
            </div>
 
            {/* Constituency */}
            <div>
              <StyledSelect
                label="Constituency"
                value={selectedConstituencyId}
                onChange={setSelectedConstituencyId}
                searchable
                options={constituencies.map((c) => ({ value: String(c.id), label: c.name }))}
              />
            </div>
 
            {/* Error */}
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}
 
            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-display font-semibold text-sm shadow-lg shadow-orange-100 hover:shadow-xl hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#F26522] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-200"
            >
              {submitting ? 'Saving…' : 'Continue'}
            </button>
          </form>
        </div>
      </div>
      </div>
    </div>
  )
}
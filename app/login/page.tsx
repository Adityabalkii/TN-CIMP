'use client'
 
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { supabase } from '@/lib/supabase'
 
export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
 
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
 
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
 
    if (error) {
      setLoading(false)
      setError(error.message)
      return
    }
 
    // Route based on the signed-in user's role, not a single fixed page.
    const userId = authData.user?.id
    let destination = '/dashboard'
 
    if (userId) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single()
 
      if (profile?.role === 'minister_cmo') destination = '/dashboard/leadership'
      else if (profile?.role === 'district_admin') destination = '/dashboard/district'
      else if (profile?.role === 'field_officer') destination = '/field/report'
    }
 
    setLoading(false)
    router.push(destination)
  }
 
  return (
    <div
      className="min-h-screen flex items-center justify-center px-6 py-12 relative overflow-hidden bg-[#FFFAF3]"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .login-card-anim { animation: fadeSlideUp 0.6s ease-out both; }
        .font-display { font-family: 'Poppins', sans-serif; }
      `}</style>
 
      {/* Decorative waves, same motif as the landing page */}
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
 
      <div className="login-card-anim w-full max-w-md relative">
        {/* Back to home */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#F26522] transition-colors mb-6"
        >
          <span aria-hidden>←</span> Back to home
        </Link>
 
        <div className="bg-white rounded-3xl shadow-xl shadow-orange-100/60 border border-orange-50 px-8 py-10 sm:px-10">
          {/* Emblem + eyebrow */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
              <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={30} height={30} />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.15em] uppercase text-[#0B6E5C]">
                Government of Tamil Nadu
              </p>
              <p className="text-xs text-slate-400">Constituency Intelligence Platform</p>
            </div>
          </div>
 
          <h1 className="font-display font-bold text-2xl text-[#1C2321] mb-1.5">
            Official Sign In
          </h1>
          <p className="text-sm text-slate-500 mb-8">
            Enter your credentials to access your dashboard.
          </p>
 
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
                placeholder="you@tn.gov.in"
              />
            </div>
 
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#FFFAF3]/60 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F26522]/40 focus:border-[#F26522] transition-colors"
                placeholder="••••••••"
              />
            </div>
 
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}
 
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-display font-semibold text-sm shadow-lg shadow-orange-100 hover:shadow-xl hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#F26522] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-200"
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
 
        <p className="text-center text-xs text-slate-400 mt-6">
          For citizens: <Link href="/report" className="text-[#0B6E5C] font-medium hover:underline">report an issue here</Link> — no login required.
        </p>
      </div>
    </div>
  )
}
 
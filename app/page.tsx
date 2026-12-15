'use client'
 
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
 
/* ---------- Scroll-reveal helper ---------- */
function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
 
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
 
  return { ref, visible }
}
 
function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const { ref, visible } = useReveal()
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
      }`}
    >
      {children}
    </div>
  )
}
 
/* ---------- Temple photo, blended into the hero ---------- */
function TempleImage() {
  return (
    <div className="relative w-full max-w-md mx-auto animate-float">
      <div
        className="relative aspect-[3/4] rounded-[2.5rem] overflow-hidden shadow-2xl"
        style={{
          WebkitMaskImage:
            'linear-gradient(to bottom, black 62%, transparent 96%), linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)',
          WebkitMaskComposite: 'source-in',
          maskImage:
            'linear-gradient(to bottom, black 62%, transparent 96%), linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)',
          maskComposite: 'intersect',
        }}
      >
        <Image
          src="/images/temple_image.jpg"
          alt="Temple gopuram, Tamil Nadu"
          fill
          priority
          className="object-cover"
        />
        {/* Brand-color wash so the photo feels tied to the palette, not just dropped in */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B6E5C]/45 via-transparent to-[#F26522]/15 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#F26522]/10 to-transparent" />
      </div>
    </div>
  )
}
 
function DotGrid({ className = '' }: { className?: string }) {
  return (
    <div
      className={`absolute pointer-events-none select-none ${className}`}
      style={{
        backgroundImage: 'radial-gradient(#0B6E5C 1.5px, transparent 1.5px)',
        backgroundSize: '18px 18px',
        opacity: 0.18,
        width: '160px',
        height: '160px',
      }}
    />
  )
}
 
/* ---------- Data ---------- */
const STATS = [
  { value: '4', label: 'Pilot Constituencies' },
  { value: '8', label: 'Government Departments' },
  { value: '24/7', label: 'Realtime Tracking' },
  { value: 'AI', label: 'Powered Classification' },
]
 
const FEATURES = [
  {
    title: 'Citizen Reporting',
    desc: 'Residents submit issues through a simple web form or WhatsApp — no app download required.',
    color: '#F26522',
  },
  {
    title: 'Field Officer Tools',
    desc: 'Officers log complaints on-site with automatic GPS tagging, even without prior digital access.',
    color: '#E9A23B',
  },
  {
    title: 'AI Classification',
    desc: 'Every report is automatically categorised, scored for severity, and routed to the right department.',
    color: '#0B6E5C',
  },
  {
    title: 'SLA & Escalation',
    desc: 'Deadlines are set by severity. Overdue issues escalate automatically — nothing quietly slips through.',
    color: '#F26522',
  },
  {
    title: 'Realtime Dashboards',
    desc: 'District and department teams see new reports the moment they land, with live status updates.',
    color: '#E9A23B',
  },
  {
    title: 'Leadership Analytics',
    desc: 'Hotspot maps, resolution leaderboards, and trend lines give leadership a live view of the ground.',
    color: '#0B6E5C',
  },
]
 
const STEPS = [
  { n: '01', title: 'Report', desc: 'A citizen or field officer submits an issue, with location captured automatically.' },
  { n: '02', title: 'Classify', desc: 'AI reads the report, assigns a category and severity, and sets an SLA deadline.' },
  { n: '03', title: 'Route', desc: 'The report reaches the right department queue — no manual sorting required.' },
  { n: '04', title: 'Resolve', desc: 'Officers act on it, update its status, and leadership sees the outcome live.' },
]
 
/* ---------- Page ---------- */
export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
 
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
 
  return (
    <div className="relative min-h-screen bg-[#FFFAF3] text-[#1C2321] overflow-x-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-14px); }
        }
        .animate-float { animation: float 5s ease-in-out infinite; }
 
        @keyframes fadeSlideDown {
          from { opacity: 0; transform: translateY(-16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .hero-anim-1 { animation: fadeSlideDown 0.7s ease-out both; }
        .hero-anim-2 { animation: fadeSlideDown 0.7s ease-out 0.15s both; }
        .hero-anim-3 { animation: fadeSlideDown 0.7s ease-out 0.3s both; }
        .hero-anim-4 { animation: fadeSlideDown 0.7s ease-out 0.45s both; }
 
        .font-display { font-family: 'Poppins', sans-serif; }
      `}</style>
 
      {/* Wave pattern pinned to the viewport's right edge — stays visible while scrolling,
          tiles seamlessly so it never "runs out" regardless of page length */}
      <div
        className="fixed top-0 right-0 h-screen w-[420px] sm:w-[520px] pointer-events-none select-none -z-0"
        style={{
          backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns='http://www.w3.org/2000/svg' width='480' height='600' viewBox='0 0 480 600'>
              <path d='M480,0 C320,80 380,220 480,300 C580,380 320,520 480,600 L480,0 Z' fill='#F26522' fill-opacity='0.07'/>
              <path d='M480,0 C400,60 440,180 480,260 C520,340 380,420 420,500 C450,560 470,590 480,600 L480,0 Z' fill='#0B6E5C' fill-opacity='0.08'/>
            </svg>`
          )}")`,
          backgroundRepeat: 'repeat-y',
          backgroundSize: '480px 600px',
          backgroundPosition: 'top right',
        }}
      />
 
      {/* ---------- Nav ---------- */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled ? 'bg-[#FFFAF3]/90 backdrop-blur-md shadow-sm' : 'bg-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
              <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={28} height={28} />
            </div>
            <span className="font-display font-semibold text-sm sm:text-base">
              Constituency Intelligence Platform
            </span>
          </div>
 
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
            <a href="#features" className="hover:text-[#F26522] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[#F26522] transition-colors">How it works</a>
            <Link
              href="/login"
              className="px-5 py-2 rounded-full bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-semibold hover:shadow-lg hover:shadow-orange-200 hover:-translate-y-0.5 transition-all duration-200"
            >
              Official Login
            </Link>
          </nav>
 
          <button
            className="md:hidden w-9 h-9 flex items-center justify-center"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            <div className="space-y-1.5">
              <span className="block w-6 h-0.5 bg-[#1C2321]" />
              <span className="block w-6 h-0.5 bg-[#1C2321]" />
            </div>
          </button>
        </div>
 
        {menuOpen && (
          <div className="md:hidden px-6 pb-4 flex flex-col gap-3 bg-[#FFFAF3]">
            <a href="#features" onClick={() => setMenuOpen(false)} className="text-sm font-medium">Features</a>
            <a href="#how-it-works" onClick={() => setMenuOpen(false)} className="text-sm font-medium">How it works</a>
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-semibold text-center"
            >
              Official Login
            </Link>
          </div>
        )}
      </header>
 
      {/* ---------- Hero ---------- */}
      <section className="relative pt-36 pb-24 px-6 overflow-hidden">
        <DotGrid className="left-8 top-24 hidden lg:block" />
        <DotGrid className="right-12 bottom-8 hidden lg:block" />
 
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center relative">
          <div>
            <div className="hero-anim-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-orange-100 shadow-sm mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
              <span className="text-xs font-semibold tracking-wide uppercase text-[#0B6E5C]">
                Government of Tamil Nadu
              </span>
            </div>
 
            <h1 className="hero-anim-2 font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl leading-[1.08] mb-6">
              <span className="bg-gradient-to-r from-[#F26522] to-[#E9A23B] bg-clip-text text-transparent">
                Constituency Intelligence
              </span>
              <br />
              <span className="text-[#0B6E5C]">&amp; Management Platform</span>
            </h1>
 
            <p className="hero-anim-3 text-base sm:text-lg text-slate-600 max-w-lg mb-8 leading-relaxed">
              A statewide governance intelligence platform for people-centric, evidence-based
              decision making — from the first citizen report to final resolution.
            </p>
 
            <div className="hero-anim-4 flex flex-wrap gap-4">
              <Link
                href="/login"
                className="px-7 py-3.5 rounded-full bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white font-semibold shadow-lg shadow-orange-100 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
              >
                Official Login
              </Link>
              <Link
                href="/citizen/identify"
                className="px-7 py-3.5 rounded-full bg-white border-2 border-[#0B6E5C]/20 text-[#0B6E5C] font-semibold hover:border-[#0B6E5C] hover:-translate-y-0.5 transition-all duration-200"
              >
                Report an Issue
              </Link>
            </div>
          </div>
 
          <TempleImage />
        </div>
      </section>
 
      {/* ---------- Stats strip ---------- */}
      <section className="relative px-6 pb-6">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
          {STATS.map((s, i) => (
            <Reveal key={s.label} delay={i * 80}>
              <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-5 py-6 text-center hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                <p className="font-display font-extrabold text-2xl sm:text-3xl bg-gradient-to-r from-[#F26522] to-[#0B6E5C] bg-clip-text text-transparent">
                  {s.value}
                </p>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
 
      {/* ---------- Features ---------- */}
      <section id="features" className="relative px-6 py-28">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center mb-16">
              <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#F26522]">
                What it does
              </span>
              <h2 className="font-display font-bold text-3xl sm:text-4xl mt-3 text-[#1C2321]">
                Every report, from submission to resolution
              </h2>
            </div>
          </Reveal>
 
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 100}>
                <div
                  className="group bg-white rounded-2xl border border-slate-100 p-7 h-full hover:-translate-y-1.5 transition-all duration-300"
                  style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
                >
                  <div
                    className="w-11 h-11 rounded-xl mb-5 flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                    style={{ backgroundColor: `${f.color}18` }}
                  >
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: f.color }} />
                  </div>
                  <h3 className="font-display font-semibold text-lg mb-2">{f.title}</h3>
                  <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
 
      {/* ---------- How it works ---------- */}
      <section id="how-it-works" className="relative px-6 py-28 bg-gradient-to-b from-transparent via-orange-50/30 to-transparent">
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <div className="text-center mb-16">
              <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#0B6E5C]">
                The pipeline
              </span>
              <h2 className="font-display font-bold text-3xl sm:text-4xl mt-3">How a report moves</h2>
            </div>
          </Reveal>
 
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 relative">
            <div className="hidden lg:block absolute top-6 left-[12%] right-[12%] h-0.5 bg-gradient-to-r from-[#F26522] via-[#E9A23B] to-[#0B6E5C]" />
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 120}>
                <div className="relative text-center">
                  <div className="relative z-10 w-12 h-12 mx-auto rounded-full bg-white border-2 border-[#F26522] flex items-center justify-center font-display font-bold text-sm text-[#F26522] mb-4">
                    {s.n}
                  </div>
                  <h3 className="font-display font-semibold text-base mb-1.5">{s.title}</h3>
                  <p className="text-sm text-slate-500 leading-relaxed px-2">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
 
      {/* ---------- CTA banner ---------- */}
      <section className="relative px-6 pb-24">
        <Reveal>
          <div className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-br from-[#F26522] via-[#E9A23B] to-[#0B6E5C] px-8 sm:px-16 py-16 text-center relative overflow-hidden">
            <DotGrid className="left-6 top-6 opacity-40" />
            <DotGrid className="right-6 bottom-6 opacity-40" />
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white mb-4 relative">
              Ready to see it in action?
            </h2>
            <p className="text-white/85 max-w-lg mx-auto mb-8 relative">
              Officials can sign in to their district or leadership dashboard below.
            </p>
            <Link
              href="/login"
              className="relative inline-block px-8 py-3.5 rounded-full bg-white text-[#F26522] font-display font-semibold hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
            >
              Official Login
            </Link>
          </div>
        </Reveal>
      </section>
 
      {/* ---------- Footer ---------- */}
      <footer className="px-6 py-10 border-t border-orange-100">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
              <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={22} height={22} />
            </div>
            <span className="text-sm text-slate-500">
              Constituency Intelligence &amp; Management Platform · Tamil Nadu State Government
            </span>
          </div>
          <p className="text-xs text-slate-400">© 2026 Government of Tamil Nadu</p>
        </div>
      </footer>
    </div>
  )
}
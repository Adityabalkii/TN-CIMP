'use client'
 
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import CitizenNavbar from '@/components/CitizenNavbar'
 
const DEPARTMENTS = [
  {
    id: 2,
    slug: 'water-supply',
    name: 'Water Supply',
    description: 'Report issues with water availability, quality, or pipeline',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
        <path d="M12 2C6 9 4 13 4 16a8 8 0 0 0 16 0c0-3-2-7-8-14z" />
      </svg>
    ),
    color: '#0B6E5C',
    bg: 'bg-teal-50',
    gradient: 'from-[#0B6E5C] to-[#16a34a]',
  },
  {
    id: 3,
    slug: 'electricity',
    name: 'Electricity',
    description: 'Report power outages, wiring faults, or voltage issues',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
    color: '#E9A23B',
    bg: 'bg-amber-50',
    gradient: 'from-[#E9A23B] to-[#F26522]',
  },
  {
    id: 4,
    slug: 'sanitation',
    name: 'Sanitation',
    description: 'Report garbage, drainage, or cleanliness problems',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      </svg>
    ),
    color: '#F26522',
    bg: 'bg-orange-50',
    gradient: 'from-[#F26522] to-[#E9A23B]',
  },
]
 
export default function DepartmentPickerPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
 
  // These come from /citizen/identify via URL params
  const citizenId = searchParams.get('citizenId')
  const constituencyId = searchParams.get('constituencyId')
  const constituencyName = searchParams.get('constituencyName')
 
  function handleSelect(slug: string) {
    router.push(
      `/citizen/issue/${slug}?citizenId=${citizenId}&constituencyId=${constituencyId}&constituencyName=${encodeURIComponent(constituencyName || '')}`
    )
  }
 
  return (
    <div
      className="min-h-screen bg-[#FFFAF3] relative overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >

      <CitizenNavbar />

      <style>{`.font-display { font-family: 'Poppins', sans-serif; }`}</style>
 
      {/* Background wave */}
      <svg className="absolute -right-32 -top-32 w-[500px] h-[500px] pointer-events-none select-none" viewBox="0 0 720 720" fill="none">
        <path d="M720,120 C560,20 480,180 560,320 C640,460 480,560 340,540 C200,520 120,640 0,720 L720,720 Z" fill="#F26522" opacity="0.08" />
      </svg>
 
      <div className="max-w-lg mx-auto px-6 py-10 relative">
        {/* Header */}
        {/* <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
            <Image src="/images/Seal_of_Tamil_Nadu.svg.webp" alt="Government of Tamil Nadu" width={28} height={28} />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-[0.15em] uppercase text-[#0B6E5C]">
              Government of Tamil Nadu
            </p>
            <p className="text-xs text-slate-400">{constituencyName || 'Constituency'}</p>
          </div>
        </div> */}
 
        <h1 className="font-display font-bold text-2xl text-[#1C2321] mb-1.5">
          What would you like to report?
        </h1>
        <p className="text-sm text-slate-500 mb-8">
          Choose the department your issue belongs to.
        </p>
 
        <div className="space-y-4">
          {DEPARTMENTS.map((dept) => (
            <button
              key={dept.id}
              onClick={() => handleSelect(dept.slug)}
              className="w-full group relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-5 text-left overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${dept.gradient}`} />
              <div className="flex items-center gap-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${dept.bg}`}
                  style={{ color: dept.color }}
                >
                  {dept.icon}
                </div>
                <div className="flex-1">
                  <p className="font-display font-semibold text-base text-[#1C2321]">{dept.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{dept.description}</p>
                </div>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-5 h-5 text-slate-300 group-hover:text-[#F26522] transition-colors shrink-0"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </button>
          ))}
        </div>
 
        {/* Also rate satisfaction without reporting an issue */}
        <p className="text-center text-xs text-slate-400 mt-8">
          Not reporting an issue?{' '}
          <Link
            href={`/report?citizenId=${citizenId}&constituencyId=${constituencyId}`}
            className="text-[#0B6E5C] font-medium hover:underline"
          >
            Use the general form
          </Link>
        </p>
      </div>
    </div>
  )
}
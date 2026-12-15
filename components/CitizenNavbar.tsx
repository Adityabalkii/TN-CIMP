'use client'

import Image from 'next/image'
import Link from 'next/link'

export default function CitizenNavbar() {
  return (
    <header className="sticky top-0 z-50 w-full bg-gradient-to-r from-[#12211D] via-[#5C3A22] to-[#12211D] border-b border-black/20">
      <div className="w-full h-16 px-8 flex items-center justify-between">

        {/* Left - Government Branding */}
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white ring-1 ring-orange-100 flex items-center justify-center overflow-hidden shrink-0">
            <Image
              src="/images/Seal_of_Tamil_Nadu.svg.webp"
              alt="Government of Tamil Nadu"
              width={30}
              height={30}
            />
          </div>

          <div>
            <p
              className="font-semibold text-sm text-white leading-tight"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              Government of Tamil Nadu
            </p>

            <p className="text-[#F5B87A] text-[11px] font-semibold tracking-[0.18em] uppercase">
              Citizen Services
            </p>
          </div>
        </Link>

        {/* Right - Home */}
        <Link
          href="/"
          className="text-sm font-medium text-white/90 hover:text-[#F5B87A] transition-colors"
        >
          Home
        </Link>

      </div>
    </header>
  )
}
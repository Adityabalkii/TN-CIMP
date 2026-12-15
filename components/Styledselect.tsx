'use client'
 
import { useEffect, useRef, useState } from 'react'
 
type Option = { value: string; label: string }
 
type StyledSelectProps = {
  label: string
  value: string
  onChange: (value: string) => void
  options: Option[]
  searchable?: boolean
}
 
export default function StyledSelect({ label, value, onChange, options, searchable = false }: StyledSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
 
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
 
  const selected = options.find((o) => o.value === value)
  const filtered =
    searchable && query
      ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
      : options
 
  return (
    <div className="relative" ref={ref}>
      <label className="block text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">{label}</label>
 
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center justify-between gap-3 min-w-[220px] px-3.5 py-2.5 rounded-xl border text-sm font-medium text-slate-700 transition-all duration-200 ${
          open
            ? 'border-[#F26522] ring-2 ring-[#F26522]/25 bg-white'
            : 'border-slate-200 bg-gradient-to-br from-[#FFFAF3] to-orange-50/40 hover:border-[#F26522]/40'
        }`}
      >
        <span className="truncate">{selected?.label || 'Select'}</span>
        <svg
          className={`w-4 h-4 text-[#F26522] shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
 
      {open && (
        <div className="absolute z-50 mt-2 w-full min-w-[260px] bg-white rounded-xl border border-orange-100 shadow-xl overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#F26522] to-[#0B6E5C]" />
 
          {searchable && (
            <div className="p-2 border-b border-orange-50">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="w-full px-3 py-2 rounded-lg bg-[#FFFAF3] text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#F26522]/30"
              />
            </div>
          )}
 
          <div className="max-h-64 overflow-y-auto py-1">
            {filtered.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                  setQuery('')
                }}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                  o.value === value
                    ? 'bg-gradient-to-r from-[#F26522]/10 to-[#0B6E5C]/10 text-[#0B6E5C] font-semibold'
                    : 'text-slate-600 hover:bg-orange-50'
                }`}
              >
                {o.label}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-4 py-3 text-sm text-slate-400">No matches.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
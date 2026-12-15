import { createClient } from '@supabase/supabase-js'
import { calculateHealthScore } from '../lib/healthScore'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function fetchAllReports() {
  const pageSize = 1000
  let allReports: { constituency_id: number | null; status: string; severity: number | null }[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('reports')
      .select('constituency_id, status, severity')
      .range(from, from + pageSize - 1)

    if (error) {
      console.error('Error fetching reports page:', error)
      break
    }
    if (!data || data.length === 0) break

    allReports = allReports.concat(data)
    if (data.length < pageSize) break // last page reached

    from += pageSize
  }

  return allReports
}

async function main() {
  const { data: constituencies } = await supabase.from('constituencies').select('id, name')
  const reports = await fetchAllReports()

  if (!constituencies) {
    console.error('Fetch failed.')
    return
  }

  console.log(`Constituencies actually fetched: ${constituencies.length}`)
  console.log(`Reports actually fetched: ${reports.length}`)

  const grouped = new Map<number, { status: string; severity: number | null }[]>()
  for (const r of reports) {
    if (r.constituency_id === null) continue
    if (!grouped.has(r.constituency_id)) grouped.set(r.constituency_id, [])
    grouped.get(r.constituency_id)!.push({ status: r.status, severity: r.severity })
  }

  const scored = constituencies.map((c) => ({
    name: c.name,
    reportCount: grouped.get(c.id)?.length || 0,
    healthScore: calculateHealthScore(grouped.get(c.id) || []),
  }))

  scored.sort((a, b) => a.healthScore - b.healthScore)

  console.log('10 lowest health scores (expect hotspots here):')
  console.table(scored.slice(0, 10))

  console.log('10 highest health scores:')
  console.table(scored.slice(-10))

  const zeroReportCount = scored.filter((s) => s.reportCount === 0).length
  console.log(`Constituencies with 0 reports (defaulted to 100): ${zeroReportCount}`)
}

main()
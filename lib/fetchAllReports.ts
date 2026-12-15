import { SupabaseClient } from '@supabase/supabase-js'

export type FullReport = {
  id: string
  district: string
  constituency_id: number | null
  category: string | null
  status: string
  severity: number | null
  ai_summary: string | null
  lat: number | null
  lng: number | null
  created_at: string
  updated_at: string
  department_id: number | null
}

export async function fetchAllReportsFull(
  supabase: SupabaseClient
): Promise<FullReport[]> {
  const pageSize = 1000
  let allReports: FullReport[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('reports')
      .select('id, district, constituency_id, category, status, severity, ai_summary, lat, lng, created_at, updated_at, department_id')
      .not('raw_text', 'is', null) // skip satisfaction-only rows: they are ratings, not complaints
      .range(from, from + pageSize - 1)

    if (error) {
      console.error('Error fetching reports page:', error)
      break
    }
    if (!data || data.length === 0) break

    allReports = allReports.concat(data)
    if (data.length < pageSize) break

    from += pageSize
  }

  return allReports
}

export async function fetchAllRows<T>(
  supabase: SupabaseClient,
  table: string,
  columns: string
): Promise<T[]> {
  const pageSize = 1000
  let allRows: T[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1)

    if (error) {
      console.error(`Error fetching ${table} page:`, error)
      break
    }
    if (!data || data.length === 0) break

    allRows = allRows.concat(data as T[])
    if (data.length < pageSize) break

    from += pageSize
  }

  return allRows
}
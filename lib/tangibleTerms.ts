import { supabase } from '@/lib/supabase'

const LAKH = 100_000

// PURE. litres lost per day = population x LPCD x (NRW% / 100), returned in lakh litres.
// Returns null (no line shown) on any missing/invalid input. Never throws.
export function waterLossLakhLitresPerDay(
  population: number | null | undefined,
  lpcd: number | null | undefined,
  nrwPercent: number | null | undefined
): number | null {
  if (!Number.isFinite(population) || (population as number) <= 0) return null
  if (!Number.isFinite(lpcd) || (lpcd as number) <= 0) return null
  if (!Number.isFinite(nrwPercent) || (nrwPercent as number) < 0 || (nrwPercent as number) > 100) return null

  const suppliedLitres = (population as number) * (lpcd as number)
  const lostLitres = suppliedLitres * ((nrwPercent as number) / 100)
  return lostLitres / LAKH
}

export function formatLakhLitres(n: number): string {
  return n.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export async function fetchPopulation(constituencyId: number): Promise<number | null> {
  const { data, error } = await supabase
    .from('constituencies')
    .select('population')
    .eq('id', constituencyId)
    .maybeSingle()
  if (error || !data) return null
  return data.population ?? null
}
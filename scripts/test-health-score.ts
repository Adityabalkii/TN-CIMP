import { createClient } from '@supabase/supabase-js'
import { calculateHealthScore } from '../lib/healthScore'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function testConstituency(name: string) {
  const { data: constituency } = await supabase
    .from('constituencies')
    .select('id')
    .eq('name', name)
    .single()

  if (!constituency) {
    console.log(`Constituency "${name}" not found.`)
    return
  }

  const { data: reports } = await supabase
    .from('reports')
    .select('status, severity')
    .eq('constituency_id', constituency.id)

  if (!reports) {
    console.log(`No reports found for ${name}.`)
    return
  }

  const resolvedCount = reports.filter((r) => r.status === 'resolved').length
  const resolutionRate = resolvedCount / reports.length
  const severities = reports.map((r) => r.severity).filter((s): s is number => s !== null)
  const avgSeverity = severities.reduce((sum, s) => sum + s, 0) / severities.length

  console.log(`\n${name}:`)
  console.log(`  Total reports: ${reports.length}`)
  console.log(`  Resolution rate: ${(resolutionRate * 100).toFixed(1)}%`)
  console.log(`  Average severity: ${avgSeverity.toFixed(2)}`)
  console.log(`  Health score: ${calculateHealthScore(reports)}`)
}

async function main() {
  await testConstituency('Yercaud') // known hotspot
  await testConstituency('Krishnarayapuram') // likely baseline
}

main()
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function POST() {
  try {
    const now = new Date().toISOString()

    const { data, error } = await supabase
      .from('reports')
      .update({ status: 'escalated' })
      .eq('status', 'open')
      .lt('sla_deadline', now)
      .select()

    if (error) {
      console.error('Escalation error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      escalatedCount: data?.length || 0,
      escalatedReports: data,
    })
  } catch (err) {
    console.error('Unexpected escalation error:', err)
    return NextResponse.json({ error: 'Unexpected error' }, { status: 500 })
  }
}
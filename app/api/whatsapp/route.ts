import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { classifyByRules, calculateSlaDeadline } from '@/lib/classifier'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const from = formData.get('From') as string
  const body = formData.get('Body') as string

  const cleanedPhone = from?.replace('whatsapp:', '') || ''

 const classification = classifyByRules(body)
  const slaDeadline = calculateSlaDeadline(classification.severity)

  const { error, data } = await supabase.from('reports').insert({
    source: 'whatsapp',
    citizen_phone: cleanedPhone,
    raw_text: body,
    district: 'Theni',
    status: 'open',
    category: classification.category,
    severity: classification.severity,
    department_id: classification.department_id,
    classified_by: 'rules',
    sla_deadline: slaDeadline,
  }).select()

  if (error) {
    console.error('WhatsApp insert error:', error)
    return new NextResponse('Error', { status: 500 })
  }

  // Fire-and-forget AI enrichment
  if (data && data[0]) {
    fetch(`${req.nextUrl.origin}/api/classify-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId: data[0].id }),
    })
  }

  return new NextResponse('<Response></Response>', {
    status: 200,
    headers: { 'Content-Type': 'text/xml' },
  })
}
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { calculateSlaDeadline } from '@/lib/classifier'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const { reportId } = await req.json()

    if (!reportId) {
      return NextResponse.json({ error: 'Missing reportId' }, { status: 400 })
    }

    // Fetch the report's raw text
    const { data: report, error: fetchError } = await supabase
      .from('reports')
      .select('raw_text')
      .eq('id', reportId)
      .single()

    if (fetchError || !report) {
      console.error('Could not fetch report for AI classification:', fetchError)
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    // Call Gemini
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are classifying a citizen complaint for a government platform. Given this complaint text, respond with ONLY a JSON object (no markdown, no explanation) with these exact keys: category (one of: Road Damage, Water Supply, Electricity, Sanitation, Health, Education, Other), severity (integer 1-4, where 4 is most urgent/dangerous), sentiment (one of: angry, frustrated, neutral, calm), summary (one short sentence summarizing the issue).

Complaint text: "${report.raw_text}"`,
                },
              ],
            },
          ],
        }),
      }
    )

    if (!geminiResponse.ok) {
      console.error('Gemini API error:', await geminiResponse.text())
      return NextResponse.json({ error: 'Gemini call failed' }, { status: 200 })
    }

    const geminiData = await geminiResponse.json()
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || ''

    // Gemini sometimes wraps JSON in markdown code blocks - strip that
    const cleanedText = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

    const aiResult = JSON.parse(cleanedText)

    const updates: Record<string, unknown> = {
      category: aiResult.category,
      sentiment: aiResult.sentiment,
      ai_summary: aiResult.summary,
      classified_by: 'gemini',
    }

    // Only overwrite severity (and the SLA that depends on it) when Gemini
    // returned a valid 1-4 integer; otherwise keep the rules-based values.
    const severity = aiResult.severity
    if (Number.isInteger(severity) && severity >= 1 && severity <= 4) {
      updates.severity = severity
      updates.sla_deadline = calculateSlaDeadline(severity)
    }

    const { error: updateError } = await supabase
      .from('reports')
      .update(updates)
      .eq('id', reportId)

    if (updateError) {
      console.error('Could not update report with AI classification:', updateError)
      return NextResponse.json({ error: 'Update failed' }, { status: 200 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('AI classification error:', err)
    return NextResponse.json({ error: 'Unexpected error' }, { status: 200 })
  }
}
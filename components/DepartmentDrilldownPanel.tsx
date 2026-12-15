'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { computeDepartmentHealthScore, scoreMetric, type HealthScoreResult } from '@/lib/departmentHealthScore'
import { buildReasoning } from '@/lib/healthReasoning'
import { rankDepartmentScore, type RankResult } from '@/lib/departmentRanking'
import { fetchPopulation, waterLossLakhLitresPerDay, formatLakhLitres } from '@/lib/tangibleTerms'
import { computeTrend, TREND_WINDOW } from '@/lib/trend'
import { fetchComposition, MIN_LABELED, type Composition } from '@/lib/complaintComposition'
import { LineChart, Line, ResponsiveContainer } from 'recharts'

// Fixed bar scale: 30 points = full bar (the most one row can lose when both sources exist).
const BAR_MAX_POINTS = 30

type MetricPoint = { period_date: string; value: number }
type MetricCard = {
  metric_name: string
  target_value: number | null
  latestValue: number
  history: MetricPoint[]
}

// 75+ green, 55-74 yellow, 35-54 orange, <35 red
function scoreColor(score: number | null) {
  if (score === null) return { text: 'text-slate-400', bg: 'bg-slate-300' }
  if (score >= 75) return { text: 'text-[#0B6E5C]', bg: 'bg-[#0B6E5C]' }
  if (score >= 55) return { text: 'text-[#E9A23B]', bg: 'bg-[#E9A23B]' }
  if (score >= 35) return { text: 'text-[#F26522]', bg: 'bg-[#F26522]' }
  return { text: 'text-red-500', bg: 'bg-red-500' }
}

const TREND_COLOR = {
  good: 'text-[#0B6E5C]',
  bad: 'text-red-500',
  neutral: 'text-slate-400',
}
const TREND_ARROW = { up: '↑', down: '↓', flat: '→' }

export default function DepartmentDrilldownPanel({
  constituencyId,
  departmentId,
  constituencyName,
  departmentName,
}: {
  constituencyId: number
  departmentId: number
  constituencyName: string
  departmentName: string
}) {
  const currentKey = `${constituencyId}-${departmentId}`

  const [loading, setLoading] = useState(true)
  const [healthScore, setHealthScore] = useState<HealthScoreResult | null>(null)
  const [scoreKey, setScoreKey] = useState<string | null>(null)
  const [metricCards, setMetricCards] = useState<MetricCard[]>([])
  const [rankLoading, setRankLoading] = useState(true)
  const [rank, setRank] = useState<RankResult | null>(null)
  const [rankKey, setRankKey] = useState<string | null>(null)
  const [population, setPopulation] = useState<number | null>(null)
  const [composition, setComposition] = useState<Composition | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)

      const [score, metricsResult] = await Promise.all([
        computeDepartmentHealthScore(constituencyId, departmentId),
        supabase
          .from('department_metrics')
          .select('metric_name, value, target_value, period_date')
          .eq('constituency_id', constituencyId)
          .eq('department_id', departmentId)
          .order('period_date', { ascending: true }),
      ])

      if (cancelled) return
      setHealthScore(score)
      setScoreKey(`${constituencyId}-${departmentId}`)

      const metricRows = metricsResult.data
      if (metricsResult.error || !metricRows) {
        setMetricCards([])
        setLoading(false)
        return
      }

      const grouped = new Map<string, { target_value: number | null; history: MetricPoint[] }>()
      for (const row of metricRows) {
        if (!grouped.has(row.metric_name)) {
          grouped.set(row.metric_name, { target_value: row.target_value, history: [] })
        }
        // Skip null values so a gap is never drawn or shown as 0
        if (row.value !== null && row.value !== undefined) {
          grouped.get(row.metric_name)!.history.push({ period_date: row.period_date, value: row.value })
        }
      }

      const cards: MetricCard[] = Array.from(grouped.entries())
        .filter(([, { history }]) => history.length > 0)
        .map(([metric_name, { target_value, history }]) => ({
          metric_name,
          target_value,
          latestValue: history[history.length - 1].value,
          history,
        }))

      setMetricCards(cards)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [constituencyId, departmentId])

  // Rank loads separately so the panel never waits on the 234-constituency query.
  useEffect(() => {
    let cancelled = false
    async function loadRank() {
      setRankLoading(true)
      setRank(null)
      const result = await rankDepartmentScore(constituencyId, departmentId)
      if (cancelled) return
      setRank(result)
      setRankKey(`${constituencyId}-${departmentId}`)
      setRankLoading(false)
    }
    loadRank()
    return () => {
      cancelled = true
    }
  }, [constituencyId, departmentId])

  // Population (for the tangible-terms line) loads separately and is allowed to fail silently.
  useEffect(() => {
    let cancelled = false
    async function loadPopulation() {
      setPopulation(null)
      const p = await fetchPopulation(constituencyId)
      if (!cancelled) setPopulation(p)
    }
    loadPopulation()
    return () => {
      cancelled = true
    }
  }, [constituencyId])

  // Complaint composition loads separately and is allowed to fail silently (block just hides).
  useEffect(() => {
    let cancelled = false
    async function loadComposition() {
      setComposition(null)
      const c = await fetchComposition(constituencyId, departmentId)
      if (!cancelled) setComposition(c)
    }
    loadComposition()
    return () => {
      cancelled = true
    }
  }, [constituencyId, departmentId])

  // Dev check: rank score must equal panel score, but only when both belong to the CURRENT selection.
  useEffect(() => {
    if (
      healthScore && rank && rank.score !== null &&
      scoreKey === currentKey && rankKey === currentKey &&
      Math.abs(rank.score - healthScore.score) > 0.01
    ) {
      console.warn(`Rank score ${rank.score} differs from panel score ${healthScore.score} for ${currentKey}`)
    }
  }, [healthScore, rank, scoreKey, rankKey, currentKey])

  // Dev check: composition percentages must sum to exactly 100.
  useEffect(() => {
    if (composition && composition.total > 0) {
      const sum = composition.entries.reduce((s, e) => s + e.pct, 0)
      if (sum !== 100) console.warn(`Complaint composition percentages sum to ${sum}, expected 100`)
    }
  }, [composition])

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-8 mb-6 flex items-center justify-center text-sm text-slate-400">
        Loading department health data…
      </div>
    )
  }

  const hasScore = healthScore !== null && (healthScore.metricsScore !== null || healthScore.citizenScore !== null)
  const overallScore = hasScore ? healthScore!.score : null
  const color = scoreColor(overallScore)

  const contributions = healthScore?.contributions ?? []
  const totalLost = contributions.reduce((sum, c) => sum + c.pointsLost, 0)
  const reasoning = overallScore !== null ? buildReasoning(contributions) : null

  let rankLine: string | null = null
  if (overallScore !== null && !rankLoading && rank) {
    rankLine =
      rank.rank !== null
        ? `Ranks ${rank.rank} of ${rank.total} for ${departmentName}.`
        : 'Not ranked: no metric data for this department.'
  }

  // Tangible line: only when this department has both LPCD and NRW% (i.e. water supply data).
  const lpcdValue = contributions.find((c) => c.metric_name === 'lpcd')?.value
  const nrwValue = contributions.find((c) => c.metric_name === 'nrw_percent')?.value
  const lossLakh = waterLossLakhLitresPerDay(population, lpcdValue, nrwValue)

  return (
    <div className="relative bg-white rounded-2xl border border-orange-50 shadow-sm px-6 py-6 mb-6 overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F26522] to-[#0B6E5C]" />

      <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">
            {departmentName} · {constituencyName}
          </p>
          <h3 className="font-display font-semibold text-lg text-[#1C2321]">Department Health Score</h3>
        </div>
        <div className={`text-5xl font-display font-bold ${color.text}`}>
          {overallScore === null ? '—' : Math.round(overallScore)}
        </div>
      </div>

      {reasoning && <p className="text-sm text-[#1C2321] mb-2">{reasoning}</p>}
      {overallScore !== null && (
        <p className="text-sm font-medium text-slate-500 mb-2">{rankLine ?? 'Calculating rank…'}</p>
      )}
      {overallScore !== null && lossLakh !== null && (
        <p className="text-sm text-slate-500 mb-2">
          ≈ {formatLakhLitres(lossLakh)} lakh litres of water lost per day (est.)
        </p>
      )}
      {overallScore !== null && <div className="mb-4" />}

      {contributions.length > 0 && overallScore !== null && (
        <div className="mb-6 rounded-xl border border-slate-100 px-4 py-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Where points were lost</p>
          <ul className="space-y-2">
            {contributions.map((c) => (
              <li key={c.key} className="flex items-center gap-3 text-sm">
                <span className="w-44 shrink-0 capitalize text-[#1C2321]">{c.label}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  {c.pointsLost > 0 && (
                    <div
                      className="h-full rounded-full bg-red-400"
                      style={{ width: `${Math.min(100, (c.pointsLost / BAR_MAX_POINTS) * 100)}%` }}
                    />
                  )}
                </div>
                <span className={`w-14 text-right tabular-nums ${c.pointsLost > 0 ? 'text-red-500' : 'text-slate-400'}`}>
                  {c.pointsLost > 0 ? `−${c.pointsLost.toFixed(1)}` : '0.0'}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400 mt-3 tabular-nums">
            100 − {totalLost.toFixed(1)} = {overallScore.toFixed(1)} (shown as {Math.round(overallScore)})
          </p>
        </div>
      )}

      {overallScore !== null && composition && (
        <div className="mb-6 rounded-xl border border-slate-100 px-4 py-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">
            Complaint breakdown{composition.total > 0 ? ` · ${composition.total} categorized` : ''}
          </p>

          {composition.total === 0 ? (
            <p className="text-sm text-slate-400">No categorized complaints recorded for this department.</p>
          ) : composition.limited ? (
            <div>
              <p className="text-sm text-slate-500 mb-2">
                Only {composition.total} categorized complaint{composition.total === 1 ? '' : 's'}, too few for a reliable
                breakdown (needs {MIN_LABELED}+).
              </p>
              <p className="text-sm text-[#1C2321]">
                {composition.entries.map((e) => `${e.label}: ${e.count}`).join(' · ')}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {composition.entries.map((e) => (
                <li key={e.issue_type} className="flex items-center gap-3 text-sm">
                  <span className="w-44 shrink-0 text-[#1C2321]">{e.label}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-[#F26522]" style={{ width: `${e.pct}%` }} />
                  </div>
                  <span className="w-20 text-right tabular-nums text-slate-500">
                    {e.pct}% <span className="text-slate-400">({e.count})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {metricCards.length === 0 ? (
        <p className="text-sm text-slate-400">No metric data recorded for this department in this constituency yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {metricCards.map((card) => {
            const cardScore = scoreMetric({
              metric_name: card.metric_name,
              value: card.latestValue,
              target_value: card.target_value,
            })
            const cardColor = scoreColor(cardScore)
            const trend = computeTrend(card.metric_name, card.history)
            return (
              <div key={card.metric_name} className="rounded-xl border border-slate-100 px-4 py-4">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">
                  {card.metric_name.replace(/_/g, ' ')}
                </p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className={`text-2xl font-display font-bold ${cardColor.text}`}>
                    {card.latestValue.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-400">
                    / target {card.target_value ?? 'n/a'}
                  </span>
                </div>
                <div className={`w-2 h-2 rounded-full ${cardColor.bg} mb-2`} />
                {trend && (
                  <p className={`text-xs font-medium mb-2 tabular-nums ${TREND_COLOR[trend.sentiment]}`}>
                    {TREND_ARROW[trend.movement]}{' '}
                    {trend.movement === 'flat'
                      ? 'flat'
                      : trend.pctChange !== null
                        ? `${Math.abs(trend.pctChange).toFixed(1)}%`
                        : ''}{' '}
                    vs {TREND_WINDOW} periods ago
                  </p>
                )}
                <div style={{ height: '36px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={card.history}>
                      <Line type="monotone" dataKey="value" stroke="#F26522" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
import { METRIC_DIRECTION } from '@/lib/departmentHealthScore'

// Compare the latest value to the one this many periods earlier (seed data has 10 weekly periods everywhere).
export const TREND_WINDOW = 4
// Changes smaller than this (in %) count as flat.
export const FLAT_THRESHOLD_PCT = 2

export type TrendResult = {
  pctChange: number | null // null when the earlier value is 0 (no meaningful % from zero)
  movement: 'up' | 'down' | 'flat'
  sentiment: 'good' | 'bad' | 'neutral'
}

// PURE. history must be sorted oldest -> newest with null values already removed.
// Returns null (no badge) when there isn't enough history or the metric's direction is unknown.
export function computeTrend(
  metricName: string,
  history: { value: number }[],
  window: number = TREND_WINDOW
): TrendResult | null {
  const direction = METRIC_DIRECTION[metricName]
  if (!direction) return null
  if (history.length < window + 1) return null

  const latest = history[history.length - 1].value
  const earlier = history[history.length - 1 - window].value
  if (!Number.isFinite(latest) || !Number.isFinite(earlier)) return null

  let pctChange: number | null
  let movement: 'up' | 'down' | 'flat'

  if (earlier === 0) {
    if (latest === 0) return { pctChange: 0, movement: 'flat', sentiment: 'neutral' }
    pctChange = null
    movement = latest > 0 ? 'up' : 'down'
  } else {
    pctChange = ((latest - earlier) / Math.abs(earlier)) * 100
    if (Math.abs(pctChange) < FLAT_THRESHOLD_PCT) {
      return { pctChange, movement: 'flat', sentiment: 'neutral' }
    }
    movement = pctChange > 0 ? 'up' : 'down'
  }

  // Direction-aware: an arrow shows how the number moved, sentiment shows whether that is good or bad.
  const improving =
    (movement === 'up' && direction === 'higher_better') ||
    (movement === 'down' && direction === 'lower_better')

  return { pctChange, movement, sentiment: improving ? 'good' : 'bad' }
}
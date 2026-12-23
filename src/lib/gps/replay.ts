// Turns a GPS trail into something that can be played back: where the vehicle is at any second, and what the
// stop-finding algorithm says is happening. Coordinates are metres; times are seconds from the first fix.
import {
  deriveRouteSegments,
  extractStops,
  preprocessGps,
  PRODUCTION,
  toMetres,
  type FieldVisit,
  type GpsFix,
} from './segmentation'

export type PathPoint = { x: number; y: number; t: number }
export type Phase = { kind: 'drive' | 'visit' | 'stop' | 'lost'; from: number; to: number; name?: string; x: number; y: number }

export interface Replay {
  /** Continuous stretches of road. A gap in the signal starts a new one. */
  pieces: PathPoint[][]
  phases: Phase[]
  /** Every raw fix, and whether the algorithm kept it. */
  pings: (PathPoint & { kept: boolean })[]
  duration: number
}

/** Corner cutting: rounds the turns while keeping both ends, and carries time along. */
function round(points: PathPoint[], times = 2): PathPoint[] {
  let out = points
  for (let k = 0; k < times; k++) {
    if (out.length < 3) return out
    const next = [out[0]]
    for (let i = 0; i < out.length - 1; i++) {
      const [a, b] = [out[i], out[i + 1]]
      const mix = (f: number): PathPoint => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: a.t + (b.t - a.t) * f })
      next.push(mix(0.25), mix(0.75))
    }
    next.push(out[out.length - 1])
    out = next
  }
  return out
}

export function buildReplay(fixes: readonly GpsFix[], visits: readonly FieldVisit[]): Replay {
  const clean = preprocessGps(fixes)
  const t0 = clean[0].timestamp
  const at = (f: GpsFix): PathPoint => {
    const [x, y] = toMetres([f.latitude, f.longitude])
    return { x, y, t: (f.timestamp - t0) / 1000 }
  }
  const all = clean.map(at)
  const stops = extractStops(clean)

  // Between stops the vehicle moves; a stop holds its first position until it ends.
  const runs: PathPoint[][] = [[]]
  let i = 0
  while (i < all.length) {
    const run = runs[runs.length - 1]
    const prev = run[run.length - 1]
    if (prev && all[i].t - prev.t > PRODUCTION.maxPointGapSec) {
      runs.push([])
      continue
    }
    run.push(all[i])
    const stop = stops.find(s => s[0] === i)
    if (stop) {
      runs.push([{ ...all[i], t: all[stop[1]].t }])
      i = stop[1] + 1
    } else i++
  }
  const pieces = runs.filter(r => r.length > 1).map(r => round(r))

  const phases: Phase[] = []
  for (const s of deriveRouteSegments(fixes, visits)) {
    const from = (s.startUtc - t0) / 1000
    const to = (s.endUtc - t0) / 1000
    if (s.type !== 'MOVING') {
      const [x, y] = toMetres([s.latitude, s.longitude])
      phases.push({ kind: s.type === 'CUSTOMER_DWELL' ? 'visit' : 'stop', from, to, x, y, name: s.type === 'CUSTOMER_DWELL' ? s.customerName : undefined })
      continue
    }
    // Production counts a signal gap as travel; on a live map it has to be shown as lost signal.
    let start = from
    for (let k = 1; k < all.length; k++) {
      const [a, b] = [all[k - 1], all[k]]
      if (a.t < from || b.t > to || b.t - a.t <= PRODUCTION.maxPointGapSec) continue
      if (a.t > start) phases.push({ kind: 'drive', from: start, to: a.t, x: a.x, y: a.y })
      phases.push({ kind: 'lost', from: a.t, to: b.t, x: a.x, y: a.y })
      start = b.t
    }
    const end = all.find(p => p.t >= to) ?? all[all.length - 1]
    if (to > start) phases.push({ kind: 'drive', from: start, to, x: end.x, y: end.y })
  }

  const kept = new Set(clean)
  const keptAt = new Set(clean.map(f => `${f.timestamp}:${f.latitude}:${f.longitude}`))
  return {
    pieces,
    phases,
    pings: fixes.map(f => ({ ...at(f), kept: kept.has(f) || keptAt.has(`${f.timestamp}:${f.latitude}:${f.longitude}`) })),
    duration: all[all.length - 1].t,
  }
}

/** Position and direction of travel (radians, 0 = east, anticlockwise) at a moment. */
export function locate({ pieces }: Pick<Replay, 'pieces'>, t: number): { x: number; y: number; heading: number } {
  let piece = pieces[0]
  for (const p of pieces) if (p[0].t <= t) piece = p
  const point = (s: number) => {
    const c = Math.min(piece[piece.length - 1].t, Math.max(piece[0].t, s))
    let k = 1
    while (k < piece.length - 1 && piece[k].t < c) k++
    const [a, b] = [piece[k - 1], piece[k]]
    const f = b.t > a.t ? (c - a.t) / (b.t - a.t) : 1
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
  }
  const last = piece[piece.length - 1].t
  const now = Math.min(last, Math.max(piece[0].t, t))
  const back = point(Math.min(now, last - 14) - 6)
  const front = point(Math.max(now, piece[0].t + 6) + 14)
  return { ...point(now), heading: Math.atan2(front.y - back.y, front.x - back.x) }
}

export const phaseAt = ({ phases }: Pick<Replay, 'phases'>, t: number): number => {
  const i = phases.findIndex(p => t < p.to)
  return i < 0 ? phases.length - 1 : i
}

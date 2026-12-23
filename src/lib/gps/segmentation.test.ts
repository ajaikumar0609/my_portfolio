import { describe, expect, it } from 'vitest'
import {
  PRODUCTION,
  deriveRoutePathSegments,
  deriveRouteSegments,
  extractStops,
  haversineKm,
  preprocessGps,
  stopRadiusM,
  syntheticFieldDay,
  toLatLng,
  trailDistanceKm,
  type GpsFix,
} from './segmentation'

const fix = (x: number, sec: number, accuracy: number | null = 10, y = 100): GpsFix => {
  const [latitude, longitude] = toLatLng(x, y)
  return { latitude, longitude, accuracy, timestamp: sec * 1000 }
}
const parked = (x: number, from: number, to: number, accuracy: number | null = 10) => {
  const out: GpsFix[] = []
  for (let t = from; t <= to; t += 30) out.push(fix(x, t, accuracy))
  return out
}
const types = (points: GpsFix[], config = PRODUCTION) => deriveRouteSegments(points, [], config).map(s => s.type)
const pathPoint = (p: GpsFix) => [p.latitude, p.longitude]

describe('constants and distance', () => {
  it('keeps the production constants', () => {
    expect(PRODUCTION).toEqual({ stationaryRadiusM: 50, stationaryRadiusMaxM: 150, stopMinDurationSec: 180, maxPointGapSec: 300 })
  })
  it('uses a 6371 km sphere', () => {
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo((6371 * Math.PI) / 180, 9)
    expect(trailDistanceKm([fix(0, 0), fix(1234.4, 30)])).toBe(1.234)
  })
})

describe('preprocessGps', () => {
  it('rejects (0,0) and accuracy over 200 m, keeps exactly 200 m and unknown', () => {
    const zero: GpsFix = { latitude: 0, longitude: 0, accuracy: 5, timestamp: 0 }
    const edge = fix(10, 30, 200)
    const unknown = fix(20, 60, null)
    expect(preprocessGps([zero, edge, unknown, fix(30, 90, 200.1)])).toEqual([edge, unknown])
  })
  it('sorts by time without mutating the input', () => {
    const input = [fix(20, 60), fix(0, 0), fix(10, 30)]
    const copy = structuredClone(input)
    expect(preprocessGps(input).map(p => p.timestamp)).toEqual([0, 30000, 60000])
    expect(input).toEqual(copy)
  })
  it('keeps the best accuracy per duplicate timestamp; first wins a tie, unknown loses', () => {
    const good = fix(1, 30, 8)
    expect(preprocessGps([fix(2, 30, 60), good, fix(3, 30, 8), fix(4, 30, null)])).toEqual([good])
    expect(preprocessGps([fix(4, 30, null), good])).toEqual([good])
  })
})

describe('stopRadiusM', () => {
  const r = (a: number | null, b: number | null) => stopRadiusM({ accuracy: a }, { accuracy: b })
  it('floors at 50 m, follows the worse accuracy, caps at 150 m', () => {
    expect(r(null, null)).toBe(50)
    expect(r(null, 20)).toBe(50)
    expect(r(80, 20)).toBe(80)
    expect(r(20, 80)).toBe(80)
    expect(r(190, 20)).toBe(150)
  })
  it('is fixed when cap equals floor', () => {
    expect(stopRadiusM({ accuracy: 120 }, { accuracy: 90 }, { ...PRODUCTION, stationaryRadiusMaxM: 50 })).toBe(50)
  })
})

describe('stops', () => {
  it('needs a dwell of at least 180 s', () => {
    expect(types([...parked(100, 0, 150), fix(100, 179)])).toEqual(['MOVING'])
    expect(types(parked(100, 0, 180))).toEqual(['STATIONARY'])
  })
  it('treats poor-accuracy jitter as parked and the same jitter with good accuracy as movement', () => {
    const jitter = (acc: number) => Array.from({ length: 20 }, (_, i) => fix(i % 2 ? 100 : 190, i * 30, acc))
    expect(types(jitter(120))).toEqual(['STATIONARY'])
    expect(types(jitter(10))).toEqual(['MOVING'])
  })
  it('does not span a gap over the limit, but does span one exactly at it', () => {
    expect(extractStops([fix(100, 0), fix(100, 300)])).toEqual([[0, 1]])
    expect(extractStops([fix(100, 0), fix(100, 301)])).toEqual([])
  })
  it('shares boundary fixes between legs and stops', () => {
    const pts = [fix(0, 0), fix(100, 30), ...parked(200, 60, 300), fix(300, 330), fix(400, 360)]
    const [a, stop, b] = deriveRouteSegments(pts, [])
    expect(a).toEqual({ type: 'MOVING', startUtc: 0, endUtc: 60000, durationSeconds: 60, distanceKm: 0.2, pointCount: 3 })
    expect(stop).toMatchObject({ type: 'STATIONARY', startUtc: 60000, endUtc: 300000, durationSeconds: 240 })
    expect(b).toEqual({ type: 'MOVING', startUtc: 300000, endUtc: 360000, durationSeconds: 60, distanceKm: 0.2, pointCount: 3 })
  })
  it('returns nothing for fewer than two usable fixes', () => {
    expect(deriveRouteSegments([], [])).toEqual([])
    expect(deriveRouteSegments([fix(1, 0), fix(2, 30, 500)], [])).toEqual([])
  })
})

describe('CUSTOMER_DWELL', () => {
  const stop = parked(100, 600, 900)
  const visit = (sec: number | null, customerName: string | null = 'Sample', id = 9) => ({
    id,
    customerName,
    visitStartTime: sec === null ? null : sec * 1000,
  })
  it('matches a visit starting within 120 s either side, inclusive', () => {
    for (const t of [480, 600, 720]) {
      expect(deriveRouteSegments(stop, [visit(t)])[0]).toMatchObject({ type: 'CUSTOMER_DWELL', fieldVisitId: 9, customerName: 'Sample' })
    }
    for (const t of [479, 721, null]) expect(deriveRouteSegments(stop, [visit(t)])[0].type).toBe('STATIONARY')
  })
  it('takes the first match and names a missing customer Unknown', () => {
    expect(deriveRouteSegments(stop, [visit(700, null, 1), visit(600, 'Closer', 2)])[0]).toMatchObject({ fieldVisitId: 1, customerName: 'Unknown' })
  })
})

describe('deriveRoutePathSegments', () => {
  it('splits only above the gap limit', () => {
    const trail = (gap: number) => [fix(0, 0), fix(100, 30), fix(600, 30 + gap), fix(700, 60 + gap)]
    expect(deriveRoutePathSegments(trail(300))).toHaveLength(1)
    const t = trail(301)
    expect(deriveRoutePathSegments(t)).toEqual([t.slice(0, 2).map(pathPoint), t.slice(2).map(pathPoint)])
    // The MOVING segment itself still runs through the gap, as in production.
    expect(types(t)).toEqual(['MOVING'])
  })
  it('collapses each stop to its first and last fix', () => {
    const pts = [fix(0, 0), ...parked(100, 30, 330), fix(200, 360)]
    expect(deriveRoutePathSegments(pts)).toEqual([[pts[0], pts[1], pts[11], pts[12]].map(pathPoint)])
  })
  it('handles empty and fully filtered trails', () => {
    expect(deriveRoutePathSegments([])).toEqual([])
    expect(deriveRoutePathSegments([fix(1, 0, 500)])).toEqual([])
  })
})

describe('synthetic field day', () => {
  const run = (config = PRODUCTION, noise = 80) => {
    const { fixes, visits } = syntheticFieldDay(noise)
    return { segs: deriveRouteSegments(fixes, visits, config), path: deriveRoutePathSegments(fixes, config) }
  }
  it('is deterministic', () => expect(syntheticFieldDay(80)).toEqual(syntheticFieldDay(80)))
  it('gives the intended story at production defaults', () => {
    const { segs, path } = run()
    expect(segs.map(s => s.type)).toEqual(['MOVING', 'CUSTOMER_DWELL', 'MOVING', 'STATIONARY', 'MOVING'])
    expect(segs[1].durationSeconds).toBe(840)
    expect(path).toHaveLength(2)
  })
  it('loses the customer stop with a fixed radius', () => {
    const { segs } = run({ ...PRODUCTION, stationaryRadiusMaxM: 50 })
    expect(segs.some(s => s.type === 'CUSTOMER_DWELL' && s.durationSeconds === 840)).toBe(false)
  })
  it('reports the short pause once the dwell limit allows it', () => {
    expect(run({ ...PRODUCTION, stopMinDurationSec: 120 }).segs.filter(s => s.type === 'STATIONARY')).toHaveLength(2)
  })
  it('joins the outage once the gap limit reaches it', () => {
    expect(run({ ...PRODUCTION, maxPointGapSec: 420 }).path).toHaveLength(1)
  })
})

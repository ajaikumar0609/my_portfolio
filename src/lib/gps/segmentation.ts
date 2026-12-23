// TypeScript port of the route-segment derivation in the Yamini ERP backend
// (services/hybrid_tracking.py). Pure: no I/O, inputs are never mutated.
// The module constants of the Python version are the defaults here; `config`
// exists only so the lab can vary them. Timestamps are epoch milliseconds.

export interface GpsFix {
  latitude: number
  longitude: number
  /** Reported uncertainty in metres; null when the device gave none. */
  accuracy: number | null
  timestamp: number
}

export interface FieldVisit {
  id: number
  customerName: string | null
  visitStartTime: number | null
}

export interface SegmentationConfig {
  /** Cluster radius for stop detection (floor), metres. */
  stationaryRadiusM: number
  /** Cap for the accuracy-aware stop radius, metres. Equal to the floor = fixed radius. */
  stationaryRadiusMaxM: number
  /** Minimum dwell to qualify as a stop, seconds. */
  stopMinDurationSec: number
  /** A gap longer than this breaks the trail, seconds. */
  maxPointGapSec: number
}

export const PRODUCTION: Readonly<SegmentationConfig> = {
  stationaryRadiusM: 50,
  stationaryRadiusMaxM: 150,
  stopMinDurationSec: 180,
  maxPointGapSec: 300,
}

export const MAX_ACCURACY_M = 200
export const DWELL_MATCH_WINDOW_SEC = 120

interface SegmentBase {
  startUtc: number
  endUtc: number
  durationSeconds: number
}
export interface MovingSegment extends SegmentBase {
  type: 'MOVING'
  distanceKm: number
  pointCount: number
}
export interface StationarySegment extends SegmentBase {
  type: 'STATIONARY'
  latitude: number
  longitude: number
}
export interface CustomerDwellSegment extends SegmentBase {
  type: 'CUSTOMER_DWELL'
  latitude: number
  longitude: number
  fieldVisitId: number
  customerName: string
}
export type RouteSegment = MovingSegment | StationarySegment | CustomerDwellSegment
export type LatLng = [number, number]

const rad = (deg: number) => (deg * Math.PI) / 180

/** Great-circle distance in kilometres. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const secondsBetween = (a: GpsFix, b: GpsFix) => (b.timestamp - a.timestamp) / 1000

/** Drop (0,0) and accuracy > 200 m, sort by time, keep the best accuracy per timestamp. */
export function preprocessGps(points: readonly GpsFix[]): GpsFix[] {
  const best = new Map<number, GpsFix>()
  for (const p of points) {
    if (p.latitude === 0 && p.longitude === 0) continue
    if (p.accuracy !== null && p.accuracy > MAX_ACCURACY_M) continue
    const held = best.get(p.timestamp)
    if (!held || (p.accuracy ?? Infinity) < (held.accuracy ?? Infinity)) best.set(p.timestamp, p)
  }
  return [...best.values()].sort((a, b) => a.timestamp - b.timestamp)
}

/** The radius grows with the worse of the two accuracies, between the floor and the cap. */
export function stopRadiusM(
  anchor: Pick<GpsFix, 'accuracy'>,
  point: Pick<GpsFix, 'accuracy'>,
  config: SegmentationConfig = PRODUCTION,
): number {
  const worst = Math.max(anchor.accuracy ?? 0, point.accuracy ?? 0)
  return Math.min(Math.max(config.stationaryRadiusM, worst), config.stationaryRadiusMaxM)
}

/** Sliding-anchor stop detection over preprocessed fixes: inclusive [start, end] index pairs. */
export function extractStops(points: readonly GpsFix[], config: SegmentationConfig = PRODUCTION): [number, number][] {
  const stops: [number, number][] = []
  let i = 0
  while (i < points.length) {
    const anchor = points[i]
    let j = i
    while (j + 1 < points.length) {
      const next = points[j + 1]
      if (secondsBetween(points[j], next) > config.maxPointGapSec) break
      const distM = haversineKm(anchor.latitude, anchor.longitude, next.latitude, next.longitude) * 1000
      if (distM > stopRadiusM(anchor, next, config)) break
      j++
    }
    if (secondsBetween(anchor, points[j]) >= config.stopMinDurationSec) {
      stops.push([i, j])
      i = j + 1
    } else {
      i++
    }
  }
  return stops
}

/** Sum of distances between consecutive fixes, in km rounded to 3 decimals. */
export function trailDistanceKm(points: readonly GpsFix[]): number {
  let total = 0
  for (let k = 1; k < points.length; k++) {
    total += haversineKm(points[k - 1].latitude, points[k - 1].longitude, points[k].latitude, points[k].longitude)
  }
  return Number(total.toFixed(3))
}

function span(points: readonly GpsFix[]): SegmentBase {
  const first = points[0]
  const last = points[points.length - 1]
  return {
    startUtc: first.timestamp,
    endUtc: last.timestamp,
    durationSeconds: Math.trunc(secondsBetween(first, last)),
  }
}

/**
 * Convert a GPS trail into MOVING / STATIONARY / CUSTOMER_DWELL segments.
 * As in production, a MOVING segment runs through a data gap; only stops and
 * the drawn path (deriveRoutePathSegments) break there.
 */
export function deriveRouteSegments(
  points: readonly GpsFix[],
  fieldVisits: readonly FieldVisit[],
  config: SegmentationConfig = PRODUCTION,
): RouteSegment[] {
  const clean = preprocessGps(points)
  if (clean.length < 2) return []

  const segments: RouteSegment[] = []
  const pushMoving = (leg: GpsFix[]) =>
    segments.push({ type: 'MOVING', ...span(leg), distanceKm: trailDistanceKm(leg), pointCount: leg.length })

  let prevEnd = 0
  for (const [start, end] of extractStops(clean, config)) {
    // The stop's first fix is also the endpoint of the leg that reaches it.
    if (start > prevEnd) pushMoving(clean.slice(prevEnd, start + 1))

    const base = { ...span(clean.slice(start, end + 1)), latitude: clean[start].latitude, longitude: clean[start].longitude }
    const visit = fieldVisits.find(
      v => v.visitStartTime !== null && Math.abs(base.startUtc - v.visitStartTime) / 1000 <= DWELL_MATCH_WINDOW_SEC,
    )
    segments.push(
      visit
        ? { type: 'CUSTOMER_DWELL', ...base, fieldVisitId: visit.id, customerName: visit.customerName || 'Unknown' }
        : { type: 'STATIONARY', ...base },
    )
    prevEnd = end
  }
  if (prevEnd < clean.length - 1) pushMoving(clean.slice(prevEnd))
  return segments
}

/**
 * Display trail: each stop collapsed to its first and last fix, split into
 * separate pieces wherever consecutive fixes are further apart than the gap limit.
 */
export function deriveRoutePathSegments(points: readonly GpsFix[], config: SegmentationConfig = PRODUCTION): LatLng[][] {
  const clean = preprocessGps(points)
  const dropped = new Set<number>()
  for (const [start, end] of extractStops(clean, config)) {
    for (let k = start + 1; k < end; k++) dropped.add(k)
  }
  const pieces: LatLng[][] = [[]]
  clean.forEach((p, idx) => {
    if (idx > 0 && secondsBetween(clean[idx - 1], p) > config.maxPointGapSec && pieces[pieces.length - 1].length > 0) {
      pieces.push([])
    }
    if (!dropped.has(idx)) pieces[pieces.length - 1].push([p.latitude, p.longitude])
  })
  return pieces.filter(piece => piece.length > 0)
}

// ── Synthetic field day ─────────────────────────────────────────────────────
// Metres on an abstract plane, anchored at 0°N 0°E (open ocean) so that no
// real place is implied.

const M_PER_DEG = (6371000 * Math.PI) / 180
export const toLatLng = (x: number, y: number): LatLng => [y / M_PER_DEG, x / M_PER_DEG]
export const toMetres = ([lat, lng]: LatLng): [number, number] => [lng * M_PER_DEG, lat * M_PER_DEG]

/** Small seeded generator (mulberry32), returns values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type XY = [number, number]
const FIX_INTERVAL_SEC = 30
const STRIDE_M = 75

export const FIELD_DAY = {
  customer: [650, 900] as XY,
  customerStopSec: 840,
  pauseSec: 120,
  outageSec: 420,
  breakSec: 300,
}

/**
 * Travel, a customer stop with drifting low-accuracy fixes, a pause under the
 * dwell limit, a GPS outage, a break with no visit logged, more travel.
 * `noiseM` is the largest drift while indoors at the customer.
 */
export function syntheticFieldDay(noiseM: number, seed = 7): { fixes: GpsFix[]; visits: FieldVisit[] } {
  const random = seededRandom(seed)
  const fixes: GpsFix[] = []
  let sec = 0

  const push = (x: number, y: number, accuracy: number, atSec = sec) => {
    const [latitude, longitude] = toLatLng(x, y)
    fixes.push({ latitude, longitude, accuracy, timestamp: atSec * 1000 })
  }
  const outdoors = (x: number, y: number) => {
    const wobble = 3 + noiseM * 0.08
    push(x + (random() - 0.5) * 2 * wobble, y + (random() - 0.5) * 2 * wobble, 6 + random() * 10)
    sec += FIX_INTERVAL_SEC
  }
  const indoors = ([x, y]: XY) => {
    const angle = random() * Math.PI * 2
    const r = noiseM * (0.35 + 0.65 * Math.sqrt(random()))
    push(x + Math.cos(angle) * r, y + Math.sin(angle) * r, 8 + noiseM * (1.4 + 0.5 * random()))
    sec += FIX_INTERVAL_SEC
  }
  // Fixes strictly between two waypoints; the waypoint itself comes from what follows.
  const travel = ([x1, y1]: XY, [x2, y2]: XY) => {
    const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / STRIDE_M)
    for (let i = 1; i < n; i++) outdoors(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n)
  }
  const wait = ([x, y]: XY, seconds: number) => {
    for (let t = 0; t <= seconds; t += FIX_INTERVAL_SEC) outdoors(x, y)
  }

  const { customer } = FIELD_DAY
  outdoors(120, 200)
  travel([120, 200], [120, 700])
  // Same timestamp reported twice; the worse one must lose.
  push(180, 660, 70, sec - FIX_INTERVAL_SEC)
  outdoors(120, 700)
  travel([120, 700], customer)

  const arrival = sec
  outdoors(...customer)
  for (let t = FIX_INTERVAL_SEC; t <= FIELD_DAY.customerStopSec; t += FIX_INTERVAL_SEC) indoors(customer)

  travel(customer, [1100, 900])
  // One hopeless fix, over the 200 m accuracy filter.
  push(1010, 1160, 350, sec - FIX_INTERVAL_SEC / 2)
  outdoors(1100, 900)
  travel([1100, 900], [1100, 600])
  wait([1100, 600], FIELD_DAY.pauseSec)
  travel([1100, 600], [1250, 600])
  outdoors(1250, 600)

  sec += FIELD_DAY.outageSec - FIX_INTERVAL_SEC
  outdoors(1650, 480)
  travel([1650, 480], [1850, 480])
  outdoors(1850, 480)
  travel([1850, 480], [1850, 850])
  wait([1850, 850], FIELD_DAY.breakSec)
  travel([1850, 850], [1850, 1300])
  outdoors(1850, 1300)
  travel([1850, 1300], [1480, 1340])
  outdoors(1480, 1340)

  return { fixes, visits: [{ id: 1, customerName: 'Sample customer', visitStartTime: (arrival + 45) * 1000 }] }
}

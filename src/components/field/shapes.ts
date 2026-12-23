import { deriveRoutePathSegments, deriveRouteSegments, seededRandom, syntheticFieldDay, toMetres, type LatLng } from '@/lib/gps/segmentation'
import { spiral } from './brain'

// Every shape is the same number of points, so any one can turn into any other.
// Units: x right, y down, z towards the viewer; the visible box is roughly -1..1.
export type Scene = 'portrait' | 'map' | 'uzhavan' | 'neuro' | 'driver' | 'yamini' | 'kavya' | 'dust'

type V3 = [number, number, number]
/** x, y, z, size (in shape units); r, g, b (0-255), alpha (0-1); and for points on a path, how far along it (0-1). */
type P = [number, number, number, number, number, number, number, number, number?]
export const STRIDE = 24

const IVORY: V3 = [244, 241, 234]
const mixc = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function pack(n: number, seed: number, make: (r: () => number, i: number) => P): ArrayBuffer {
  const buf = new ArrayBuffer(n * STRIDE)
  const f = new Float32Array(buf)
  const u = new Uint8Array(buf)
  const r = seededRandom(seed)
  for (let i = 0; i < n; i++) {
    const p = make(r, i)
    f.set([p[0], p[1], p[2], p[3]], i * 6)
    f[i * 6 + 5] = p[8] ?? -1
    u.set([p[4], p[5], p[6], p[7] * 255], i * STRIDE + 16)
  }
  return buf
}

const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 2

/** Share of the photo, from the top, that keeps every pixel so the face stays sharp. */
const HEAD = 0.34
const kept = (x: number, y: number, h: number) => y < h * HEAD || (x + y) % 2 === 0

/** How many points a photo needs at full size. */
export function photoPoints({ width: w, height: h, data }: ImageData): number {
  let n = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 140 && kept(x, y, h)) n++
  return n
}

/** The real photo, one point per kept pixel. Lower down, more and more of them have already let go. */
export function portrait(n: number, img: ImageData): ArrayBuffer {
  const { width: w, height: h, data } = img
  const solid: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 140 && kept(x, y, h)) solid.push(y * w + x)
  const r = seededRandom(3)
  for (let i = solid.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[solid[i], solid[j]] = [solid[j], solid[i]]
  }
  const pitch = 2 / h
  return pack(n, 5, (q, i) => {
    const k = solid[i % solid.length]
    const px = k % w
    const py = Math.floor(k / w)
    const x = ((px + 0.5 - w / 2) / h) * 2
    const y = ((py + 0.5) / h) * 2 - 1
    const c = [data[k * 4], data[k * 4 + 1], data[k * 4 + 2]]
    const loose = Math.max(0, (y - 0.3) / 0.7)
    const free = i >= solid.length || q() < loose * loose * 0.7
    const z = 0.2 * Math.max(0, 1 - Math.hypot(x / 0.4, (y + 0.62) / 0.45))
    const lit = c.map(v => Math.min(255, v * 1.12)) as V3
    return free
      ? [x * (1 + q() * 0.5) + gauss(q) * 0.12, y + q() * 0.12, z + gauss(q) * 0.5, pitch * 1.1, ...lit, y > 0.2 ? 0.55 * (1 - loose * 0.5) : 0]
      : [x, y, z, pitch * (py < h * HEAD ? 1.75 : 2.5), ...lit, 1]
  })
}

/** Faint dust along the lines the notes are written on, just inside the sphere. */
const map = (n: number) =>
  pack(n, 11, r => {
    const { theta, turn } = spiral(r())
    const q = 0.94 + gauss(r) * 0.03
    return [Math.sin(theta) * Math.cos(turn) * q, -Math.cos(theta) * q, Math.sin(theta) * Math.sin(turn) * q, 0.004, ...IVORY, r() < 0.3 ? 0.2 : 0]
  })

/** A groundnut leaf: four leaflets on one stem, some with the leaf spot the model had to find. */
function leaf(n: number): ArrayBuffer {
  const gold: V3 = [216, 179, 90]
  const green: V3 = [122, 158, 74]
  const brown: V3 = [120, 62, 30]
  const leaflets = [
    { x: 0.02, y: -0.08, a: -1.05, l: 1.05, w: 0.3 },
    { x: -0.02, y: -0.08, a: -2.09, l: 1.05, w: 0.3 },
    { x: 0.02, y: 0.12, a: -0.18, l: 0.9, w: 0.26 },
    { x: -0.02, y: 0.12, a: -2.96, l: 0.9, w: 0.26 },
  ]
  const s = seededRandom(21)
  const spots = leaflets.map(() => Array.from({ length: 7 }, () => [0.2 + s() * 0.65, (s() - 0.5) * 1.3, 0.025 + s() * 0.03]))
  return pack(n, 22, r => {
    if (r() < 0.05) {
      const t = r()
      return [Math.sin(t * 2.2) * 0.05 + gauss(r) * 0.012, -0.08 + t * 1.05, gauss(r) * 0.012, 0.007, ...gold, 0.9]
    }
    const k = Math.floor(r() * 4)
    const L = leaflets[k]
    let t = Math.pow(r(), 0.8)
    const half = (q: number) => L.w * Math.pow(Math.sin(Math.PI * Math.pow(q, 1.25)), 0.75)
    let v = r() * 2 - 1
    const kind = r()
    let light = 0.35 + 0.35 * r()
    if (kind < 0.12) v = gauss(r) * 0.03
    else if (kind < 0.42) {
      // Side veins leave the midrib and bend towards the tip.
      const vein = Math.floor(r() * 9) / 9
      v = r() * 2 - 1
      t = Math.min(0.99, vein + 0.03 + Math.abs(v) * 0.16)
      light = 1
    } else if (kind < 0.56) {
      v = Math.sign(v) * (1 - r() * 0.03)
      light = 1
    }
    const across = v * half(t)
    const along = t * L.l
    const ca = Math.cos(L.a)
    const sa = Math.sin(L.a)
    const z = 0.22 * Math.sin(t * 2.6) + Math.abs(v) * 0.13 - 0.1
    const spot = spots[k].some(([st, sv, sr]) => Math.hypot(along - st * L.l, across - sv * half(st)) < sr)
    const c = spot ? brown : mixc(green, gold, 0.25 + 0.6 * t + (light > 0.9 ? 0.2 : 0))
    return [L.x + ca * along - sa * across, L.y + sa * along + ca * across, z, 0.0065, ...c, spot ? 1 : light]
  })
}

/**
 * 100 scans for every 100 in the public test set. The 67 with a near-copy in the training folder
 * are lilac and have that copy sitting just behind them; the grid turns to show it.
 */
function scans(n: number): ArrayBuffer {
  const s = seededRandom(31)
  const order = Array.from({ length: 100 }, (_, i) => [i, s()]).sort((a, b) => a[1] - b[1]).map(e => e[0])
  const leaked = new Set(order.slice(0, 67))
  const slots = [...Array(100).keys()].map(i => ({ i, twin: false })).concat([...leaked].map(i => ({ i, twin: true })))
  return pack(n, 32, r => {
    const { i, twin } = slots[Math.floor(r() * slots.length)]
    const cx = ((i % 10) - 4.5) * 0.2
    const cy = (Math.floor(i / 10) - 4.5) * 0.2
    const a = r() * Math.PI * 2
    const k = r()
    // Skull ring, then folded tissue either side of the midline.
    let rad = k < 0.35 ? 1 : 0.8 * Math.sqrt(r())
    if (k >= 0.35) rad *= 0.86 + 0.14 * Math.sin(a * 9 + rad * 14)
    let x = Math.cos(a) * rad
    if (k >= 0.35 && Math.abs(x) < 0.09) x = 0.09 * Math.sign(x || 1)
    const c: V3 = leaked.has(i) ? [195, 166, 255] : IVORY
    const back = twin ? 1 : 0
    return [cx + x * 0.062 + back * 0.03, cy + Math.sin(a) * rad * 0.076 - back * 0.04, back * -0.16, 0.0055, ...c, leaked.has(i) ? (twin ? 0.6 : 0.9) : 0.35]
  })
}

/** An eye with the six landmarks the eye-openness ratio is measured from. The field makes it blink. */
function eye(n: number): ArrayBuffer {
  const red: V3 = [255, 138, 138]
  const lid = (x: number, top: boolean) => (top ? -0.5 : 0.4) * Math.pow(Math.max(0, 1 - x * x), top ? 0.8 : 0.9)
  const marks: [number, number][] = [[-1, 0], [-0.38, lid(-0.38, true)], [0.38, lid(0.38, true)], [1, 0], [0.38, lid(0.38, false)], [-0.38, lid(-0.38, false)]]
  const bulge = (x: number, y: number) => 0.3 * (1 - x * x) * (1 - 0.4 * y * y)
  return pack(n, 41, r => {
    const k = r()
    if (k < 0.2) {
      const x = r() * 2 - 1
      const top = r() < 0.6
      return [x, lid(x, top) + gauss(r) * 0.018, bulge(x, lid(x, true)), 0.007, ...IVORY, 0.9]
    }
    if (k < 0.3) {
      const x = (r() * 2 - 1) * 0.93
      const t = Math.pow(r(), 1.3)
      const root = Math.round(x * 30) / 30
      return [root + root * t * 0.24, lid(root, true) - t * (0.2 - 0.08 * Math.abs(root)), bulge(x, lid(x, true)) + t * 0.18, 0.005, ...IVORY, 0.7 * (1 - t * 0.6)]
    }
    if (k < 0.36) {
      const m = marks[Math.floor(r() * 6)]
      const a = r() * 6.283
      const q = 0.026 * Math.sqrt(r())
      return [m[0] + Math.cos(a) * q, m[1] + Math.sin(a) * q, bulge(m[0], m[1]) + 0.02, 0.007, ...red, 1]
    }
    if (k < 0.4) {
      // The three distances the ratio is made of.
      const [a, b] = [[0, 3], [1, 5], [2, 4]][Math.floor(r() * 3)]
      const t = Math.floor(r() * 60) / 60
      const x = marks[a][0] + (marks[b][0] - marks[a][0]) * t
      const y = marks[a][1] + (marks[b][1] - marks[a][1]) * t
      return [x, y, bulge(x, y) + 0.02, 0.006, ...red, 0.85]
    }
    if (k < 0.86) {
      const a = r() * 6.283
      const fibre = 0.5 + 0.5 * Math.sin(a * 46 + Math.sin(a * 7) * 3)
      const q = 0.15 + 0.23 * Math.pow(r(), 0.8)
      const x = Math.cos(a) * q
      const y = Math.min(lid(x, false), Math.max(lid(x, true), Math.sin(a) * q - 0.03))
      return [x, y, bulge(x, y) + 0.02, 0.0065, ...mixc(red, [120, 40, 48], 1 - fibre), 0.45 + 0.5 * fibre]
    }
    const x = r() * 2 - 1
    const y = lid(x, true) + (lid(x, false) - lid(x, true)) * r()
    return [x, y, bulge(x, y), 0.004, ...IVORY, Math.hypot(x, y + 0.03) < 0.38 ? 0 : 0.28]
  })
}

/**
 * The real route algorithm's output on a synthetic day, as land. Every stop it finds is a mountain whose height is the
 * time spent there; the cleaned route runs over the ground and carries a pulse; raw GPS fixes hang above it.
 */
function land(n: number): ArrayBuffer {
  const { fixes, visits } = syntheticFieldDay(80)
  const flat = (ll: LatLng): [number, number] => {
    const [x, y] = toMetres(ll)
    return [(-(x - 985) / 830) * 0.92, ((y - 640) / 560) * 0.5]
  }
  const lines = deriveRoutePathSegments(fixes).flatMap(piece => piece.slice(1).map((p, i) => [flat(piece[i]), flat(p)] as const))
  const lengths = lines.map(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]))
  const total = lengths.reduce((a, b) => a + b, 0)
  const stops = deriveRouteSegments(fixes, visits).flatMap(s => (s.type === 'MOVING' ? [] : [{ at: flat([s.latitude, s.longitude]), up: s.durationSeconds / 840 }]))

  const toRoute = (x: number, z: number) => {
    let best = 9
    for (const [a, b] of lines) {
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t))
    }
    return best
  }
  const ground = (x: number, z: number) => {
    let up = 0.075 * Math.exp(-((toRoute(x, z) / 0.11) ** 2))
    for (const s of stops) {
      const d = Math.hypot(x - s.at[0], z - s.at[1])
      up += s.up * (0.56 * Math.exp(-((d / 0.15) ** 2)) + 0.17 * Math.exp(-((d / 0.42) ** 2)))
    }
    return up
  }
  // Heights on a grid, read back smoothly, so finding points on contour lines stays cheap.
  const GX = 280
  const GZ = 160
  const X = 1.3
  const Z = 0.78
  const grid = new Float32Array((GX + 1) * (GZ + 1))
  for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) grid[j * (GX + 1) + i] = ground((i / GX) * 2 * X - X, (j / GZ) * 2 * Z - Z)
  const up = (x: number, z: number) => {
    const fx = Math.min(GX - 0.001, Math.max(0, ((x + X) / (2 * X)) * GX))
    const fz = Math.min(GZ - 0.001, Math.max(0, ((z + Z) / (2 * Z)) * GZ))
    const i = Math.floor(fx)
    const j = Math.floor(fz)
    const u = fx - i
    const v = fz - j
    const k = j * (GX + 1) + i
    return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + GX + 1] * (1 - u) + grid[k + GX + 2] * u) * v
  }
  const slate: V3 = [92, 112, 138]
  const orange: V3 = [255, 155, 106]
  const pale: V3 = [255, 240, 222]
  const tint = (h: number): V3 => (h < 0.26 ? mixc(slate, orange, h / 0.26) : mixc(orange, pale, Math.min(1, (h - 0.26) / 0.5)))
  const fade = (x: number, z: number) => Math.min(1, (1 - Math.abs(x) / X) * 5) * Math.min(1, (1 - Math.abs(z) / Z) * 4)
  const drop = 0.12
  const STEP = 0.024

  return pack(n, 51, r => {
    const k = r()
    if (k < 0.66) {
      for (let tries = 0; tries < 60; tries++) {
        const x = (r() * 2 - 1) * X
        const z = (r() * 2 - 1) * Z
        const h = up(x, z)
        const slope = Math.hypot(up(x + 0.01, z) - up(x - 0.01, z), up(x, z + 0.01) - up(x, z - 0.01)) / 0.02
        const off = Math.abs(h / STEP - Math.round(h / STEP)) * STEP
        if (h < STEP * 0.4 || slope < 0.012 || off > slope * 0.0022) continue
        const major = Math.round(h / STEP) % 5 === 0
        return [x, drop - Math.round(h / STEP) * STEP, z, major ? 0.0052 : 0.0036, ...tint(h), fade(x, z) * Math.min(1, (major ? 0.75 : 0.42) + h * 0.9)]
      }
    }
    if (k < 0.8) {
      const x = (r() * 2 - 1) * X
      const z = (r() * 2 - 1) * Z
      const h = up(x, z)
      return [x, drop - h, z, 0.003, ...tint(h), fade(x, z) * 0.13]
    }
    if (k < 0.96) {
      let d = r() * total
      const along = d / total
      let i = 0
      while (i < lines.length - 1 && d > lengths[i]) d -= lengths[i++]
      const t = lengths[i] ? d / lengths[i] : 0
      const [a, b] = lines[i]
      const x = a[0] + (b[0] - a[0]) * t + gauss(r) * 0.006
      const z = a[1] + (b[1] - a[1]) * t + gauss(r) * 0.006
      return [x, drop - up(x, z) - 0.012, z, 0.0045, ...IVORY, 0.13, along]
    }
    const f = fixes[Math.floor(r() * fixes.length)]
    const [x, z] = flat([f.latitude, f.longitude])
    return [x + gauss(r) * 0.006, drop - up(x, z) - 0.075 + gauss(r) * 0.006, z + gauss(r) * 0.006, 0.0045, ...pale, 0.75]
  })
}

function truck(n: number): ArrayBuffer {
  const cyan: V3 = [77, 232, 255]
  const boxes = [
    { a: [-1, -0.5, -0.27], b: [0.4, 0.28, 0.27], w: 0.55 },
    { a: [0.46, -0.24, -0.25], b: [0.95, 0.28, 0.25], w: 0.25 },
  ]
  const wheels = [-0.78, -0.52, 0.02, 0.7]
  return pack(n, 61, r => {
    const k = r()
    if (k < 0.16) {
      const x = wheels[Math.floor(r() * 4)]
      const a = r() * 6.283
      const q = r() < 0.55 ? 0.13 : 0.13 * Math.sqrt(r())
      return [x + Math.cos(a) * q, 0.34 + Math.sin(a) * q, (r() < 0.5 ? 1 : -1) * (0.24 + r() * 0.04), 0.0065, ...IVORY, 0.85]
    }
    if (k < 0.24) {
      // Road markings
      const x = Math.floor(r() * 9) / 4.5 - 1 + r() * 0.12
      return [x * 1.15, 0.48, 0.45 + gauss(r) * 0.02, 0.006, ...IVORY, 0.5]
    }
    const B = r() < 0.7 ? boxes[0] : boxes[1]
    const u = [r(), r(), r()]
    const edge = r() < 0.4
    const face = Math.floor(r() * 3)
    u[face] = Math.round(u[face])
    if (edge) u[(face + 1) % 3] = Math.round(u[(face + 1) % 3])
    // Container ribs along the side
    const rib = !edge && face === 2 && B === boxes[0]
    if (rib) u[0] = (Math.floor(u[0] * 22) + 0.5) / 22
    const p = B.a.map((v, i) => v + (B.b[i] - v) * u[i]) as V3
    const glass = B === boxes[1] && p[1] < -0.02 && p[0] > 0.6
    if (B === boxes[1] && p[1] < 0) p[0] -= -p[1] * 0.35 * u[0]
    return [...p, 0.0065, ...(glass ? IVORY : cyan), edge ? 1 : rib ? 0.55 : 0.28]
  })
}

const dust = (n: number) =>
  pack(n, 71, r => [r() * 2.6 - 1.3, r() * 2.6 - 1.3, gauss(r) * 0.7, 0.0016 + r() * 0.0012, ...IVORY, 0])

export const build: Record<Exclude<Scene, 'portrait'>, (n: number) => ArrayBuffer> = {
  map, uzhavan: leaf, neuro: scans, driver: eye, yamini: land, kavya: truck, dust,
}

/** Half-extents each shape needs, used to fit it into its slot. */
export const extent: Record<Scene, [number, number]> = {
  portrait: [0.622, 1], map: [1.05, 1.05], uzhavan: [1.05, 1.05], neuro: [1.12, 1.05], driver: [1.12, 0.8], yamini: [1.3, 0.6], kavya: [1.15, 0.72], dust: [1, 1],
}

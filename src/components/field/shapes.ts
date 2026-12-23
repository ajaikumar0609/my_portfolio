import { deriveRoutePathSegments, deriveRouteSegments, seededRandom, syntheticFieldDay, toMetres, type LatLng } from '@/lib/gps/segmentation'

// Every shape is the same number of points, so any one can turn into any other.
// Units: x right, y down, z towards the viewer; the visible box is roughly -1..1.
export type Scene = 'wave' | 'orb' | 'galaxy' | 'uzhavan' | 'neuro' | 'driver' | 'yamini' | 'kavya' | 'dust'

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

/**
 * A brain, made from maths: two folded halves, the cerebellum and the stem. Points with a path value of -2 are
 * inside it and stay dark until the scan line reaches them, so each pass shows a slice, as an MRI does.
 */
function brain(n: number): ArrayBuffer {
  const lilac: V3 = [186, 150, 255]
  const deep: V3 = [112, 84, 214]
  const pink: V3 = [240, 190, 255]
  // Winding bands: the crest of each is a fold, the gap between two is a groove.
  const fold = (x: number, y: number, z: number) => {
    const v = Math.sin(x * 3.1 + 1.3 * Math.sin(y * 2.7 + z * 1.9)) + Math.sin(y * 3.7 + 1.2 * Math.sin(z * 3.1 + x * 2.2)) + Math.sin(z * 3.4 + 1.1 * Math.sin(x * 2.9 - y * 2.3))
    return 0.5 + 0.5 * Math.cos(v * 5.6)
  }
  /** The outer surface in a given direction. y is up here. */
  const surface = (dx: number, dy: number, dz: number): V3 => {
    const x = dx * (dx > 0 ? 1 : 0.98)
    let y = dy > 0 ? dy * 0.7 : dy * (0.42 - 0.12 * Math.max(0, dx))
    const z = dz * 0.74 * (1 - 0.16 * Math.max(0, dx))
    // The temporal lobe hangs below the side fissure.
    if (dy < 0.1) y -= 0.15 * Math.exp(-(((x - 0.22) / 0.42) ** 2)) * Math.min(1, Math.abs(dz) * 1.5)
    // The two halves part along the top.
    if (dy > 0) y -= 0.16 * Math.exp(-((z / 0.055) ** 2)) * dy
    return [x, y, z]
  }
  const sphere = (r: () => number): V3 => {
    const y = r() * 2 - 1
    const a = r() * 6.2832
    const q = Math.sqrt(1 - y * y)
    return [q * Math.cos(a), y, q * Math.sin(a)]
  }
  const UP = 0.1
  return pack(n, 32, r => {
    const kind = r()
    if (kind < 0.2) {
      const [x, y, z] = surface(...sphere(r))
      const t = 0.95 * Math.cbrt(r())
      const grey = t > 0.8 || fold(x * 1.4 * t, y * 1.4 * t, z * 1.4 * t) > 0.72
      const hollow = Math.hypot(x * t * 1.5, (y * t - 0.08) * 4, (Math.abs(z * t) - 0.12) * 7) < 0.75
      return [x * t, -y * t + -UP, z * t, 0.0052, ...(grey ? pink : lilac), hollow ? 0 : grey ? 1 : 0.32, -2]
    }
    if (kind < 0.31) {
      const [dx, dy, dz] = sphere(r)
      const ridge = 0.5 + 0.5 * Math.cos((dy * 0.24 + 0.05 * dx) * 118)
      const k = 0.95 + 0.05 * ridge
      const mid = 1 - 0.25 * Math.exp(-((dz / 0.12) ** 2))
      return [-0.62 + dx * 0.34 * k * mid, 0.44 - dy * 0.23 * k - UP, dz * 0.48 * k, 0.005, ...mixc(deep, lilac, ridge), 0.12 + 0.75 * ridge * ridge]
    }
    if (kind < 0.35) {
      const t = r()
      const a = r() * 6.2832
      const q = 0.125 - 0.05 * t + 0.03 * Math.exp(-(((t - 0.3) / 0.16) ** 2))
      return [-0.26 - 0.16 * t + Math.cos(a) * q, 0.3 + 0.66 * t - UP, Math.sin(a) * q, 0.005, ...mixc(lilac, deep, t), 0.5 * (1 - t * 0.75)]
    }
    let best: P = [0, 0, 0, 0, 0, 0, 0, 0]
    for (let i = 0; i < 5; i++) {
      const [dx, dy, dz] = sphere(r)
      const [x, y, z] = surface(dx, dy, dz)
      const side = dz < 0 ? 2.4 : 0
      const f = fold(x * 1.25 + side, y * 1.5, z * 1.45 + side)
      // The long groove between the temporal lobe and the rest.
      const t = Math.min(1, Math.max(0, (0.62 - x) / 0.92))
      const sylvian = Math.abs(dz) > 0.35 ? Math.exp(-(((y - (-0.17 + 0.26 * t)) / 0.035) ** 2)) * (x < 0.66 && x > -0.34 ? 1 : 0) : 0
      const part = dy > -0.1 ? Math.exp(-((z / 0.03) ** 2)) : 0
      const light = f * (1 - 0.95 * sylvian) * (1 - 0.95 * part)
      const k = 0.94 + 0.07 * f - 0.05 * sylvian
      best = [x * k, -y * k - UP, z * k, 0.0052, ...mixc(mixc(deep, lilac, Math.min(1, f * 1.4)), pink, Math.max(0, f - 0.75) * 2), 0.05 + 0.85 * Math.pow(light, 1.6)]
      if (r() < 0.12 + light) break
    }
    return best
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

/** The quiet opening: fine lines of one neutral colour, like a signal seen from the side. */
const wave = (n: number) =>
  pack(n, 81, r => {
    const line = Math.floor(r() * 44) / 43
    const x = r() * 3 - 1.5
    const z = line * 1.5 - 0.75
    const y = 0.13 * Math.sin(x * 2.1 + line * 2.6) + 0.07 * Math.sin(x * 4.3 - line * 4.1) + (line - 0.5) * 0.62
    const ends = Math.min(1, (1.5 - x) * 1.6) * Math.min(1, Math.max(0, (x + 1.35) * 0.9))
    return [x, y, z, 0.0026, ...IVORY, 0.3 * ends * (0.35 + 0.65 * Math.sin(line * Math.PI))]
  })

const dust = (n: number) =>
  pack(n, 71, r => [r() * 2.6 - 1.3, r() * 2.6 - 1.3, gauss(r) * 0.7, 0.0016 + r() * 0.0012, ...IVORY, r() < 0.16 ? 0.16 : 0])

export const build: Record<Exclude<Scene, 'orb' | 'galaxy' | 'uzhavan'>, (n: number) => ArrayBuffer> = {
  wave, neuro: brain, driver: eye, yamini: land, kavya: truck, dust,
}

/** Half-extents each shape needs, used to fit it into its slot. */
export const extent: Record<Scene, [number, number]> = {
  wave: [1.35, 0.6], orb: [1.1, 1.1], galaxy: [1.45, 1], uzhavan: [1.12, 1.22], neuro: [1.08, 0.92], driver: [1.12, 0.8], yamini: [1.3, 0.6], kavya: [1.15, 0.72], dust: [1, 1],
}

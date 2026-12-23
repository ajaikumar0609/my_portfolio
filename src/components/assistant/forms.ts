// The shapes the assistant's light can take. Every shape is made from maths here: no models, photos or scans.
// Points are generated in random order, so drawing only the first half still shows the whole shape.
import type { Group } from '@/data/knowledge'
import { build as fieldShapes, STRIDE } from '@/components/field/shapes'
import { colorOfGroup, GROUPS } from './groups'

export interface Form {
  /** x, y, z in a space about 2 units tall, y up. */
  pos: Float32Array
  /** r, g, b, size. */
  col: Float32Array
  /** Place along a vein, street or route (0-1) where pulses of light travel, or -1. */
  flow: Float32Array
}
export type FormName = 'orb' | 'disc' | 'leaf' | 'city' | 'galaxy' | 'brain' | 'eye' | 'truck'

type RGB = [number, number, number]
const hex = (h: string): RGB => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)) as RGB
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const LIME = hex('#B5FF55')
const IVORY = hex('#F4F1EA')
const TAU = Math.PI * 2

function build(n: number, seed: number, point: (r: () => number, put: (x: number, y: number, z: number, c: RGB, light: number, size: number, flow?: number) => void) => void): Form {
  const f: Form = { pos: new Float32Array(n * 3), col: new Float32Array(n * 4), flow: new Float32Array(n) }
  let s = seed
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < n; i++)
    point(r, (x, y, z, c, light, size, flow = -1) => {
      f.pos.set([x, y, z], i * 3)
      f.col.set([c[0] * light, c[1] * light, c[2] * light, size], i * 4)
      f.flow[i] = flow
    })
  return f
}

/** At rest: threads of light wound into a ball, coloured by the project they face. */
function orb(n: number): Form {
  const colors = GROUPS.map(g => ({ a: Math.atan2(-g.y, g.x), c: hex(g.color) }))
  const r0 = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  const strands = Array.from({ length: 170 }, () => {
    const z = r0() * 2 - 1, a = r0() * TAU, q = Math.sqrt(1 - z * z)
    const axis = [q * Math.cos(a), q * Math.sin(a), z]
    const h = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    let u = [axis[1] * h[2] - axis[2] * h[1], axis[2] * h[0] - axis[0] * h[2], axis[0] * h[1] - axis[1] * h[0]]
    const l = Math.hypot(...u)
    u = u.map(x => x / l)
    const v = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]]
    return { u, v, r: 0.8 + 0.2 * r0(), from: r0() * TAU, span: 2 + r0() * 4.2 }
  })
  return build(n, 4242, (r, put) => {
    const kind = r()
    if (kind < 0.1) {
      const d = Math.pow(r(), 1.7) * 0.4, z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z)
      return put(d * q * Math.cos(a), d * z, d * q * Math.sin(a), mix(LIME, IVORY, 0.25), 0.7, 1.5)
    }
    if (kind < 0.2) {
      const d = 1.2 + Math.pow(r(), 1.6) * 1.7, a = r() * TAU
      return put(d * Math.cos(a), (r() - 0.5) * 0.25 + Math.sin(a) * 0.32 * d, d * Math.sin(a), mix(IVORY, LIME, r() * 0.4), 0.09, 1.2)
    }
    const s = strands[Math.floor(r() * strands.length)]
    const p = r()
    const a = s.from + p * s.span
    const c = Math.cos(a) * s.r, d = Math.sin(a) * s.r
    const x = s.u[0] * c + s.v[0] * d, y = s.u[1] * c + s.v[1] * d, z = s.u[2] * c + s.v[2] * d
    // Blend the colours of the nearest projects.
    const at = Math.atan2(y, x)
    let total = 0
    const sum: RGB = [0, 0, 0]
    for (const g of colors) {
      const k = Math.exp((Math.cos(at - g.a) - 1) * 9)
      total += k
      for (let i = 0; i < 3; i++) sum[i] += g.c[i] * k
    }
    const own = sum.map(v => v / total) as RGB
    const j = () => (r() - 0.5) * 0.008
    put(x + j(), y + j(), z + j(), mix(own, IVORY, 0.08), 0.95, 1.4, p)
  })
}

/** While a model reads: a disc of light falling inwards. */
function disc(n: number): Form {
  return build(n, 991, (r, put) => {
    const a = r() * TAU
    if (r() < 0.2) {
      const d = 0.36 + Math.pow(r(), 3) * 0.12
      return put(d * Math.cos(a), (r() - 0.5) * 0.01, d * Math.sin(a), mix(LIME, IVORY, 0.6), 1.5, 1.4)
    }
    const band = Math.floor(r() * 26) / 26
    const d = 0.44 + Math.pow(band + r() * 0.022, 1.25) * 1.25
    put(d * Math.cos(a), (r() - 0.5) * 0.05 * d, d * Math.sin(a), mix(mix(IVORY, LIME, Math.min(1, band * 2.4)), hex('#2E7A3C'), Math.max(0, band - 0.4) * 1.5), 0.75 - band * 0.45, 1.3)
  })
}

/** Uzhavan: a leaf, with the veins that a leaf model looks at and a few rust spots. */
function leaf(n: number): Form {
  const green = hex('#3FA34D'), deep = hex('#1E6B3A'), gold = hex('#D8B35A'), rust = hex('#E2622B')
  const spots = [[0.36, 0.5, 0.1], [0.55, -0.45, 0.13], [0.7, 0.3, 0.07], [0.27, -0.6, 0.06]]
  const half = (t: number) => (t <= 0 || t >= 1 ? 0 : 0.8 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.74)), 0.92))
  const VEINS = 12
  const start = (k: number) => 0.05 + (k / VEINS) * 0.8
  const along = (k: number, s: number) => start(k) + 0.17 * Math.pow(s, 1.25) * (1 - 0.35 * (k / VEINS))
  return build(n, 1313, (r, put) => {
    /** s: across the blade, -1 to 1. t: base to tip. */
    const place = (t: number, s: number, c: RGB, light: number, size: number, flow = -1) => {
      const saw = Math.abs(s) > 0.86 ? 1 + 0.045 * (1 - ((t * 26) % 1) - 0.4) * ((Math.abs(s) - 0.86) / 0.14) : 1
      const x = half(t) * s * saw
      const y = t * 2.5 - 1.25
      const z = Math.abs(x) * 0.42 - 0.5 * Math.pow(t - 0.45, 2) * 1.6 + 0.045 * Math.sin(t * 24 + s) * Math.abs(s)
      let ink = c
      if (flow < 0) for (const [a, b, d] of spots) if (Math.hypot((t - a) * 2.5, (s - b) * half(t)) < d * (0.75 + 0.25 * r())) ink = rust
      // Lean it across the frame.
      const co = Math.cos(0.62), si = Math.sin(0.62)
      put(x * co + y * si, y * co - x * si, z, ink, ink === rust ? 0.95 : light, size, flow)
    }
    const kind = r()
    const side = r() < 0.5 ? -1 : 1
    if (kind < 0.09) {
      const t = r()
      return place(t, ((r() - 0.5) * 0.035 * (1.2 - t)) / Math.max(half(t), 0.08), mix(LIME, IVORY, 0.35), 1.15, 1.6, t)
    }
    if (kind < 0.36) {
      const k = Math.floor(r() * VEINS), s = r()
      return place(along(k, s) + (r() - 0.5) * 0.004, side * s, mix(LIME, IVORY, 0.12), 0.95 - s * 0.3, 1.4, start(k) * 0.6 + s * 0.4)
    }
    if (kind < 0.6) {
      // Fine veins bridging each pair of side veins.
      const k = Math.floor(r() * (VEINS - 1)), col = Math.floor(r() * 13)
      const s = Math.min(0.985, (col + 0.5 + Math.sin(k * 7 + col * 3) * 0.3) / 13), u = r()
      const bend = Math.sin(u * Math.PI) * 0.035 * (col % 2 ? 1 : -1)
      return place(along(k, s) * (1 - u) + along(k + 1, s) * u, side * Math.max(0, s + bend), mix(green, LIME, 0.35), 0.55, 1.15)
    }
    if (kind < 0.71) {
      const t = 0.004 + r() * 0.992
      return place(t, side * (1 - r() * 0.012), mix(gold, LIME, 0.25), 1, 1.35, t)
    }
    if (kind < 0.745) {
      const t = -r() * 0.24
      const co = Math.cos(0.62), si = Math.sin(0.62), x = (r() - 0.5) * 0.03 + t * t * 1.6, y = t * 2.5 - 1.25
      return put(x * co + y * si, y * co - x * si, -0.16 + t * 0.3, mix(LIME, gold, 0.5), 0.9, 1.5)
    }
    place(r(), side * Math.sqrt(r()), mix(deep, green, r()), 0.5, 1.2)
  })
}

/** Yamini: a city at night, and one GPS route running through it. */
function city(n: number): Form {
  const orange = hex('#FF9B6A'), ember = hex('#B4502A')
  const r0 = (() => { let s = 5150; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  const STEP = 0.3, HALF = 4, FLOOR = -0.42
  const blocks: { x: number; z: number; w: number; d: number; h: number }[] = []
  for (let i = -HALF; i <= HALF; i++)
    for (let j = -HALF; j <= HALF; j++) {
      const far = Math.hypot(i, j) / HALF
      if (far > 1.12) continue
      blocks.push({ x: i * STEP, z: j * STEP, w: 0.075 + r0() * 0.03, d: 0.075 + r0() * 0.03, h: 0.1 + Math.pow(r0(), 1.7) * 1.15 * Math.max(0.12, 1.1 - far) })
    }
  const total = blocks.reduce((a, b) => a + b.h + 0.25, 0)
  const pick = (u: number) => {
    let left = u * total
    for (const b of blocks) if ((left -= b.h + 0.25) <= 0) return b
    return blocks[0]
  }
  // Corners of the route, in street units.
  const route = [[-4.5, 2.5], [-1.5, 2.5], [-1.5, 0.5], [0.5, 0.5], [0.5, 3.5], [2.5, 3.5], [2.5, -0.5], [1.5, -0.5], [1.5, -2.5], [-2.5, -2.5], [-2.5, -4.5]].map(p => p.map(v => v * STEP))
  const legs = route.slice(1).map((p, i) => Math.abs(p[0] - route[i][0]) + Math.abs(p[1] - route[i][1]))
  const length = legs.reduce((a, b) => a + b, 0)
  return build(n, 2718, (r, put) => {
    const kind = r()
    if (kind < 0.13) {
      const u = r()
      let left = u * length, i = 0
      while (i < legs.length - 1 && left > legs[i]) left -= legs[i++]
      const f = left / legs[i], [ax, az] = route[i], [bx, bz] = route[i + 1]
      const j = () => (r() - 0.5) * 0.014
      return put(ax + (bx - ax) * f + j(), FLOOR + 0.012, az + (bz - az) * f + j(), LIME, 0.85, 1.7, u)
    }
    if (kind < 0.27) {
      // Streets run between the blocks.
      const line = (Math.floor(r() * (HALF * 2 + 2)) - HALF - 0.5) * STEP
      const reach = Math.sqrt(Math.max(0.02, Math.pow((HALF + 0.9) * STEP, 2) - line * line))
      const u = r(), v = (u * 2 - 1) * reach + 0, lane = (r() < 0.5 ? -1 : 1) * 0.022
      return r() < 0.5 ? put(line + lane, FLOOR, v, ember, 0.65, 1.1, u) : put(v, FLOOR, line + lane, ember, 0.65, 1.1, u)
    }
    const b = pick(r())
    const sx = r() < 0.5 ? -1 : 1, sz = r() < 0.5 ? -1 : 1
    if (kind < 0.5) return put(b.x + sx * b.w, FLOOR + r() * b.h, b.z + sz * b.d, orange, 0.5, 1.15)
    if (kind < 0.68) {
      const u = r() * 2 - 1
      return r() < 0.5 ? put(b.x + u * b.w, FLOOR + b.h, b.z + sz * b.d, mix(orange, IVORY, 0.35), 1.05, 1.3) : put(b.x + sx * b.w, FLOOR + b.h, b.z + u * b.d, mix(orange, IVORY, 0.35), 1.05, 1.3)
    }
    // Windows sit on a grid; some are lit.
    const cu = (Math.floor(r() * 4) + 0.5) / 4, rows = Math.max(1, Math.floor(b.h / 0.036)), cv = (Math.floor(r() * rows) + 0.5) / rows
    const lit = Math.abs(Math.sin(cu * 91 + cv * 437 + b.x * 77 + b.z * 31)) > 0.55
    const c = lit ? mix(orange, IVORY, 0.65) : ember
    const j = (r() - 0.5) * 0.008
    return r() < 0.5 ? put(b.x + (cu * 2 - 1) * b.w + j, FLOOR + cv * b.h, b.z + sz * b.d, c, lit ? 0.9 : 0.35, 1.2) : put(b.x + sx * b.w, FLOOR + cv * b.h, b.z + (cu * 2 - 1) * b.d + j, c, lit ? 0.9 : 0.35, 1.2)
  })
}

/** Ajai's own notes: arms of stars around a bright centre. */
function galaxy(n: number): Form {
  return build(n, 8080, (r, put) => {
    const bell = () => (r() + r() + r() - 1.5) / 1.5
    if (r() < 0.2) {
      const d = Math.pow(r(), 2) * 0.36, a = r() * TAU
      return put(d * Math.cos(a), bell() * 0.13 * (1 - d * 2), d * Math.sin(a), mix(IVORY, LIME, 0.25), 0.9, 1.4)
    }
    const arm = Math.floor(r() * 3), t = Math.pow(r(), 0.75)
    const d = 0.16 + t * 1.3
    const loose = r() < 0.3 ? 0.34 : 0.1
    const a = (arm / 3) * TAU + t * 4.3 + bell() * loose
    const c = hex(GROUPS[Math.min(5, Math.floor(t * 6))].color)
    put(d * Math.cos(a) + bell() * 0.05, bell() * 0.045, d * Math.sin(a) + bell() * 0.05, mix(IVORY, c, 0.3 + t * 0.6), 0.75 - t * 0.35, r() < 0.04 ? 3 : 1.25, r() < 0.5 ? t : -1)
  })
}

/** The home page's shapes, read back in this file's units, so both draw the same things. */
const UNIT = 0.0042
const fromField = (name: 'neuro' | 'driver' | 'kavya', scale: number) => (n: number): Form => {
  const raw = fieldShapes[name](n)
  const f = new Float32Array(raw)
  const u = new Uint8Array(raw)
  const lin = (v: number) => Math.pow(v / 255, 2.2)
  return build(n, 1 + scale * 100, (() => {
    let i = 0
    return (_, put) => {
      const k = i * 6, c = i++ * STRIDE + 16
      put(f[k] * scale, -f[k + 1] * scale, f[k + 2] * scale, [lin(u[c]), lin(u[c + 1]), lin(u[c + 2])], u[c + 3] / 255, Math.min(1.6, f[k + 3] / UNIT), f[k + 5])
    }
  })())
}

const MAKE = { orb, disc, leaf, city, galaxy, brain: fromField('neuro', 1.12), eye: fromField('driver', 1.12), truck: fromField('kavya', 1.08) }
const made = new Map<string, Form>()
export function form(name: FormName, n: number): Form {
  const key = `${name}${n}`
  if (!made.has(key)) made.set(key, MAKE[name](n))
  return made.get(key)!
}

/** How each shape sits and moves: tilt, turn, whether it keeps turning, and the shader's wobble, sway and spin. */
export const POSE: Record<FormName, { pitch: number; yaw: number; turn: number; rock: number; size: number; lift: number; live: [number, number, number] }> = {
  orb: { pitch: 0.1, yaw: 0, turn: 0, rock: 0.3, size: 1, lift: 0, live: [1, 0, 0] },
  disc: { pitch: 0.42, yaw: 0, turn: 0, rock: 0, size: 1, lift: 0, live: [0, 0, 1] },
  leaf: { pitch: 0.12, yaw: -0.35, turn: 0, rock: 0.5, size: 0.98, lift: 0, live: [0, 1, 0] },
  galaxy: { pitch: 0.72, yaw: 0, turn: 0.12, rock: 0, size: 0.92, lift: 0, live: [0, 0, 0] },
  brain: { pitch: 0.2, yaw: -0.45, turn: 0, rock: 0.4, size: 0.95, lift: 0, live: [0, 0, 0] },
  eye: { pitch: 0, yaw: 0, turn: 0, rock: 0.25, size: 0.9, lift: 0, live: [0, 0, 0] },
  truck: { pitch: 0.16, yaw: -0.55, turn: 0, rock: 0.3, size: 0.94, lift: 0, live: [0, 0, 0] },
  city: { pitch: 0.56, yaw: 0.5, turn: 0.09, rock: 0, size: 0.9, lift: -0.04, live: [0, 0, 0] },
}

const OWN: Record<Group, FormName> = { uzhavan: 'leaf', neuro: 'brain', driver: 'eye', yamini: 'city', kavya: 'truck', about: 'galaxy' }
/** What to show for an answer. Decided by the notes it cites, never by the model. */
export const formFor = (groups: Group[]): FormName => (!groups.length || new Set(groups).size > 2 ? 'orb' : OWN[groups[0]])

/** The same shape in the home page's format: y down, colour in bytes, brightness as alpha. */
export function toField(name: FormName, n: number): ArrayBuffer {
  const { pos, col, flow } = MAKE[name](n)
  const raw = new ArrayBuffer(n * STRIDE)
  const f = new Float32Array(raw)
  const u = new Uint8Array(raw)
  for (let i = 0; i < n; i++) {
    const [r, g, b, size] = col.subarray(i * 4, i * 4 + 4)
    const m = Math.max(r, g, b, 1e-4)
    f.set([pos[i * 3], -pos[i * 3 + 1], pos[i * 3 + 2], size * UNIT], i * 6)
    f[i * 6 + 5] = flow[i]
    u.set([Math.pow(r / m, 0.4545) * 255, Math.pow(g / m, 0.4545) * 255, Math.pow(b / m, 0.4545) * 255, Math.min(1, m / 1.5) * 255], i * STRIDE + 16)
  }
  return raw
}
export const tintOf = (g: Group) => hex(colorOfGroup(g))

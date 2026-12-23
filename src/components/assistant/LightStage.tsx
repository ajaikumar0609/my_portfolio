'use client'

import { useEffect, useRef } from 'react'
import type { Group } from '@/data/knowledge'
import { makeBloom } from '@/lib/bloom'
import { makeProgram } from '@/lib/gl'
import type { Snapshot } from './capture'
import { form, POSE, tintOf, type FormName } from './forms'
import { colorOfGroup, GROUPS } from './groups'
import { noteById } from './prompts'

// One body of light, tens of thousands of points, that takes the shape of whatever is being talked about.
// Each point knows where it was and where it is going; the GPU moves it between the two. A bloom pass adds the glow.

const VERT = `#version 300 es
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB;
layout(location=2) in vec4 aCA; layout(location=3) in vec4 aCB;
layout(location=4) in vec4 aX;     // delay, flow before, flow after, seed
uniform mat3 uRA, uRB; uniform vec4 uAt; uniform vec2 uRes, uPointer, uTime; uniform vec3 uLA, uLB, uTint, uBeat;
uniform vec2 uSolid; uniform float uFlat, uTinted, uPx, uGain; uniform vec4 uAtA;
out vec3 vC;
vec3 drift(vec3 p){
  return vec3(sin(p.y * 2.3 + uTime.x * 0.5) + sin(p.z * 3.7 - uTime.x * 0.34), sin(p.z * 2.1 + uTime.x * 0.43) + sin(p.x * 3.3 + uTime.x * 0.29), sin(p.x * 2.6 - uTime.x * 0.38) + sin(p.y * 3.1 + uTime.x * 0.47)) * 0.5;
}
vec3 live(vec3 p, vec3 k){
  if (k.x > 0.0) { vec3 d = drift(p * 1.15); p += k.x * (d * 0.13 + normalize(p + 1e-4) * d.x * d.y * 0.2); }
  if (k.y > 0.0) p += k.y * vec3(0.02 * sin(uTime.x * 0.9 + p.y), 0.0, 0.075 * sin(uTime.x * 0.8 + p.x * 1.6 + p.y * 1.1));
  if (k.z > 0.0) { float r = length(p.xz) + 0.05, a = k.z * uTime.x * 0.95 / (r * sqrt(r)); float c = cos(a), s = sin(a); p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c); }
  return p;
}
// The brain hides its far side, and a scan line lights the slice it passes through.
float body(vec3 p, float w, mat3 turn, float solid){
  if (solid < 0.5) return 1.0;
  float scan = exp(-pow((p.x - sin(uTime.x * 0.55) * 1.14) / 0.024, 2.0));
  if (w < -1.5) return scan * 2.6;
  return mix(0.03, 1.0, smoothstep(-0.12, 0.4, (turn * normalize(p * vec3(1.0, 1.4, 1.35))).z)) + scan * 1.6;
}
float pulse(float f, float seed){ return f < 0.0 ? 0.0 : pow(1.0 - fract(uTime.x * 0.16 - f), 14.0) * 2.6; }
void main(){
  float m = clamp((uTime.y - aX.x) / 0.95, 0.0, 1.0);
  float e = m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
  float air = sin(e * 3.14159);
  vec3 b = uRB * live(aB, uLB);
  vec3 swirl = drift(b * 2.2 + aX.w * 3.0) * air;
  const float D = 3.6;
  float kb = D / (D - b.z);
  vec2 at = uAt.xy + vec2(b.x, -b.y) * uAt.z * kb;
  float depth = b.z, scale = kb;
  if (e < 1.0) {
    vec2 from; 
    if (uFlat > 0.5) { from = aA.xy; }
    else { vec3 a = uRA * live(aA, uLA); float ka = D / (D - a.z); from = uAtA.xy + vec2(a.x, -a.y) * uAtA.z * ka; depth = mix(a.z, b.z, e); scale = mix(ka, kb, e); }
    at = mix(from, at, e);
  }
  at += swirl.xy * uAt.z * (0.3 + 0.25 * aX.w);
  depth += swirl.z * 0.6;
  // Light moves out of the way of the pointer.
  vec2 away = at - uPointer; float near = exp(-dot(away, away) / (uAt.z * uAt.z * 0.05));
  at += normalize(away + 0.01) * near * uAt.z * 0.09 * (0.4 + aX.w);
  gl_Position = vec4(at.x / uRes.x * 2.0 - 1.0, 1.0 - at.y / uRes.y * 2.0, 0.0, 1.0);

  float la = uFlat > 0.5 ? 1.0 : body(aA, aX.y, uRA, uSolid.x), lb = body(aB, aX.z, uRB, uSolid.y);
  vec4 c = mix(vec4(aCA.rgb * la, aCA.a), vec4(aCB.rgb * lb, aCB.a), e);
  float flow = mix(pulse(aX.y, aX.w), pulse(aX.z, aX.w), e);
  c.rgb = mix(c.rgb, uTint * (0.35 + dot(c.rgb, vec3(0.5))), uTinted * e);
  c.rgb *= 1.0 + flow + near * 1.1 + air * 0.55 + uBeat.x * exp(-pow((length(b) - uBeat.y) * 5.0, 2.0));
  c.rgb *= 0.82 + 0.18 * sin(uTime.x * (1.0 + aX.w * 2.0) + aX.w * 40.0);
  // Points far from the focal plane go soft.
  float blur = clamp(abs(depth - 0.25) - 0.35, 0.0, 1.6);
  float size = max(1.0, c.a * uPx * scale * (1.0 + 0.5 * flow));
  if (uFlat > 0.5) size = mix(1.6 * uPx, size, e);
  float wide = size * (1.0 + blur * 1.5);
  float fade = smoothstep(-2.2, 0.7, depth);
  vC = c.rgb * uGain * (size * size) / (wide * wide) * mix(0.3, 1.0, fade);
  gl_PointSize = wide * 1.6;
}`
const FRAG = `#version 300 es
precision highp float; in vec3 vC; out vec4 o;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; o = vec4(vC * smoothstep(1.0, 0.25, d), 1.0); }`

const COMET = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec3 aC; uniform vec2 uRes; out vec3 vC;
void main(){ vC = aC; gl_Position = vec4(aP.x / uRes.x * 2.0 - 1.0, 1.0 - aP.y / uRes.y * 2.0, 0.0, 1.0); gl_PointSize = aP.z; }`

const rotation = (yaw: number, pitch: number) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), d = Math.cos(pitch), q = Math.sin(pitch)
  // Column-major: turn about y, then tilt towards the viewer.
  return new Float32Array([c, q * s, -d * s, 0, d, q, s, -q * c, d * c])
}

const TRAIL = 110
const MAX_COMETS = 14
const COMET_TIME = 1.7

interface Props {
  shape: FormName
  /** The project the visitor's half-typed question matches. */
  lean: Group | null
  /** Notes the server sent to the model. A new array sends in a new wave of comets. */
  sent: string[] | null
  busy: boolean
  idle: boolean
  snapshot: Snapshot | null
  origin: { x: number; y: number }
  reduced: boolean
  onTopic: (g: Group) => void
  /** WebGL is missing or was lost. */
  onFail: () => void
}

export default function LightStage(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const titles = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const redraw = useRef<() => void>(() => {})
  useEffect(() => {
    latest.current = props
    redraw.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const box = el.parentElement!
    const gl = el.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' })
    const bloom = gl && makeBloom(gl)
    if (!gl || !bloom) return latest.current.onFail()
    const main = makeProgram(gl, VERT, FRAG, ['uRA', 'uRB', 'uAt', 'uAtA', 'uRes', 'uPointer', 'uTime', 'uLA', 'uLB', 'uTint', 'uSolid', 'uBeat', 'uFlat', 'uTinted', 'uPx', 'uGain'])
    const comet = makeProgram(gl, COMET, FRAG, ['uRes'])
    if (!main || !comet) return latest.current.onFail()

    const small = window.innerWidth < 768
    const N = latest.current.snapshot ? latest.current.snapshot.points.length / 5 : small ? 26000 : 60000
    let draw = N
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const buffers = [3, 3, 4, 4, 4].map((size, i) => {
      const b = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, N * size * 4, gl.DYNAMIC_DRAW)
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0)
      return b
    })
    const load = (i: number, data: Float32Array) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
    }
    const cometVao = gl.createVertexArray()
    gl.bindVertexArray(cometVao)
    const trail = new Float32Array(MAX_COMETS * TRAIL * 7)
    const cometBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, cometBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, trail.byteLength, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16)

    let dpr = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75)
    const size = () => {
      const w = Math.max(1, Math.round(box.clientWidth * dpr))
      const h = Math.max(1, Math.round(box.clientHeight * dpr))
      if (el.width === w && el.height === h) return
      el.width = w
      el.height = h
    }

    // Moving from one shape to the next.
    let shape: FormName = latest.current.shape
    let before: FormName = shape
    let start = 0
    let flat = false
    let landed = false
    let held = 0
    const extra = new Float32Array(N * 4)
    const go = (from: FormName | Snapshot, to: FormName, now: number) => {
      const b = form(to, N)
      flat = typeof from !== 'string'
      if (typeof from !== 'string') {
        const pos = new Float32Array(N * 3), col = new Float32Array(N * 4)
        const { x, y } = latest.current.origin
        const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
        for (let i = 0; i < N; i++) {
          const [px, py, r, g, bl] = from.points.subarray(i * 5, i * 5 + 5)
          pos.set([px, py, 0], i * 3)
          col.set([r * 0.75, g * 0.75, bl * 0.75, 1.4], i * 4)
          const seed = Math.random()
          // The page comes apart in a wave that starts at the button.
          extra.set([0.04 + (Math.hypot(px - x, py - y) / reach) * 0.75 + seed * 0.22, -1, b.flow[i], seed], i * 4)
        }
        load(0, pos)
        load(2, col)
      } else {
        const a = form(from, N)
        for (let i = 0; i < N; i++) {
          const seed = ((i * 7919) % 1000) / 1000
          extra.set([seed * 0.3 + (a.pos[i * 3 + 1] + 1.3) * 0.13, a.flow[i], b.flow[i], seed], i * 4)
        }
        load(0, a.pos)
        load(2, a.col)
        before = from
      }
      load(1, b.pos)
      load(3, b.col)
      load(4, extra)
      shape = to
      start = now
      landed = false
    }

    const at = { x: 0, y: 0, z: 0 }
    const tint = { c: [1, 1, 1] as number[], k: 0 }
    const pointer = { x: -9999, y: -9999 }
    const turn = { yaw: 0, pitch: 0, vy: 0, vp: 0, down: false, x: 0, y: 0 }
    let comets: { id: string; t: number; a: number; side: number; label: HTMLElement | null }[] = []
    let wave: string[] | null = latest.current.sent
    const flown = new WeakSet<string[]>()
    let beat = -9
    let clock = 0
    let last = 0
    let raf = 0
    let first = true
    let slow = 0
    let frames = 0

    const wanted = (w: number, h: number) => {
      const { idle } = latest.current
      const pose = POSE[shape]
      if (w < 768) return idle ? [w * 0.5, h * 0.33, Math.min(w * 0.36, h * 0.21)] : [w * 0.5, h * 0.215, Math.min(w * 0.33, h * 0.135) * pose.size]
      return idle ? [w * 0.5, h * 0.355, Math.min(w * 0.2, h * 0.255)] : [w * 0.715, h * 0.49, Math.min(w * 0.225, h * 0.355) * pose.size]
    }

    const frame = (ms: number) => {
      raf = 0
      const p = latest.current
      const now = ms / 1000
      const dt = Math.min(now - last, 0.05)
      if (!first && last) {
        frames++
        if (now - last > 0.027) slow++
        // A slow computer gets fewer points, then fewer pixels.
        if (frames === 70) {
          if (slow > 28) { if (draw === N) draw = Math.round(N * 0.5); else dpr = 1 }
          frames = slow = 0
        }
      }
      last = now
      clock += p.reduced ? 0 : dt
      size()
      const w = box.clientWidth, h = box.clientHeight
      if (first) {
        if (p.snapshot && !p.reduced) go(p.snapshot, p.shape, now)
        else { go(p.shape, p.shape, now - 9); at.z = 0 }
        ;[at.x, at.y, at.z] = wanted(w, h)
        first = false
      }
      let age = now - start
      if (age > 2.2) landed = true
      // Thinking is shown long enough to be seen; the answer's words never wait for it.
      const hold = shape === 'disc' ? 1.9 : 1.35
      if (p.reduced) { if (p.shape !== shape) go(p.shape, p.shape, now - 9) }
      else if (p.shape !== shape && age > Math.max(hold, held)) { held = 0; go(shape, p.shape, now); age = 0 }

      const ease = (k: number) => (p.reduced ? 1 : 1 - Math.exp(-dt * k))
      const goal = wanted(w, h)
      const k = ease(3.2)
      at.x += (goal[0] - at.x) * k
      at.y += (goal[1] - at.y) * k
      at.z += (goal[2] - at.z) * k
      const color = p.lean ? tintOf(p.lean) : null
      if (color) tint.c = tint.c.map((v, i) => v + (color[i] - v) * (tint.k < 0.02 ? 1 : ease(5)))
      tint.k += ((color && shape === 'orb' ? 0.82 : 0) - tint.k) * ease(4)

      if (!turn.down) {
        turn.yaw += turn.vy
        turn.pitch += turn.vp - turn.pitch * ease(0.8)
        turn.vy *= Math.exp(-dt * 2.2)
        turn.vp *= Math.exp(-dt * 4)
      }
      const face = (name: FormName) => {
        const s = POSE[name]
        const m = rotation(s.yaw + turn.yaw + s.turn * clock + Math.sin(clock * 0.33) * s.rock, s.pitch + turn.pitch)
        // The eye blinks.
        const t = clock % 4.6
        if (name === 'eye' && t < 0.34 && !p.reduced) for (let i = 3; i < 6; i++) m[i] *= 1 - 0.9 * Math.sin((t / 0.34) * Math.PI)
        return m
      }

      // Comets: the notes on their way in.
      if (p.sent !== wave) {
        wave = p.sent
        if (wave && !p.reduced && !flown.has(wave)) {
          flown.add(wave)
          const spans = [...(titles.current?.children ?? [])] as HTMLElement[]
          comets = wave.slice(0, MAX_COMETS).map((id, i) => ({ id, t: now + i * 0.085, a: w < 768 ? i * 2.39996 + 0.6 : ((i * 0.618) % 1 - 0.5) * 4, side: i % 2 ? 1 : -1, label: spans.find(s => s.dataset.title === id) ?? null }))
        }
      }
      let used = 0
      if (comets.length) {
        const far = Math.hypot(w, h) * 0.52
        const spot = (c: (typeof comets)[number], t: number): [number, number] => {
          const q = Math.max(0, Math.min(1, t))
          const r = far * Math.pow(1 - q, 1.55)
          const a = c.a + c.side * q * q * 3.4
          return [at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.62]
        }
        const placed: [number, number, number][] = []
        for (const c of comets) {
          const t = (now - c.t) / COMET_TIME
          const rgb = tintOf(noteById(c.id).group)
          if (t > 0 && t < 1.25)
            for (let i = 0; i < TRAIL; i++) {
              const q = t - i * 0.0021
              if (q <= 0 || q >= 1) continue
              const [x, y] = spot(c, q)
              const f = 1 - i / TRAIL
              const spread = (1 - f) * 7
              const light = (i ? 0.9 : 5) * f * f
              trail.set([(x + Math.sin(i * 12.9 + c.a) * spread) * dpr, (y + Math.cos(i * 7.7 + c.a) * spread) * dpr, (i ? 1.4 + 3 * f : 9) * dpr, 0, (rgb[0] + 0.15) * light, (rgb[1] + 0.15) * light, (rgb[2] + 0.15) * light], used++ * 7)
            }
          if (t >= 1 && c.t > 0) { beat = now; c.t = -c.t }
          if (c.label) {
            const [px, py] = spot(c, t)
            const half = c.label.offsetWidth / 2
            const x = Math.max(half + 12, Math.min(w - half - 12, px))
            const y = Math.max(70, Math.min(h - 40, py - 18))
            // A title shows only where it covers neither the answer nor another title.
            const clear = (w < 768 ? y < h * 0.34 : x - half > w * 0.51) && placed.every(([a, b, r]) => Math.abs(a - x) > r + half + 10 || Math.abs(b - y) > 24)
            const on = clear && c.t > 0 && t > 0.02 && t < 0.9
            if (on) placed.push([x, y, half])
            c.label.style.opacity = on ? String(Math.min(1, t * 7, (0.9 - t) * 6)) : '0'
            c.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
          }
        }
        if (comets.every(c => c.t < 0)) comets = []
      }

      bloom.begin()
      gl.useProgram(main.program)
      gl.uniformMatrix3fv(main.u.uRA, false, face(before))
      gl.uniformMatrix3fv(main.u.uRB, false, face(shape))
      const lift = POSE[shape].lift
      gl.uniform4f(main.u.uAt, at.x, at.y + lift * at.z, at.z, 0)
      gl.uniform4f(main.u.uAtA, at.x, at.y + POSE[before].lift * at.z, at.z, 0)
      gl.uniform2f(main.u.uRes, w, h)
      gl.uniform2f(main.u.uPointer, pointer.x, pointer.y)
      gl.uniform2f(main.u.uTime, clock, landed || p.reduced ? 99 : age)
      gl.uniform3fv(main.u.uLA, POSE[before].live)
      gl.uniform3fv(main.u.uLB, POSE[shape].live)
      gl.uniform3fv(main.u.uTint, tint.c)
      gl.uniform2f(main.u.uSolid, before === 'brain' ? 1 : 0, shape === 'brain' ? 1 : 0)
      gl.uniform1f(main.u.uTinted, tint.k)
      // A ring of light runs outwards each time a note is absorbed, and slowly while the model writes.
      const since = now - beat
      gl.uniform3f(main.u.uBeat, since < 1.2 ? 1.6 * (1 - since / 1.2) : p.busy ? 0.5 : 0, since < 1.2 ? since * 1.8 : (clock * 0.9) % 2, 0)
      gl.uniform1f(main.u.uFlat, flat && !landed ? 1 : 0)
      gl.uniform1f(main.u.uPx, dpr * Math.max(0.8, Math.min(1.5, at.z / 230)))
      gl.uniform1f(main.u.uGain, (small ? 0.62 : 0.5) * (N / 60000 > 0.9 ? 1 : 1.25) * (N / draw > 1 ? 1.5 : 1))
      gl.bindVertexArray(vao)
      gl.drawArrays(gl.POINTS, 0, draw)
      if (used) {
        gl.bindVertexArray(cometVao)
        gl.bindBuffer(gl.ARRAY_BUFFER, cometBuffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, trail.subarray(0, used * 7))
        gl.useProgram(comet.program)
        gl.uniform2f(comet.u.uRes, w * dpr, h * dpr)
        gl.drawArrays(gl.POINTS, 0, used)
      }
      bloom.finish()

      for (const node of (labels.current?.children ?? []) as Iterable<HTMLElement>) {
        const g = GROUPS.find(x => x.id === node.dataset.topic)!
        const half = node.offsetWidth / 2
        const wide = w < 768 ? 1.05 : 1.75
        const x = at.x + g.x * at.z * wide + (w < 768 ? 0 : Math.sign(g.x) * half)
        const y = at.y + g.y * at.z * (w < 768 ? 1.75 : 1.2)
        node.style.transform = `translate(${Math.max(half + 6, Math.min(w - half - 6, x)).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
      }
      if (!p.reduced && !document.hidden) raf = requestAnimationFrame(frame)
    }
    const queue = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame) } }
    redraw.current = () => { if (latest.current.reduced) queue() }
    queue()
    // The other shapes are made while the visitor is still reading.
    const warm = (['disc', 'leaf', 'city', 'eye', 'brain', 'truck', 'galaxy', 'orb'] as const).map((name, i) => setTimeout(() => form(name, N), 1900 + i * 160))

    const move = (e: PointerEvent) => {
      const r = box.getBoundingClientRect()
      if (e.pointerType === 'mouse') { pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top }
      if (!turn.down) return
      const dx = e.clientX - turn.x, dy = e.clientY - turn.y
      turn.x = e.clientX
      turn.y = e.clientY
      turn.vy = dx * 0.006
      turn.vp = dy * 0.004
      turn.yaw += turn.vy
      turn.pitch = Math.max(-0.9, Math.min(0.9, turn.pitch + turn.vp))
      if (latest.current.reduced) queue()
    }
    const down = (e: PointerEvent) => { turn.down = true; turn.x = e.clientX; turn.y = e.clientY; turn.vy = turn.vp = 0; el.setPointerCapture(e.pointerId) }
    const up = () => { turn.down = false }
    const lost = (e: Event) => { e.preventDefault(); latest.current.onFail() }
    const resize = new ResizeObserver(queue)
    resize.observe(box)
    window.addEventListener('pointermove', move, { passive: true })
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('webglcontextlost', lost)
    document.addEventListener('visibilitychange', queue)
    return () => {
      cancelAnimationFrame(raf)
      warm.forEach(clearTimeout)
      resize.disconnect()
      window.removeEventListener('pointermove', move)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('webglcontextlost', lost)
      document.removeEventListener('visibilitychange', queue)
      bloom.dispose()
      ;[...buffers, cometBuffer].forEach(b => gl.deleteBuffer(b))
      ;[vao, cometVao].forEach(v => gl.deleteVertexArray(v))
      ;[main, comet].forEach(p => gl.deleteProgram(p.program))
    }
  }, [])

  const { idle, sent, lean, onTopic } = props
  return (
    <div className="absolute inset-0 overflow-hidden">
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing" />
      <div ref={titles} aria-hidden="true">
        {[...new Set(sent ?? [])].map(id => (
          <span key={id} data-title={id} className="pointer-events-none absolute left-0 top-0 whitespace-nowrap text-[15px] font-medium opacity-0" style={{ color: colorOfGroup(noteById(id).group) }}>{noteById(id).title}</span>
        ))}
      </div>
      <div ref={labels}>
        {idle && GROUPS.map(g => (
          <button key={g.id} type="button" data-topic={g.id} onClick={() => onTopic(g.id)} aria-label={`Tell me about ${g.id === 'about' ? 'Ajai' : g.name}`} className={`ai-in ai-topic absolute left-0 top-0 flex min-h-[44px] items-center whitespace-nowrap px-2 text-[14px] font-medium md:text-[18px] ${lean && lean !== g.id ? 'opacity-30' : ''}`} style={{ '--c': g.color } as React.CSSProperties}>
            {g.name}
          </button>
        ))}
      </div>
    </div>
  )
}

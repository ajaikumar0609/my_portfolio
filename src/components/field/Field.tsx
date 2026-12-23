'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { toField } from '@/components/assistant/forms'
import { makeBloom } from '@/lib/bloom'
import { makeProgram } from '@/lib/gl'
import { build, extent, STRIDE, type Scene } from './shapes'

// One set of points for the whole site. Any element with data-field="<scene>" is a slot: the points form that
// scene inside it, and travel to the next slot as the page scrolls or the route changes. Raw WebGL2, no library.

const MAKE: Record<Scene, (n: number) => ArrayBuffer> = {
  ...build,
  orb: n => toField('orb', n),
  uzhavan: n => toField('leaf', n),
  galaxy: n => toField('galaxy', n),
}

const VERT = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in float aS; layout(location=2) in vec4 aC;
layout(location=3) in vec3 bP; layout(location=4) in float bS; layout(location=5) in vec4 bC;
layout(location=6) in float aW; layout(location=7) in float bW;
uniform vec4 uA, uB;      // slot: centre x, centre y, scale (css px), yaw
uniform vec4 uExtra;      // squash A, squash B, alpha A, alpha B
uniform vec4 uPtr;        // pointer x, y, strength, dpr
uniform vec2 uRes, uTilt, uWob, uSway, uSolid; uniform float uF, uT, uGain;
out vec3 vC;
float hash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
// Light travelling along a path: bright at the head, with a tail behind it.
float pulse(float at){ return at < 0.0 ? 0.0 : exp(-fract(uT * 0.13 - at) * 7.0); }
vec3 drift(vec3 p){
  return vec3(sin(p.y * 2.3 + uT * 0.5) + sin(p.z * 3.7 - uT * 0.34), sin(p.z * 2.1 + uT * 0.43) + sin(p.x * 3.3 + uT * 0.29), sin(p.x * 2.6 - uT * 0.38) + sin(p.y * 3.1 + uT * 0.47)) * 0.5;
}
// A solid shape hides its far side. The scan line lights the slice it is passing through.
const float SCAN = 0.55;
float body(vec3 p, float w, vec4 slot, float solid){
  if (solid < 0.5) return 1.0;
  float scan = exp(-pow((p.x - sin(uT * SCAN) * 1.02) / 0.022, 2.0));
  if (w < -1.5) return scan * 2.6;
  float facing = -normalize(p * vec3(1.0, 1.4, 1.35)).x * -sin(slot.w) + normalize(p * vec3(1.0, 1.4, 1.35)).z * cos(slot.w);
  return mix(0.03, 1.0, smoothstep(-0.12, 0.4, facing)) + scan * 1.6;
}
vec3 place(vec3 p, vec4 slot, float squash, float tilt, float wob, float sway, out float k){
  p.y *= squash;
  if (wob > 0.0) { vec3 d = drift(p * 1.15); p += wob * (d * 0.13 + normalize(p + 1e-4) * d.x * d.y * 0.2); }
  p.z += sway * 0.075 * sin(uT * 0.8 + p.x * 1.6 - p.y * 1.1);
  float c = cos(slot.w), s = sin(slot.w);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  float ct = cos(tilt), st = sin(tilt);
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
  k = 1.7 / (1.9 - p.z * 0.55);
  return vec3(slot.xy + p.xy * slot.z * k, p.z);
}
void main(){
  float id = float(gl_VertexID), r = hash(id), r2 = hash(id + 7.3);
  float f = clamp(uF * 1.7 - r * 0.7, 0.0, 1.0);
  f = f * f * (3.0 - 2.0 * f);
  float ka, kb;
  vec3 a = place(aP, uA, uExtra.x, uTilt.x, uWob.x, uSway.x, ka), b = place(bP, uB, uExtra.y, uTilt.y, uWob.y, uSway.y, kb);
  vec2 p = mix(a.xy, b.xy, f);
  // In flight the points swirl along a slow current instead of moving in straight lines.
  float m = sin(f * 3.14159);
  float reach = 0.12 * min(uRes.x, uRes.y);
  vec2 q = p / 190.0;
  p += m * reach * vec2(sin(q.y * 1.7 + uT * 0.6 + r * 2.0) + cos(q.y * 3.1 - uT * 0.4), cos(q.x * 1.9 - uT * 0.5 + r2 * 2.0) + sin(q.x * 2.7 + uT * 0.3)) * (0.35 + 0.65 * r2);
  // At rest a slow wave passes through; neighbours move together, so the shape stays solid.
  p += (1.0 - m) * 1.6 * vec2(sin(uT * 0.9 + p.y / 60.0), cos(uT * 0.7 + p.x / 75.0));
  vec2 d = p - uPtr.xy;
  float l = length(d) + 0.001;
  // The pointer raises a ripple around itself and leaves the centre in place.
  p += d / 80.0 * exp(-l * l / 8500.0) * uPtr.z * (14.0 + 46.0 * r * r);
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  float size = mix(aS * uA.z * ka, bS * uB.z * kb, f);
  float glow = mix(pulse(aW), pulse(bW), f) * (1.0 - m);
  float px = clamp(size, 1.0, 3.4) * uPtr.w;
  // Points away from the middle depth go soft, and those far behind fade.
  float z = mix(a.z, b.z, f);
  float blur = clamp(abs(z - 0.2) - 0.4, 0.0, 1.4);
  float wide = px * (1.0 + 1.5 * blur) * (1.0 + 0.5 * glow);
  gl_PointSize = wide * 1.6;
  float la = body(aP, aW, uA, uSolid.x), lb = body(bP, bW, uB, uSolid.y);
  vec4 c = mix(vec4(aC.rgb, aC.a * uExtra.z * la), vec4(bC.rgb, bC.a * uExtra.w * lb), f);
  float near = exp(-l * l / 12000.0) * uPtr.z;
  vC = pow(c.rgb, vec3(2.2)) * c.a * 1.5 * uGain * (px * px) / (wide * wide) * mix(0.35, 1.0, smoothstep(-1.4, 0.6, z)) * (1.0 + 2.6 * glow + 0.5 * m + near * 1.2) * (0.84 + 0.16 * sin(uT * (1.0 + r * 2.0) + r * 40.0));
}`

const FRAG = `#version 300 es
precision mediump float;
in vec3 vC; out vec4 o;
void main(){ o = vec4(vC * smoothstep(1.0, 0.25, length(gl_PointCoord - 0.5) * 2.0), 1.0); }`

interface Slot {
  scene: Scene
  x: number
  y: number
  s: number
}

/** Turned so the tall peak stands clear of the text and the low one comes to the front. */
const LAND_YAW = -0.5

const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

export default function Field() {
  const ref = useRef<HTMLCanvasElement>(null)
  const rescan = useRef<() => void>(() => {})
  const pathname = usePathname()

  useEffect(() => rescan.current(), [pathname])

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' })
    if (!canvas || !gl) return

    const made = makeProgram(gl, VERT, FRAG, ['uA', 'uB', 'uExtra', 'uTilt', 'uWob', 'uSway', 'uSolid', 'uGain', 'uPtr', 'uRes', 'uF', 'uT'])
    const bloom = makeBloom(gl)
    if (!made || !bloom) return
    const { program, u: U } = made
    const vao = gl.createVertexArray()

    const root = document.documentElement
    const reducedQ = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = reducedQ.matches
    const N = window.innerWidth < 768 ? 26000 : 70000
    let count = N
    let frames = 0
    let slow = 0
    let sharp = Math.min(window.devicePixelRatio || 1, 1.75)
    const buffers: Partial<Record<Scene, WebGLBuffer>> = {}
    const upload = (scene: Scene, data: ArrayBuffer) => {
      const b = gl.createBuffer()!
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      buffers[scene] = b
      wake()
    }

    let anchors: { scene: Scene; el: HTMLElement }[] = []
    let jump: { from: Slot; at: number } | null = null
    let current: Slot | null = null
    let w = 0
    let h = 0
    let dpr = 1
    let raf = 0
    let alive = true
    let last = performance.now()
    let time = 0
    let shown = 0
    const ptr = { x: -999, y: -999, power: 0, nx: 0, ny: 0, yaw: 0 }

    const slotOf = (a: { scene: Scene; el: HTMLElement }): Slot => {
      if (a.scene === 'dust') return { scene: 'dust', x: w / 2, y: h / 2, s: Math.max(w, h) / 2 }
      const r = a.el.getBoundingClientRect()
      const [ex, ey] = extent[a.scene]
      // 1.7 / 1.9 is the perspective factor at depth zero.
      return { scene: a.scene, x: r.left + r.width / 2, y: r.top + r.height / 2, s: Math.min(r.width / (2 * ex), r.height / (2 * ey)) / (1.7 / 1.9) }
    }

    /** Which two scenes the viewer is between, and how far along. */
    const resolve = (): { a: Slot; b: Slot; f: number } => {
      const empty: Slot = { scene: 'dust', x: w / 2, y: h / 2, s: Math.max(w, h) / 2 }
      const mid = h / 2
      type Near = { d: number; a: { scene: Scene; el: HTMLElement } }
      let above: Near | undefined
      let below: Near | undefined
      for (const a of anchors) {
        const r = a.el.getBoundingClientRect()
        if (!r.width) continue
        // Stacked phone layouts hold each shape longer, so points are not in flight across the text.
        const pad = a.scene === 'dust' ? 0 : r.height * (w < 768 ? -0.12 : 0.36)
        const top = r.top + pad - mid
        const bottom = r.bottom - pad - mid
        if (top <= 0 && bottom >= 0) {
          const s = slotOf(a)
          return { a: s, b: s, f: 0 }
        }
        if (bottom < 0) above = { d: -bottom, a }
        else if (!below) below = { d: top, a }
      }
      if (!above && !below) return { a: empty, b: empty, f: 0 }
      if (!above || !below) {
        const s = slotOf((above ?? below)!.a)
        return { a: s, b: s, f: 0 }
      }
      return { a: slotOf(above.a), b: slotOf(below.a), f: clamp01(above.d / (above.d + below.d)) }
    }

    const yaw = (s: Slot) => {
      const lean = ptr.yaw
      if (reduced) return s.scene === 'neuro' ? -0.45 : s.scene === 'kavya' ? -0.5 : s.scene === 'yamini' ? LAND_YAW : 0
      switch (s.scene) {
        case 'orb': return Math.sin(time * 0.33) * 0.3 + lean * 0.3
        case 'galaxy': return time * 0.1
        case 'uzhavan': return -0.3 + Math.sin(time * 0.35) * 0.45 + lean * 0.3
        case 'neuro': return -0.45 + Math.sin(time * 0.3) * 0.4 + lean * 0.4
        case 'driver': return lean * 0.7
        case 'yamini': return LAND_YAW + Math.sin(time * 0.16) * 0.12 + lean * 0.15
        case 'kavya': return -0.55 + Math.sin(time * 0.3) * 0.3 + lean * 0.4
        default: return time * 0.01
      }
    }
    const tilt = (s: Slot) => (s.scene === 'yamini' ? -0.62 : s.scene === 'neuro' ? -0.2 : s.scene === 'galaxy' ? -0.95 : 0)
    const squash = (s: Slot) => {
      if (s.scene !== 'driver' || reduced) return 1
      const t = time % 4.6
      return t < 0.34 ? 1 - 0.9 * Math.sin((t / 0.34) * Math.PI) : 1
    }
    const wob = (s: Slot) => (s.scene === 'orb' ? 1 : s.scene === 'wave' ? 0.6 : 0)
    const sway = (s: Slot) => (s.scene === 'uzhavan' ? 1 : 0)

    const attach = (scene: Scene, base: number, path: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, (buffers[scene] ?? buffers.dust)!)
      gl.enableVertexAttribArray(base)
      gl.vertexAttribPointer(base, 3, gl.FLOAT, false, STRIDE, 0)
      gl.enableVertexAttribArray(base + 1)
      gl.vertexAttribPointer(base + 1, 1, gl.FLOAT, false, STRIDE, 12)
      gl.enableVertexAttribArray(base + 2)
      gl.vertexAttribPointer(base + 2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 16)
      gl.enableVertexAttribArray(path)
      gl.vertexAttribPointer(path, 1, gl.FLOAT, false, STRIDE, 20)
    }

    const draw = (now: number) => {
      raf = 0
      if (!alive || document.hidden || !w || !buffers.dust || (root.classList.contains('ai-open') && shown > 0)) return
      // A slow computer gets fewer points, then fewer pixels.
      frames++
      if (now - last > 27) slow++
      if (frames === 90) {
        if (slow > 40 && !reduced) { if (count === N) count = Math.round(N / 2); else if (sharp > 1) { sharp = 1; resize() } }
        frames = slow = 0
      }
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (!reduced) {
        time += dt
      }
      ptr.power *= Math.pow(0.08, dt)
      ptr.yaw += (ptr.nx - ptr.yaw) * Math.min(1, dt * 4)
      shown = Math.min(1, shown + dt / 0.9)

      let { a, b, f } = resolve()
      if (jump) {
        const e = reduced ? 1 : clamp01((now - jump.at) / 1500)
        if (e >= 1) jump = null
        else {
          b = f < 0.5 ? a : b
          a = jump.from
          f = smooth(e)
        }
      }
      if (reduced) f = f < 0.5 ? 0 : 1
      if (!jump) current = f < 0.5 ? a : b

      const fade = reduced ? 1 : shown
      bloom.begin()
      gl.useProgram(program)
      gl.bindVertexArray(vao)
      attach(a.scene, 0, 6)
      attach(b.scene, 3, 7)
      gl.uniform4f(U.uA, a.x, a.y, a.s, yaw(a))
      gl.uniform4f(U.uB, b.x, b.y, b.s, yaw(b))
      gl.uniform4f(U.uExtra, squash(a), squash(b), 1, 1)
      gl.uniform2f(U.uWob, wob(a), wob(b))
      gl.uniform2f(U.uSway, sway(a), sway(b))
      gl.uniform2f(U.uSolid, a.scene === 'neuro' ? 1 : 0, b.scene === 'neuro' ? 1 : 0)
      gl.uniform1f(U.uGain, (w < 768 ? 0.5 : 0.42) * (N / count))
      gl.uniform2f(U.uTilt, tilt(a), tilt(b))
      gl.uniform4f(U.uPtr, ptr.x, ptr.y, reduced ? 0 : ptr.power, dpr)
      gl.uniform2f(U.uRes, w, h)
      gl.uniform1f(U.uF, f)
      gl.uniform1f(U.uT, reduced ? 0 : time)
      gl.drawArrays(gl.POINTS, 0, count)
      bloom.finish(fade)
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(draw)
    }

    const resize = () => {
      dpr = sharp
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      wake()
    }
    const go = () => {
      if (current) jump = { from: { ...current }, at: performance.now() }
      wake()
    }
    rescan.current = () => {
      anchors = [...document.querySelectorAll<HTMLElement>('[data-field]')].map(el => ({ el, scene: el.dataset.field as Scene }))
      go()
    }
    // The assistant asks for the light on screen when it takes the page apart.
    const onSnap = (e: Event) => {
      draw(performance.now())
      ;(e as CustomEvent<CanvasRenderingContext2D>).detail.drawImage(canvas, 0, 0, w, h)
    }
    const onMove = (e: PointerEvent) => {
      const speed = Math.hypot(e.movementX, e.movementY)
      ptr.x = e.clientX
      ptr.y = e.clientY
      ptr.nx = (e.clientX / w) * 2 - 1
      ptr.power = Math.min(1, ptr.power + speed * 0.02)
    }
    const onReduced = () => {
      reduced = reducedQ.matches
      wake()
    }
    const onLost = (e: Event) => {
      e.preventDefault()
      alive = false
    }

    upload('dust', MAKE.dust(N))
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    rescan.current()
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('field:snap', onSnap)
    window.addEventListener('ai-open', wake)
    document.addEventListener('visibilitychange', wake)
    reducedQ.addEventListener('change', onReduced)
    canvas.addEventListener('webglcontextlost', onLost)

    // Shapes are built one per frame gap, nearest first, so nothing blocks the page.
    const first = anchors.find(a => a.scene in MAKE)?.scene
    const queue = (Object.keys(MAKE) as Scene[]).filter(s => s !== 'dust').sort((x, y) => Number(y === first) - Number(x === first))
    let timer = 0
    const nextShape = () => {
      const scene = queue.shift()
      if (!scene || !alive) return
      upload(scene, MAKE[scene](N))
      if (scene === first) shown = 0
      timer = window.setTimeout(nextShape, 30)
    }
    nextShape()

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      ro.disconnect()
      rescan.current = () => {}
      window.removeEventListener('scroll', wake)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('field:snap', onSnap)
      window.removeEventListener('ai-open', wake)
      document.removeEventListener('visibilitychange', wake)
      reducedQ.removeEventListener('change', onReduced)
      canvas.removeEventListener('webglcontextlost', onLost)
      Object.values(buffers).forEach(b => gl.deleteBuffer(b))
      gl.deleteProgram(program)
      gl.deleteVertexArray(vao)
      bloom.dispose()
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="field pointer-events-none fixed inset-0 z-0 h-full w-full" />
}

'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { makeProgram } from '@/lib/gl'
import { brain, brainPlace } from './brain'
import { build, extent, photoPoints, portrait, STRIDE, type Scene } from './shapes'

// One set of points for the whole site. Any element with data-field="<scene>" is a slot: the points form that
// scene inside it, and travel to the next slot as the page scrolls or the route changes. Raw WebGL2, no library.

export const ASK_EVENT = 'ajai:asked'
// Kept here as well as sent, so an answer opened from a shared link is not missed if this component starts later.
let askedNow = false
export const setAsked = (asked: boolean) => {
  askedNow = asked
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: asked }))
}

const VERT = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in float aS; layout(location=2) in vec4 aC;
layout(location=3) in vec3 bP; layout(location=4) in float bS; layout(location=5) in vec4 bC;
layout(location=6) in float aW; layout(location=7) in float bW;
uniform vec4 uA, uB;      // slot: centre x, centre y, scale (css px), yaw
uniform vec4 uExtra;      // squash A, squash B, alpha A, alpha B
uniform vec4 uPtr;        // pointer x, y, strength, dpr
uniform vec2 uRes, uTilt; uniform float uF, uT;
out vec4 vC;
float hash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
// Light travelling along a path: bright at the head, with a tail behind it.
float pulse(float at){ return at < 0.0 ? 0.0 : exp(-fract(uT * 0.13 - at) * 7.0); }
vec3 place(vec3 p, vec4 slot, float squash, float tilt, out float k){
  p.y *= squash;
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
  vec3 a = place(aP, uA, uExtra.x, uTilt.x, ka), b = place(bP, uB, uExtra.y, uTilt.y, kb);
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
  float px = max(size, 1.05) * uPtr.w * (1.0 + 1.5 * glow);
  gl_PointSize = px * (1.0 - 0.25 * m);
  vC = mix(vec4(aC.rgb, aC.a * uExtra.z), vec4(bC.rgb, bC.a * uExtra.w), f);
  vC = mix(vC, vec4(1.0, 0.97, 0.9, 1.0), glow);
}`

const FRAG = `#version 300 es
precision mediump float;
in vec4 vC; out vec4 o;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = vC.a * (1.0 - smoothstep(0.36, 0.52, d));
  if (a < 0.01) discard;
  o = vec4(vC.rgb * a, a);
}`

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

/** The photo, scaled so that it uses nearly all of the available points. */
async function readPhoto(points: number): Promise<ImageData> {
  const img = new Image()
  img.src = '/portrait/field.webp'
  await img.decode()
  const c = document.createElement('canvas')
  const x = c.getContext('2d', { willReadFrequently: true })!
  const at = (scale: number) => {
    c.width = Math.round(img.naturalWidth * scale)
    c.height = Math.round(img.naturalHeight * scale)
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, 0, 0, c.width, c.height)
    return x.getImageData(0, 0, c.width, c.height)
  }
  const full = at(1)
  const scale = Math.sqrt((points * 0.96) / photoPoints(full))
  return scale < 1 ? at(scale) : full
}

export default function Field() {
  const ref = useRef<HTMLCanvasElement>(null)
  const rescan = useRef<() => void>(() => {})
  const pathname = usePathname()

  useEffect(() => rescan.current(), [pathname])

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' })
    if (!canvas || !gl) return

    const made = makeProgram(gl, VERT, FRAG, ['uA', 'uB', 'uExtra', 'uTilt', 'uPtr', 'uRes', 'uF', 'uT'])
    if (!made) return
    const { program, u: U } = made
    gl.useProgram(program)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    const root = document.documentElement
    const reducedQ = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = reducedQ.matches
    const N = window.innerWidth < 768 ? 30000 : 80000
    const buffers: Partial<Record<Scene, WebGLBuffer>> = {}
    const upload = (scene: Scene, data: ArrayBuffer) => {
      const b = gl.createBuffer()!
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      buffers[scene] = b
      wake()
    }

    let anchors: { scene: Scene; el: HTMLElement }[] = []
    let asked = false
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
      if (a.scene === 'portrait' && asked) {
        const top = a.el.closest('section')!.getBoundingClientRect().top
        const p = brainPlace(w, window.innerHeight)
        return { scene: 'map', x: p.x, y: top + p.y, s: p.s }
      }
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
        // While an answer shows, the hero's slot is the whole hero: on phones the portrait itself is hidden.
        const r = (a.scene === 'portrait' && asked ? a.el.closest('section')! : a.el).getBoundingClientRect()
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
      if (s.scene === 'map') return brain.yaw
      if (reduced) return s.scene === 'neuro' ? 0.45 : s.scene === 'kavya' ? -0.5 : s.scene === 'yamini' ? LAND_YAW : 0
      switch (s.scene) {
        case 'portrait': return lean * 0.28
        case 'uzhavan': return Math.sin(time * 0.35) * 0.45 + lean * 0.3
        case 'neuro': return 0.42 + Math.sin(time * 0.4) * 0.4 + lean * 0.3
        case 'driver': return lean * 0.7
        case 'yamini': return LAND_YAW + Math.sin(time * 0.16) * 0.12 + lean * 0.15
        case 'kavya': return -0.55 + Math.sin(time * 0.3) * 0.3 + lean * 0.4
        default: return time * 0.01
      }
    }
    const tilt = (s: Slot) => (s.scene === 'map' ? brain.pitch : s.scene === 'yamini' ? -0.62 : 0)
    const squash = (s: Slot) => {
      if (s.scene !== 'driver' || reduced) return 1
      const t = time % 4.6
      return t < 0.34 ? 1 - 0.9 * Math.sin((t / 0.34) * Math.PI) : 1
    }
    // With reduced motion the photo itself stays; the points only draw still shapes.
    const alpha = (s: Slot) => (s.scene === 'portrait' && reduced ? 0 : 1)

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
      if (!alive || document.hidden || !w || !buffers.dust) return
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
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      attach(a.scene, 0, 6)
      attach(b.scene, 3, 7)
      gl.uniform4f(U.uA, a.x, a.y, a.s, yaw(a))
      gl.uniform4f(U.uB, b.x, b.y, b.s, yaw(b))
      gl.uniform4f(U.uExtra, squash(a), squash(b), alpha(a) * fade, alpha(b) * fade)
      gl.uniform2f(U.uTilt, tilt(a), tilt(b))
      gl.uniform4f(U.uPtr, ptr.x, ptr.y, reduced ? 0 : ptr.power, dpr)
      gl.uniform2f(U.uRes, w, h)
      gl.uniform1f(U.uF, f)
      gl.uniform1f(U.uT, reduced ? 0 : time)
      gl.drawArrays(gl.POINTS, 0, N)
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(draw)
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75)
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
      asked = askedNow
      go()
    }
    const onAsk = (e: Event) => {
      const next = (e as CustomEvent<boolean>).detail
      if (next === asked) return
      asked = next
      go()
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
      root.classList.toggle('field-on', !reduced && !!buffers.portrait)
      wake()
    }
    const onLost = (e: Event) => {
      e.preventDefault()
      alive = false
      root.classList.remove('field-on')
    }

    upload('dust', build.dust(N))
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    rescan.current()
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener(ASK_EVENT, onAsk)
    document.addEventListener('visibilitychange', wake)
    reducedQ.addEventListener('change', onReduced)
    canvas.addEventListener('webglcontextlost', onLost)

    // Shapes are built one per frame gap, nearest first, so nothing blocks the page.
    const first = anchors.find(a => a.scene in build)?.scene
    const queue = (Object.keys(build) as Exclude<Scene, 'portrait'>[]).filter(s => s !== 'dust').sort((x, y) => Number(y === first) - Number(x === first))
    let timer = 0
    const nextShape = () => {
      const scene = queue.shift()
      if (!scene || !alive) return
      upload(scene, build[scene](N))
      timer = window.setTimeout(nextShape, 30)
    }
    readPhoto(N)
      .then(img => {
        if (!alive) return
        upload('portrait', portrait(N, img))
        shown = 0
        if (!reduced) root.classList.add('field-on')
      })
      .catch(() => {})
      .finally(nextShape)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      ro.disconnect()
      rescan.current = () => {}
      root.classList.remove('field-on')
      window.removeEventListener('scroll', wake)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener(ASK_EVENT, onAsk)
      document.removeEventListener('visibilitychange', wake)
      reducedQ.removeEventListener('change', onReduced)
      canvas.removeEventListener('webglcontextlost', onLost)
      Object.values(buffers).forEach(b => gl.deleteBuffer(b))
      gl.deleteProgram(program)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="field pointer-events-none fixed inset-0 z-0 h-full w-full" />
}

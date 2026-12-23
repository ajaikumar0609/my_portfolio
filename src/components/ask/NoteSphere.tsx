'use client'

import { useEffect, useRef } from 'react'
import { brain, brainPlace, LINE_GAP, SPIRAL, spiral } from '@/components/field/brain'
import { passages } from '@/data/knowledge'
import { makeProgram } from '@/lib/gl'
import { tokenize, type Trace } from '@/lib/retrieval'

// Every sentence the search can read, written along one spiral around a sphere. A question sends a band of light
// down it (the search does read all of them), then the sentences it retrieved peel off and orbit, in lime.
// Each letter is one instanced quad with two poses, on the sphere and on an orbit, and the GPU moves between them.

const VERT = `#version 300 es
layout(location=0) in vec2 aQuad;
layout(location=1) in vec4 aPose;    // theta, turn, passage, place along its passage (0-1)
layout(location=2) in vec4 aUv;
layout(location=3) in vec3 aOrbit;   // orbit number (-1: stays), distance from the sentence centre, matched word
layout(location=4) in float aWide;
uniform vec4 uAt; uniform vec2 uRes; uniform vec2 uTurn; uniform float uFont, uT, uAge, uShow;
uniform vec3 uFit;                   // letter size on each orbit
out vec2 vUv; out vec4 vC;
const vec3 LIME = vec3(0.72, 1.0, 0.24), IVORY = vec3(0.957, 0.945, 0.918);
void main(){
  float cth = cos(aPose.x), sth = sin(aPose.x), c = cos(aPose.y), s = sin(aPose.y);
  vec3 p = vec3(sth * c, -cth, sth * s);
  vec3 right = vec3(s, 0.0, -c), up = -vec3(cth * c, sth, cth * s);
  vec2 q = aQuad * vec2(aWide, 1.0);
  vec3 w = p + (right * q.x + up * q.y) * uFont;
  float cy = cos(uTurn.x), sy = sin(uTurn.x);
  w = vec3(w.x * cy - w.z * sy, w.y, w.x * sy + w.z * cy);

  float peel = 0.0;
  if (aOrbit.x > -0.5) {
    int o = int(aOrbit.x + 0.5);
    float size = uFit[o], R = 1.2 + 0.2 * aOrbit.x;
    float a = 1.5708 - aOrbit.y * size / R - uT * (0.16 - 0.04 * aOrbit.x) + aOrbit.x * 1.9 + 0.5;
    vec3 rp = vec3(cos(a) * R, 0.0, sin(a) * R);
    rp += (vec3(sin(a), 0.0, -cos(a)) * q.x + vec3(0.0, -1.0, 0.0) * q.y) * size;
    // Each orbit leans its own way.
    float tilt = o == 0 ? 0.24 : o == 1 ? -0.38 : 0.6;
    rp = vec3(rp.x * cos(tilt) - rp.y * sin(tilt), rp.x * sin(tilt) + rp.y * cos(tilt), rp.z);
    float t = clamp((uAge - 1.5 - 0.25 * aOrbit.x - aPose.w * 0.9) / 0.9, 0.0, 1.0);
    peel = t * t * (3.0 - 2.0 * t);
    w = mix(w, rp, peel) * (1.0 + 0.22 * sin(peel * 3.14159));
  }
  float cp = cos(uTurn.y), sp = sin(uTurn.y);
  w = vec3(w.x, w.y * cp - w.z * sp, w.y * sp + w.z * cp);
  float k = 1.7 / (1.9 - w.z * 0.55);
  vec2 px = uAt.xy + w.xy * uAt.z * k;
  gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0);

  float front = smoothstep(-0.35, 0.75, w.z);
  float alpha = 0.07 + 0.85 * front * front;
  vec3 col = IVORY;
  // The reading light passes once from pole to pole.
  float band = uAge < 0.0 ? 0.0 : exp(-pow((p.y - (-1.25 + 2.5 * clamp((uAge - 0.5) / 1.1, 0.0, 1.0))) / 0.13, 2.0));
  col = mix(col, LIME, band); alpha += band * 0.7 * (0.25 + 0.75 * front);
  // With an answer in orbit the rest of the sphere steps back.
  if (aOrbit.x < -0.5) alpha *= 1.0 - 0.3 * clamp((uAge - 1.6) / 0.8, 0.0, 1.0);
  else {
    float lead = aOrbit.x < 0.5 ? 1.0 : 0.62;
    float lit = clamp((uAge - 1.2) / 0.5, 0.0, 1.0);
    col = mix(col, mix(LIME, vec3(0.95, 1.0, 0.82), aOrbit.z * 0.85), lit);
    alpha = mix(alpha, (0.16 + 0.84 * smoothstep(-0.25, 0.45, w.z)) * lead, lit);
  }
  vC = vec4(col, min(1.0, alpha) * uShow);
  vUv = mix(aUv.xy, aUv.zw, vec2(aQuad.x + 0.5, 0.5 - aQuad.y));
}`

const FRAG = `#version 300 es
precision mediump float;
in vec2 vUv; in vec4 vC; uniform sampler2D uAtlas; out vec4 o;
void main(){ float a = texture(uAtlas, vUv).a * vC.a; o = vec4(vC.rgb * a, a); }`

const CELL = 64
const COLS = 16
const GLYPH = 44

/** Lay the notes out once: one entry per letter. */
function typeset(ctx: CanvasRenderingContext2D) {
  const letters: { ch: string; passage: number; x: number; width: number; word: string }[] = []
  const lengths: number[] = []
  let x = 0
  passages.forEach((p, passage) => {
    const start = x
    for (const word of `${p.title}. ${p.text}`.split(' ')) {
      for (const ch of word) {
        const width = ctx.measureText(ch).width / GLYPH
        letters.push({ ch, passage, x: x + width / 2, width, word })
        x += width
      }
      x += 0.32
    }
    lengths.push(x - start)
    x += 1.4
  })
  return { letters, lengths, total: x }
}

export default function NoteSphere({ trace, reduced }: { trace: Trace | null; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const inHero = trace !== null

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl2', { alpha: true, antialias: true })
    if (!canvas || !gl) return
    const made = makeProgram(gl, VERT, FRAG, ['uAt', 'uRes', 'uTurn', 'uFont', 'uT', 'uAge', 'uShow', 'uFit', 'uAtlas'])
    if (!made) return
    const { program, u } = made
    let raf = 0
    let alive = true
    let visible = true
    let w = 0
    let h = 0
    let last = performance.now()
    let time = 0
    let age = reduced ? 10 : 0
    let count = 0
    let font = 0
    const fit = [0, 0, 0]
    const vao = gl.createVertexArray()
    const buffers: WebGLBuffer[] = []

    const setup = () => {
      const family = getComputedStyle(document.body).fontFamily
      const atlas = document.createElement('canvas')
      const ctx = atlas.getContext('2d')!
      ctx.font = `600 ${GLYPH}px ${family}`
      const { letters, lengths, total } = typeset(ctx)
      const chars = [...new Set(letters.map(l => l.ch))]
      const rows = Math.ceil(chars.length / COLS)
      atlas.width = CELL * COLS
      atlas.height = CELL * rows
      ctx.font = `600 ${GLYPH}px ${family}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = '#fff'
      chars.forEach((ch, i) => ctx.fillText(ch, ((i % COLS) + 0.5) * CELL, Math.floor(i / COLS) * CELL + CELL * 0.72))
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)

      // Letters are sized so the whole text exactly fills the spiral.
      const em = SPIRAL / total
      const cell = CELL / GLYPH
      font = Math.min(em, LINE_GAP * 0.8) * cell
      const orbit = new Map(trace?.hits.map((hit, i) => [passages.indexOf(hit.passage), i]) ?? [])
      const matched = trace?.hits.map(hit => new Set(hit.matched)) ?? []
      const starts = new Map<number, number>()
      letters.forEach(l => starts.has(l.passage) || starts.set(l.passage, l.x - l.width / 2))
      orbit.forEach((o, p) => {
        fit[o] = Math.min(em * (o ? 1.35 : 1.75), (2 * Math.PI * (1.2 + 0.2 * o) * 0.94) / lengths[p]) * cell
      })
      const data = new Float32Array(letters.length * 12)
      letters.forEach((l, i) => {
        const { theta, turn } = spiral(l.x / total)
        const at = l.x - starts.get(l.passage)!
        const o = orbit.get(l.passage) ?? -1
        const c = chars.indexOf(l.ch)
        const cx = (c % COLS) / COLS
        const cy = Math.floor(c / COLS) / rows
        const bright = o >= 0 && tokenize(l.word).some(t => matched[o].has(t)) ? 1 : 0
        data.set([theta, turn, l.passage, at / lengths[l.passage], cx, cy, cx + 1 / COLS, cy + 1 / rows, o, (at - lengths[l.passage] / 2) / cell, bright, 1], i * 12)
      })
      count = letters.length

      gl.bindVertexArray(vao)
      const quad = gl.createBuffer()!
      gl.bindBuffer(gl.ARRAY_BUFFER, quad)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      const inst = gl.createBuffer()!
      gl.bindBuffer(gl.ARRAY_BUFFER, inst)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      buffers.push(quad, inst)
      ;[4, 4, 3, 1].reduce((offset, size, i) => {
        gl.enableVertexAttribArray(i + 1)
        gl.vertexAttribPointer(i + 1, size, gl.FLOAT, false, 48, offset)
        gl.vertexAttribDivisor(i + 1, 1)
        return offset + size * 4
      }, 0)
      wake()
    }

    const draw = (now: number) => {
      raf = 0
      if (!alive || !visible || document.hidden || !w || !count) return
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (!reduced) {
        time += dt
        age += dt
        // The sphere spins up while it is being read, then settles.
        const reading = inHero ? Math.exp(-Math.pow((age - 1) / 0.6, 2)) : 0
        brain.yaw -= dt * (0.09 + 2.2 * reading)
      }
      const at = inHero ? brainPlace(w, window.innerHeight) : { x: w / 2, y: h / 2, s: Math.min(w, h) / 2.1 / (1.7 / 1.9) }
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(program)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform4f(u.uAt, at.x, at.y, at.s, 0)
      gl.uniform2f(u.uRes, w, h)
      gl.uniform2f(u.uTurn, brain.yaw, brain.pitch)
      gl.uniform1f(u.uFont, font)
      gl.uniform3f(u.uFit, fit[0], fit[1], fit[2])
      gl.uniform1f(u.uT, time)
      gl.uniform1f(u.uAge, inHero ? age : -1)
      // In the hero the particles need a moment to reach the sphere before it becomes writing.
      gl.uniform1f(u.uShow, reduced ? 1 : Math.min(1, Math.max(0, (age - (inHero ? 0.35 : 0)) / 0.7)))
      gl.bindVertexArray(vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(draw)
    }
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      wake()
    })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      last = performance.now()
      wake()
    })
    io.observe(canvas)
    document.addEventListener('visibilitychange', wake)
    document.fonts.ready.then(() => alive && setup())
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', wake)
      buffers.forEach(b => gl.deleteBuffer(b))
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
    }
  }, [trace, reduced, inHero])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
}

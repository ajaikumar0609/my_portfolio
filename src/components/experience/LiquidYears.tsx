'use client'

import { useEffect, useRef } from 'react'
import { makeProgram } from '@/lib/gl'

// Years in liquid chrome. Each label is a signed distance field, so "2023" can melt into "2024" by blending the two
// fields. Height, normals and reflections are all worked out per pixel from the blended field.

const W = 768
const H = 288

const VERT = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main(){ gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uA, uB; uniform vec2 uRes; uniform vec3 uPtr; uniform float uM, uT, uUnit;
out vec4 o;
const float ASPECT = ${(W / H).toFixed(5)};
float glyph(sampler2D s, vec2 p){
  vec2 uv = vec2(p.x / ASPECT, p.y) + 0.5;
  vec2 c = clamp(uv, 0.004, 0.996);
  return texture(s, c).r + length((uv - c) * vec2(ASPECT, 1.0));
}
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float field(vec2 p){
  float mid = sin(uM * 3.14159);
  // Heavy liquid sags and wobbles while it changes shape.
  vec2 q = p + mid * 0.045 * vec2(sin(p.y * 9.0 + uT * 1.7), sin(p.x * 7.0 - uT * 1.3) + 0.4);
  float d = mix(glyph(uA, q), glyph(uB, q), uM);
  d += mid * (0.012 * sin(p.x * 13.0 + uT * 2.0) * sin(p.y * 11.0 - uT) - 0.02);
  for (int i = 0; i < 6; i++) {
    float f = float(i), a = f * 1.047 + uT * 0.5 + uM * 2.4;
    vec2 c = vec2(cos(a) * (0.55 + 0.16 * f), sin(a * 1.3 + f) * 0.36);
    d = smin(d, length(p - c) - mid * (0.075 - 0.006 * f) + (1.0 - mid) * 0.25, 0.05 + 0.13 * mid);
  }
  if (uPtr.z > 0.01) d = smin(d, length(p - uPtr.xy) - 0.075 * uPtr.z, 0.16);
  return d;
}
float height(vec2 p){
  const float r = 0.085;
  float t = clamp(-field(p) / r, 0.0, 1.0);
  return r * sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
// A dark studio: bright ceiling, hard horizon, two strip lights.
float studio(vec3 r, float shift){
  float y = r.y + shift + 0.12 * sin(r.x * 3.2 + uT * 0.35);
  float sky = mix(0.42, 1.0, smoothstep(0.0, 0.85, y));
  float ground = mix(0.03, 0.4, smoothstep(0.05, 1.0, -y));
  float v = mix(ground, sky, smoothstep(-0.05, 0.05, y));
  v += 0.8 * exp(-pow((r.x - 0.55 + shift) / 0.07, 2.0)) + 0.5 * exp(-pow((r.x + 0.68 + shift) / 0.05, 2.0));
  return v;
}
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uUnit;
  p.y = -p.y;
  float d = field(p), px = 1.0 / uUnit;
  float a = smoothstep(px, -px, d);
  if (a <= 0.0) { o = vec4(0.0); return; }
  float e = max(px * 1.5, 0.0055);
  vec2 g = vec2(height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0)), height(p + vec2(0.0, e)) - height(p - vec2(0.0, e))) / (2.0 * e);
  g += 0.035 * vec2(sin(p.y * 17.0 + uT * 0.8), cos(p.x * 15.0 - uT * 0.7));
  vec3 n = normalize(vec3(-g, 1.0));
  n.y = -n.y;
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float edge = 1.0 - n.z;
  // The three colours bend slightly differently, as they do in thick glass.
  float s = 0.025 + 0.09 * edge;
  vec3 c = vec3(studio(r, -s), studio(r, 0.0), studio(r, s));
  c *= mix(vec3(1.0, 0.985, 0.955), vec3(0.82, 0.9, 1.0), edge);
  c += 0.16 * edge * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + n.x * 0.7 + n.y * 0.5));
  c = c / (1.0 + 0.22 * c);
  o = vec4(clamp(c, 0.0, 1.0) * a, a);
}`

/** Exact 1D squared distance transform (Felzenszwalb and Huttenlocher), run over columns then rows. */
function distances(grid: Float64Array) {
  const pass = (n: number, offset: number, stride: number) => {
    const f = new Float64Array(n)
    const v = new Int32Array(n)
    const z = new Float64Array(n + 1)
    for (let i = 0; i < n; i++) f[i] = grid[offset + i * stride]
    let k = 0
    z[0] = -Infinity
    z[1] = Infinity
    for (let q = 1; q < n; q++) {
      let s = 0
      do {
        const r = v[k]
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2
      } while (s <= z[k] && --k > -1)
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = Infinity
    }
    for (let q = 0, j = 0; q < n; q++) {
      while (z[j + 1] < q) j++
      grid[offset + q * stride] = f[v[j]] + (q - v[j]) ** 2
    }
  }
  for (let x = 0; x < W; x++) pass(H, x, W)
  for (let y = 0; y < H; y++) pass(W, y * W, 1)
}

function distanceField(label: string, family: string): Float32Array {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.font = `700 100px ${family}`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.letterSpacing = '-2px'
  const m = x.measureText(label)
  const size = Math.min((W * 0.88) / m.width, (H * 0.76) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) * 100
  x.font = `700 ${size}px ${family}`
  x.letterSpacing = `${-size * 0.02}px`
  const n = x.measureText(label)
  x.fillText(label, W / 2, H / 2 + (n.actualBoundingBoxAscent - n.actualBoundingBoxDescent) / 2)
  const { data } = x.getImageData(0, 0, W, H)
  const outside = new Float64Array(W * H)
  const inside = new Float64Array(W * H)
  for (let i = 0; i < W * H; i++) {
    // Partly covered pixels hold where the edge falls between two pixels.
    const a = data[i * 4 + 3] / 255
    outside[i] = a >= 1 ? 0 : a <= 0 ? 1e12 : Math.max(0, 0.5 - a) ** 2
    inside[i] = a <= 0 ? 0 : a >= 1 ? 1e12 : Math.max(0, a - 0.5) ** 2
  }
  distances(outside)
  distances(inside)
  let field = Float32Array.from(outside, (v, i) => (Math.sqrt(v) - Math.sqrt(inside[i])) / H)
  // Three small blurs round off the creases, so light rolls over the letters.
  for (let k = 0; k < 3; k++) {
    const next = new Float32Array(W * H)
    for (let y = 0; y < H; y++)
      for (let q = 0; q < W; q++) {
        let sum = 0
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) sum += field[Math.min(H - 1, Math.max(0, y + j)) * W + Math.min(W - 1, Math.max(0, q + i))]
        next[y * W + q] = sum / 25
      }
    field = next
  }
  return field
}

/** `progress` runs from 0 to labels.length - 1; whole numbers are fully formed labels. */
export default function LiquidYears({ labels, progress, onReady }: { labels: string[]; progress: React.RefObject<number>; onReady: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl2', { alpha: true, antialias: false })
    if (!canvas || !gl) return
    const made = makeProgram(gl, VERT, FRAG, ['uA', 'uB', 'uRes', 'uPtr', 'uM', 'uT', 'uUnit'])
    if (!made) return
    const { program, u } = made
    const textures: WebGLTexture[] = []
    let alive = true
    let visible = false
    let raf = 0
    let unit = 1
    let shown = progress.current
    const ptr = { x: 0, y: 0, tx: 0, ty: 0, size: 0, on: false }
    const born = performance.now()

    const draw = (now: number) => {
      raf = 0
      if (!alive || !visible || document.hidden || textures.length < labels.length) return
      // The metal follows the scroll with a little weight.
      shown += (progress.current - shown) * 0.12
      const i = Math.min(labels.length - 2, Math.max(0, Math.floor(shown)))
      ptr.x += (ptr.tx - ptr.x) * 0.1
      ptr.y += (ptr.ty - ptr.y) * 0.1
      ptr.size += ((ptr.on ? 1 : 0) - ptr.size) * 0.08
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, textures[i])
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, textures[i + 1])
      gl.uniform1i(u.uA, 0)
      gl.uniform1i(u.uB, 1)
      gl.uniform2f(u.uRes, canvas.width, canvas.height)
      gl.uniform3f(u.uPtr, ptr.x, ptr.y, ptr.size)
      gl.uniform1f(u.uM, Math.min(1, Math.max(0, shown - i)))
      gl.uniform1f(u.uT, (now - born) / 1000)
      gl.uniform1f(u.uUnit, unit)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      raf = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(draw)
    }

    const load = async () => {
      await document.fonts.ready
      const family = getComputedStyle(document.body).fontFamily
      for (const label of labels) {
        await new Promise(r => setTimeout(r, 16))
        if (!alive) return
        const t = gl.createTexture()!
        gl.bindTexture(gl.TEXTURE_2D, t)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.FLOAT, distanceField(label, family))
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
        textures.push(t)
      }
      onReady()
      wake()
    }

    const ro = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      unit = Math.min(canvas.height * 1.02, canvas.width / (W / H))
      wake()
    })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      wake()
    })
    io.observe(canvas)
    let started = false
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started) return
      started = true
      load()
    }, { rootMargin: '1500px' })
    near.observe(canvas)
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const r = canvas.getBoundingClientRect()
      ptr.on = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom
      const scale = canvas.width / r.width / unit
      const x = (e.clientX - r.left - r.width / 2) * scale
      const y = (e.clientY - r.top - r.height / 2) * scale
      if (ptr.size < 0.02) {
        ptr.x = x
        ptr.y = y
      }
      ptr.tx = x
      ptr.ty = y
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('visibilitychange', wake)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      near.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', wake)
      textures.forEach(t => gl.deleteTexture(t))
      gl.deleteProgram(program)
    }
  }, [labels, progress, onReady])

  return <canvas ref={ref} aria-hidden="true" className="block h-full w-full" />
}

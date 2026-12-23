// The live-tracking city, in raw WebGL2: blocks, streets, a glowing route, and a small vehicle with a chase camera.
import { makeProgram } from '@/lib/gl'
import { locate, type Replay } from '@/lib/gps/replay'
import { seededRandom } from '@/lib/gps/segmentation'

const BOX_VERT = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iA;   // x, y, z, turn
layout(location=3) in vec4 iB;   // width, height, depth, seed
uniform mat4 uVP; uniform vec4 uBase; uniform vec3 uFocus; uniform float uCar;
out vec3 vW, vN, vL; out vec3 vS; out float vSeed;
vec3 turn(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }
void main(){
  vec3 size = iB.xyz;
  // Blocks rise out of the ground as the vehicle comes near.
  if (uCar < 0.5) size.y *= smoothstep(1050.0, 620.0, distance(iA.xz, uFocus.xz) + iB.w * 160.0);
  vec3 w = turn(aP * size, iA.w) + iA.xyz;
  vec3 n = turn(aN, iA.w);
  if (uCar > 0.5) { w = turn(w * uBase.w, uBase.z) + vec3(uBase.x, 0.0, uBase.y); n = turn(n, uBase.z); }
  vW = w; vN = n; vL = aP; vS = size; vSeed = iB.w;
  gl_Position = uVP * vec4(w, 1.0);
}`

const BOX_FRAG = `#version 300 es
precision highp float;
in vec3 vW, vN, vL; in vec3 vS; in float vSeed; uniform vec3 uFocus; uniform float uCar, uLive; out vec4 o;
const vec3 ORANGE = vec3(1.0, 0.61, 0.416), IVORY = vec3(0.957, 0.945, 0.918);
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  float d = distance(vW.xz, uFocus.xz);
  vec3 n = normalize(vN);
  float sun = max(0.0, dot(n, normalize(vec3(-0.4, 0.8, 0.45))));
  if (uCar > 0.5) {
    vec3 c = vSeed < 0.5 ? IVORY * (0.35 + 0.75 * sun) : vSeed < 1.5 ? vec3(0.05, 0.05, 0.06) + 0.12 * sun : vSeed < 2.5 ? vec3(1.0, 0.97, 0.85) : vec3(1.0, 0.2, 0.1);
    o = vec4(mix(c * 0.35, c, uLive), 1.0);
    return;
  }
  vec3 c = vec3(0.05, 0.046, 0.046) + vec3(0.075, 0.07, 0.072) * sun;
  bool roof = n.y > 0.5;
  // Distance in metres to the nearest edge of this face.
  vec2 half_ = roof ? vS.xz * 0.5 : vec2(abs(n.x) > abs(n.z) ? vS.z : vS.x, vS.y) * 0.5;
  vec2 q = roof ? vL.xz * vS.xz : vec2((abs(vL.x) > 0.499 ? vL.z * vS.z : vL.x * vS.x), (vL.y - 0.5) * vS.y);
  half_ = roof ? vS.xz * 0.5 : vec2((abs(vL.x) > 0.499 ? vS.z : vS.x) * 0.5, vS.y * 0.5);
  vec2 e = half_ - abs(q);
  float rim = smoothstep(1.6, 0.0, roof ? min(e.x, e.y) : half_.y - q.y);
  c += ORANGE * rim * (roof ? 0.42 : 0.3);
  if (!roof) {
    vec2 cell = vec2(7.0, 6.0), id = floor(q / cell), f = fract(q / cell);
    float lit = step(0.8, hash(id + vSeed * 91.0)) * step(0.22, f.x) * step(f.x, 0.78) * step(0.3, f.y) * step(f.y, 0.75);
    c += mix(ORANGE, IVORY, hash(id * 1.7 + vSeed)) * lit * 0.42;
  }
  // The vehicle lights up the walls it passes.
  c += ORANGE * exp(-d / 60.0) * (0.35 + 0.65 * max(0.0, dot(n, normalize(uFocus + vec3(0.0, 14.0, 0.0) - vW)))) * 0.75 * uLive;
  float a = 1.0 - smoothstep(480.0, 980.0, d);
  o = vec4(c * a, a);
}`

const FLAT_VERT = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUv; layout(location=2) in float aT;
uniform mat4 uVP; uniform vec4 uBase; uniform vec3 uRight; uniform highp int uMode; uniform float uPx;
out vec2 vUv; out float vT; out vec3 vW;
void main(){
  vec3 w = aP;
  if (uMode == 2) { float c = cos(uBase.z), s = sin(uBase.z); w = vec3(aP.x * c - aP.z * s, aP.y, aP.x * s + aP.z * c) * uBase.w + vec3(uBase.x, 0.0, uBase.y); }
  if (uMode == 3) w = aP + uRight * aUv.x * 7.0;
  vUv = aUv; vT = aT; vW = w;
  gl_Position = uVP * vec4(w, 1.0);
  gl_PointSize = clamp(uPx * 7.0 / gl_Position.w, 2.0, 16.0);
}`

const FLAT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in float vT; in vec3 vW;
uniform sampler2D uMap; uniform vec3 uFocus; uniform highp int uMode; uniform float uT, uClock, uFaint, uLive;
out vec4 o;
const vec3 ORANGE = vec3(1.0, 0.61, 0.416), IVORY = vec3(0.957, 0.945, 0.918);
void main(){
  float d = distance(vW.xz, uFocus.xz);
  float fog = 1.0 - smoothstep(480.0, 980.0, d);
  if (uMode == 0) {                                     // ground
    float road = texture(uMap, vUv).r;
    vec3 c = vec3(0.022, 0.02, 0.021) + vec3(0.15, 0.142, 0.14) * road + ORANGE * exp(-d / 48.0) * (0.12 + 0.3 * road) * uLive;
    o = vec4(c * fog, fog);
  } else if (uMode == 1) {                              // route
    float side = abs(vUv.x), past = step(vT, uT);
    float core = smoothstep(0.3, 0.2, side);
    float head = exp(-max(0.0, uT - vT) / 45.0) * past;
    float flow = past * pow(0.5 + 0.5 * sin(vUv.y * 0.075 - uClock * 5.0), 6.0);
    vec3 c = mix(ORANGE, IVORY, clamp(head + flow * 0.5, 0.0, 1.0));
    float dash = step(0.5, fract(vUv.y / 26.0));
    float a = past * (core + 0.34 * exp(-side * side * 7.0)) + (1.0 - past) * core * dash * 0.3;
    a *= fog * uFaint;
    o = vec4(c * a, a * 0.75);
  } else if (uMode == 2) {                              // pulse under the vehicle, and its headlights
    float r = length(vUv);
    float w1 = fract(uClock * 0.45), w2 = fract(uClock * 0.45 + 0.5);
    float ring = smoothstep(0.03, 0.0, abs(r - w1 * 0.62)) * (1.0 - w1) + smoothstep(0.03, 0.0, abs(r - w2 * 0.62)) * (1.0 - w2);
    float beam = uLive * smoothstep(0.42, 0.0, abs(vUv.y) / max(vUv.x, 0.001)) * smoothstep(0.98, 0.1, vUv.x) * step(0.06, vUv.x);
    float a = ring * 0.55 + exp(-r * r * 26.0) * 0.5;
    vec3 c = mix(vec3(0.6), ORANGE, uLive) * a + vec3(1.0, 0.95, 0.82) * beam * 0.42;
    o = vec4(c, a * 0.5) * smoothstep(1.0, 0.85, r);
  } else if (uMode == 3) {                              // light over a stop, once reached
    float on = step(vT, uT);
    float a = on * exp(-vUv.x * vUv.x * 9.0) * pow(1.0 - vUv.y, 1.6) * fog;
    o = vec4(mix(ORANGE, IVORY, 0.35) * a, a * 0.3);
  } else {                                              // raw GPS fixes
    float a = smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5)) * step(vT, uT) * fog * 0.85;
    vec3 c = vUv.x > 0.5 ? IVORY : vec3(1.0, 0.25, 0.2);
    o = vec4(c * a, a);
  }
}`

type M4 = Float32Array
type V = [number, number, number]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** View-projection matrix. `shift` slides the picture sideways, so the vehicle can sit beside the text. */
function camera(eye: V, target: V, fov: number, aspect: number, shift: [number, number]): { vp: M4; right: V } {
  const f = unit(sub(target, eye))
  const r = unit(cross(f, [0, 1, 0]))
  const u = cross(r, f)
  const s = 1 / Math.tan(fov / 2)
  const [near, far] = [10, 3000]
  const a = (far + near) / (near - far)
  const b = (2 * far * near) / (near - far)
  const rows = [r, u, f].map(v => [...v, -dot(v, eye)])
  const out = new Float32Array(16)
  for (let c = 0; c < 4; c++) {
    const depth = rows[2][c]
    out[c * 4] = (rows[0][c] * s) / aspect + depth * shift[0]
    out[c * 4 + 1] = rows[1][c] * s + depth * shift[1]
    out[c * 4 + 2] = -depth * a + (c === 3 ? b : 0)
    out[c * 4 + 3] = depth
  }
  return { vp: out, right: r }
}

const CUBE = (() => {
  const out: number[] = []
  const face = (n: V, a: V, b: V) => {
    const c: V = [n[0] / 2, n[1] / 2 + 0.5, n[2] / 2]
    const p = (i: number, j: number) => [c[0] + (a[0] * i + b[0] * j) / 2, c[1] + (a[1] * i + b[1] * j) / 2, c[2] + (a[2] * i + b[2] * j) / 2]
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(...p(i, j), ...n)
  }
  face([0, 1, 0], [1, 0, 0], [0, 0, 1])
  face([1, 0, 0], [0, 1, 0], [0, 0, 1])
  face([-1, 0, 0], [0, 1, 0], [0, 0, 1])
  face([0, 0, 1], [1, 0, 0], [0, 1, 0])
  face([0, 0, -1], [1, 0, 0], [0, 1, 0])
  return new Float32Array(out)
})()

// A small car, a few boxes in its own frame, pointing along +x. The last value picks the paint.
const CAR = new Float32Array([
  0, 1.2, 0, 0, 15, 3.4, 7, 0,
  -0.8, 4.6, 0, 0, 7.6, 2.6, 5.8, 1,
  -0.8, 7.2, 0, 0, 6.6, 0.5, 5.2, 0,
  7.5, 2.4, 2.2, 0, 0.5, 1.2, 1.5, 2,
  7.5, 2.4, -2.2, 0, 0.5, 1.2, 1.5, 2,
  -7.5, 2.4, 2.2, 0, 0.5, 1.2, 1.5, 3,
  -7.5, 2.4, -2.2, 0, 0.5, 1.2, 1.5, 3,
])

const AREA = { x0: -700, x1: 2700, z0: -2100, z1: 900 }
const BLOCK = 92
const STREET = 20

function plan({ pieces }: Replay) {
  const random = seededRandom(23)
  const near = (x: number, y: number) => {
    let best = 1e9
    for (const p of pieces) for (const q of p) best = Math.min(best, Math.hypot(q.x - x, q.y - y))
    return best
  }
  const boxes: number[] = []
  for (let x = AREA.x0; x < AREA.x1; x += BLOCK)
    for (let z = AREA.z0; z < AREA.z1; z += BLOCK) {
      const inner = BLOCK - STREET
      const cut = random() < 0.62 ? 2 : 1
      for (let i = 0; i < cut; i++)
        for (let j = 0; j < cut; j++) {
          const size = inner / cut
          const w = size * (0.7 + random() * 0.24)
          const d = size * (0.7 + random() * 0.24)
          const cx = x + STREET / 2 + (i + 0.5) * size
          const cz = z + STREET / 2 + (j + 0.5) * size
          const gap = near(cx, -cz)
          const chance = random()
          const tall = random()
          // Streets are cleared along the route, and buildings beside it stay low so they do not hide the vehicle.
          if (gap < 17 + Math.max(w, d) * 0.62 || chance < 0.1) continue
          boxes.push(cx, 0, cz, 0, w, 9 + tall * tall * (gap < 110 ? 26 : 88), d, random())
        }
    }
  return new Float32Array(boxes)
}

function streets({ pieces }: Replay) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = Math.round((2048 * (AREA.z1 - AREA.z0)) / (AREA.x1 - AREA.x0))
  const k = c.width / (AREA.x1 - AREA.x0)
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.setTransform(k, 0, 0, k, -AREA.x0 * k, -AREA.z0 * k)
  g.strokeStyle = 'rgb(105,105,105)'
  g.lineWidth = 11
  g.beginPath()
  for (let x = AREA.x0; x <= AREA.x1; x += BLOCK) { g.moveTo(x, AREA.z0); g.lineTo(x, AREA.z1) }
  for (let z = AREA.z0; z <= AREA.z1; z += BLOCK) { g.moveTo(AREA.x0, z); g.lineTo(AREA.x1, z) }
  g.stroke()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  for (const [width, color] of [[30, 'rgb(150,150,150)'], [24, 'rgb(85,85,85)']] as const) {
    g.lineWidth = width
    g.strokeStyle = color
    for (const p of pieces) {
      g.beginPath()
      p.forEach((q, i) => (i ? g.lineTo(q.x, -q.y) : g.moveTo(q.x, -q.y)))
      g.stroke()
    }
  }
  return c
}

export interface View {
  t: number
  /** 0 when the signal is lost. */
  live: number
  still: boolean
}
export interface City {
  resize(w: number, h: number, dpr: number): void
  /** Draws a frame, and returns where each stop appears on screen (null when out of view). */
  draw(view: View, dt: number): ({ x: number; y: number } | null)[]
  dispose(): void
}

export function createCity(gl: WebGL2RenderingContext, replay: Replay): City | null {
  const box = makeProgram(gl, BOX_VERT, BOX_FRAG, ['uVP', 'uBase', 'uFocus', 'uCar', 'uLive'])
  const flat = makeProgram(gl, FLAT_VERT, FLAT_FRAG, ['uVP', 'uBase', 'uRight', 'uMode', 'uPx', 'uMap', 'uFocus', 'uT', 'uClock', 'uFaint', 'uLive'])
  if (!box || !flat) return null
  const buffers: WebGLBuffer[] = []
  const arrays: WebGLVertexArrayObject[] = []
  const upload = (data: Float32Array) => {
    const b = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    buffers.push(b)
  }
  const layout = (first: number, sizes: number[], divisor = 0) => {
    const stride = sizes.reduce((a, b) => a + b, 0) * 4
    let offset = 0
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(first + i)
      gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride, offset)
      gl.vertexAttribDivisor(first + i, divisor)
      offset += size * 4
    })
  }
  const vao = () => {
    const a = gl.createVertexArray()!
    gl.bindVertexArray(a)
    arrays.push(a)
    return a
  }
  const boxes = (data: Float32Array) => {
    const a = vao()
    upload(CUBE)
    layout(0, [3, 3])
    upload(data)
    layout(2, [4, 4], 1)
    return { a, n: data.length / 8 }
  }
  const mesh = (rows: number[]) => {
    const a = vao()
    upload(new Float32Array(rows))
    layout(0, [3, 2, 1])
    return { a, n: rows.length / 6 }
  }

  const city = boxes(plan(replay))
  const car = boxes(CAR)
  const quad = (p: (u: number, v: number) => number[], t = 0) => [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].flatMap(([u, v]) => [...p(u, v), t])
  const ground = mesh(quad((u, v) => [AREA.x0 + (AREA.x1 - AREA.x0) * u, 0, AREA.z0 + (AREA.z1 - AREA.z0) * v, u, v]))
  const decal = mesh(quad((u, v) => [(u * 2 - 1) * 95, 0.9, (v * 2 - 1) * 95, u * 2 - 1, v * 2 - 1]))
  const stops = replay.phases.filter(p => p.kind === 'visit' || p.kind === 'stop')
  const beams = mesh(stops.flatMap(s => quad((u, v) => [s.x, v * 170, -s.y, u * 2 - 1, v], s.from)))
  const pings = mesh(replay.pings.flatMap(p => [p.x, 3, -p.y, p.kept ? 1 : 0, 0, p.t]))
  const ribbon: number[] = []
  let along = 0
  for (const piece of replay.pieces) {
    const edge = piece.map((p, i) => {
      const a = piece[Math.max(0, i - 1)]
      const b = piece[Math.min(piece.length - 1, i + 1)]
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      if (i) along += Math.hypot(p.x - a.x, p.y - a.y)
      return { p, nx: (-(b.y - a.y) / l) * 15, ny: ((b.x - a.x) / l) * 15, along }
    })
    for (let i = 1; i < edge.length; i++)
      for (const [e, s] of [[edge[i - 1], -1], [edge[i], -1], [edge[i], 1], [edge[i - 1], -1], [edge[i], 1], [edge[i - 1], 1]] as const)
        ribbon.push(e.p.x + e.nx * s, 1.2, -(e.p.y + e.ny * s), s, e.along, e.p.t)
  }
  const route = mesh(ribbon)
  gl.bindVertexArray(null)

  const map = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, map)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, streets(replay))
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)

  let [w, h, dpr] = [1, 1, 1]
  let clock = 0
  const begin = locate(replay, 0)
  const cam = { x: begin.x, y: begin.y, turn: begin.heading, wide: 0, ready: false }

  return {
    resize(nw, nh, nd) {
      ;[w, h, dpr] = [nw, nh, nd]
    },
    draw({ t, live, still }, dt) {
      if (!still) clock += dt
      const at = locate(replay, t)
      const parked = stops.some(s => t > s.from && t < s.to)
      const ease = (rate: number) => (still || !cam.ready ? 1 : 1 - Math.exp(-dt * rate))
      cam.x += (at.x - cam.x) * ease(2.6)
      cam.y += (at.y - cam.y) * ease(2.6)
      const swing = Math.atan2(Math.sin(at.heading - cam.turn), Math.cos(at.heading - cam.turn))
      // While parked the camera steps back and circles slowly, then falls in behind again.
      if (parked && !still) cam.turn += dt * 0.16
      else cam.turn += swing * ease(1.1)
      cam.wide += ((parked || live < 0.5 ? 1 : 0) - cam.wide) * ease(1.2)
      cam.ready = true

      const wideScreen = w >= 768
      const distance = (wideScreen ? 330 : 400) + cam.wide * 150
      const pitch = 0.66 + cam.wide * 0.12
      const back = Math.cos(pitch) * distance
      const ahead = 45 * (1 - cam.wide)
      const [cx, cz] = [Math.cos(cam.turn), -Math.sin(cam.turn)]
      const target: V = [cam.x + cx * ahead, 0, -cam.y + cz * ahead]
      const eye: V = [target[0] - cx * back, Math.sin(pitch) * distance, target[2] - cz * back]
      const { vp, right } = camera(eye, target, 0.82, w / h, wideScreen ? [0.36, 0.02] : [0, 0.12])
      const focus: V = [at.x, 4, -at.y]
      const base = [at.x, -at.y, -at.heading, wideScreen ? 1.45 : 1.7] as const

      gl.viewport(0, 0, Math.round(w * dpr), Math.round(h * dpr))
      gl.clearColor(0, 0, 0, 0)
      gl.enable(gl.DEPTH_TEST)
      gl.depthMask(true)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

      const F = flat.u
      gl.useProgram(flat.program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, map)
      gl.uniform1i(F.uMap, 0)
      gl.uniformMatrix4fv(F.uVP, false, vp)
      gl.uniform3f(F.uFocus, ...focus)
      gl.uniform3f(F.uRight, ...right)
      gl.uniform4f(F.uBase, ...base)
      gl.uniform1f(F.uT, t)
      gl.uniform1f(F.uClock, clock)
      gl.uniform1f(F.uLive, live)
      gl.uniform1f(F.uFaint, 1)
      gl.uniform1f(F.uPx, h * dpr)
      const flatDraw = (mode: number, m: { a: WebGLVertexArrayObject; n: number }, kind: number = gl.TRIANGLES) => {
        gl.uniform1i(F.uMode, mode)
        gl.bindVertexArray(m.a)
        gl.drawArrays(kind, 0, m.n)
      }
      flatDraw(0, ground)

      const B = box.u
      gl.useProgram(box.program)
      gl.uniformMatrix4fv(B.uVP, false, vp)
      gl.uniform3f(B.uFocus, ...focus)
      gl.uniform4f(B.uBase, ...base)
      gl.uniform1f(B.uLive, live)
      gl.uniform1f(B.uCar, 0)
      gl.bindVertexArray(city.a)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, city.n)

      // The route shows through buildings, faintly.
      gl.useProgram(flat.program)
      gl.depthMask(false)
      flatDraw(1, route)
      gl.depthFunc(gl.GREATER)
      gl.uniform1f(F.uFaint, 0.28)
      flatDraw(1, route)
      gl.depthFunc(gl.LESS)
      gl.uniform1f(F.uFaint, 1)
      flatDraw(2, decal)
      gl.disable(gl.DEPTH_TEST)
      flatDraw(4, pings, gl.POINTS)
      gl.enable(gl.DEPTH_TEST)
      gl.depthMask(true)

      gl.useProgram(box.program)
      gl.uniform1f(B.uCar, 1)
      gl.bindVertexArray(car.a)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, car.n)

      gl.useProgram(flat.program)
      gl.depthMask(false)
      flatDraw(3, beams)
      gl.depthMask(true)
      gl.bindVertexArray(null)

      return stops.map(s => {
        if (t < s.from || Math.hypot(s.x - at.x, s.y - at.y) > 520) return null
        const p = [s.x, 74, -s.y, 1]
        const c = [0, 1, 3].map(r => p[0] * vp[r] + p[1] * vp[4 + r] + p[2] * vp[8 + r] + p[3] * vp[12 + r])
        return c[2] > 0 ? { x: (c[0] / c[2] / 2 + 0.5) * w, y: (0.5 - c[1] / c[2] / 2) * h } : null
      })
    },
    dispose() {
      buffers.forEach(b => gl.deleteBuffer(b))
      arrays.forEach(a => gl.deleteVertexArray(a))
      gl.deleteTexture(map)
      gl.deleteProgram(box.program)
      gl.deleteProgram(flat.program)
    },
  }
}

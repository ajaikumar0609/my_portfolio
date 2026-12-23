import { makeProgram } from './gl'

// Draw light additively into `begin()`, then `finish()` adds the glow and puts the result on the canvas.

const QUAD = `#version 300 es
out vec2 vUv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`
const BLUR = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv).rgb * 0.196;
  c += (texture(uTex, vUv + uStep * 1.41).rgb + texture(uTex, vUv - uStep * 1.41).rgb) * 0.297;
  c += (texture(uTex, vUv + uStep * 3.29).rgb + texture(uTex, vUv - uStep * 3.29).rgb) * 0.0945;
  c += (texture(uTex, vUv + uStep * 5.18).rgb + texture(uTex, vUv - uStep * 5.18).rgb) * 0.0104;
  o = vec4(c, 1.0);
}`
const FINISH = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex, uNear, uFar; uniform float uShow; out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv).rgb + texture(uNear, vUv).rgb * 0.7 + texture(uFar, vUv).rgb * 0.75;
  c = pow(1.0 - exp(-c * 1.35 * uShow), vec3(1.0 / 2.2));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  float a = clamp(max(c.r, max(c.g, c.b)) * 1.2, 0.0, 1.0);
  o = vec4(clamp(c, vec3(0.0), vec3(a)), a);
}`

type Target = { fb: WebGLFramebuffer | null; tex: WebGLTexture | null; w: number; h: number }

export function makeBloom(gl: WebGL2RenderingContext) {
  if (!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null
  const blur = makeProgram(gl, QUAD, BLUR, ['uTex', 'uStep'])
  const last = makeProgram(gl, QUAD, FINISH, ['uTex', 'uNear', 'uFar', 'uShow'])
  if (!blur || !last) return null
  const empty = gl.createVertexArray()
  let targets: Target[] = []
  const target = (w: number, h: number): Target => {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { fb, tex, w, h }
  }
  const drop = () => targets.forEach(t => { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex) })
  return {
    /** Ready to draw light. Matches the canvas size. */
    begin() {
      const w = gl.drawingBufferWidth
      const h = gl.drawingBufferHeight
      if (targets[0]?.w !== w || targets[0]?.h !== h) {
        drop()
        const s = (k: number) => [Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))] as const
        targets = [target(w, h), target(...s(4)), target(...s(4)), target(...s(12)), target(...s(12))]
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[0].fb)
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
    },
    finish(show = 1) {
      gl.disable(gl.BLEND)
      gl.bindVertexArray(empty)
      gl.useProgram(blur.program)
      gl.uniform1i(blur.u.uTex, 0)
      gl.activeTexture(gl.TEXTURE0)
      const pass = (from: Target, to: Target, x: number, y: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb)
        gl.viewport(0, 0, to.w, to.h)
        gl.bindTexture(gl.TEXTURE_2D, from.tex)
        gl.uniform2f(blur.u.uStep, x / to.w, y / to.h)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      const [full, a, b, c, d] = targets
      pass(full, a, 0.7, 0)
      pass(a, b, 0, 1)
      pass(b, a, 1.4, 0)
      pass(a, c, 1, 0)
      pass(c, d, 0, 1)
      pass(d, c, 2, 0)
      pass(c, d, 0, 2)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, full.w, full.h)
      gl.useProgram(last.program)
      ;[full, a, d].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex) })
      gl.uniform1i(last.u.uTex, 0)
      gl.uniform1i(last.u.uNear, 1)
      gl.uniform1i(last.u.uFar, 2)
      gl.uniform1f(last.u.uShow, show)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindVertexArray(null)
    },
    dispose() {
      drop()
      gl.deleteVertexArray(empty)
      gl.deleteProgram(blur.program)
      gl.deleteProgram(last.program)
    },
  }
}

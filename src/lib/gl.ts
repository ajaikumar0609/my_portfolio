/** Compile a WebGL2 program and look up its uniforms by name. Returns null when the browser refuses. */
export function makeProgram(gl: WebGL2RenderingContext, vert: string, frag: string, uniforms: string[]) {
  const program = gl.createProgram()!
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(program))
    return null
  }
  return { program, u: Object.fromEntries(uniforms.map(n => [n, gl.getUniformLocation(program, n)])) }
}

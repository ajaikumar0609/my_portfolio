// Reads what is on the screen, words and pictures, as points of light, so the page itself can come apart.
// Everything stays in the browser.

export interface Snapshot {
  /** x, y in CSS pixels, then r, g, b (linear). */
  points: Float32Array
}

export function capturePage(n: number): Snapshot | null {
  const w = window.innerWidth
  const h = window.innerHeight
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  const seen = (el: Element) => {
    const s = getComputedStyle(el)
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.2
  }
  for (const img of document.images) {
    const r = img.getBoundingClientRect()
    if (!img.complete || !img.naturalWidth || r.width < 24 || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w || !seen(img)) continue
    const s = getComputedStyle(img)
    const fit = s.objectFit === 'contain' ? Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight) : s.objectFit === 'cover' ? Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight) : 0
    const dw = fit ? img.naturalWidth * fit : r.width
    const dh = fit ? img.naturalHeight * fit : r.height
    const [px, py] = s.objectPosition.split(' ').map(v => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5))
    g.save()
    g.beginPath()
    g.rect(r.left, r.top, r.width, r.height)
    g.clip()
    g.drawImage(img, r.left + (r.width - dw) * px, r.top + (r.height - dh) * py, dw, dh)
    g.restore()
  }
  // The page's own light draws itself in.
  window.dispatchEvent(new CustomEvent('field:snap', { detail: g }))
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  g.textBaseline = 'middle'
  let words = 0
  for (let node = walk.nextNode(); node && words < 700; node = walk.nextNode()) {
    const text = node.nodeValue ?? ''
    const el = node.parentElement
    if (!el || !text.trim() || el.closest('.sr-only, .ai, script, style, noscript')) continue
    const box = el.getBoundingClientRect()
    if (!box.width || box.bottom < 0 || box.top > h || !seen(el)) continue
    const s = getComputedStyle(el)
    g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    g.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing
    g.fillStyle = s.color
    for (const m of text.matchAll(/\S+/g)) {
      range.setStart(node, m.index)
      range.setEnd(node, m.index + m[0].length)
      const r = range.getBoundingClientRect()
      if (!r.width || r.bottom < 0 || r.top > h) continue
      g.fillText(m[0], r.left, r.top + r.height / 2)
      words++
    }
  }
  let data: Uint8ClampedArray
  try {
    data = g.getImageData(0, 0, w, h).data
  } catch {
    return null
  }
  const lit: number[] = []
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 90 && data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2] > 70) lit.push(i)
  if (lit.length < 400) return null
  const points = new Float32Array(n * 5)
  for (let k = 0; k < n; k++) {
    const i = lit[Math.floor(Math.random() * lit.length)]
    const c = (o: number) => Math.pow(data[i * 4 + o] / 255, 2.2)
    points.set([(i % w) + Math.random(), Math.floor(i / w) + Math.random(), c(0), c(1), c(2)], k * 5)
  }
  return { points }
}

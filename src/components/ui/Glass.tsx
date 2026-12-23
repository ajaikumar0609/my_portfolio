'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

// Liquid glass: what is behind the surface bends at its rim, like a lens. The bend is an SVG displacement map
// sized to the element. Only Chromium applies SVG filters to a backdrop, so other browsers get frosted glass.

const lens = (w: number, h: number, r: number) => {
  const rim = Math.min(18, h * 0.3)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="x"><stop stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="${rim * 0.45}"/></filter></defs><rect width="100%" height="100%" fill="url(#x)"/><rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="${rim * 0.6}" y="${rim * 0.6}" width="${w - rim * 1.2}" height="${h - rim * 1.2}" rx="${r}" fill="#800080" filter="url(#b)"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export default function Glass({ as: Tag = 'div', className = '', children, ...rest }: { as?: 'div' | 'nav'; className?: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const box = useRef<HTMLElement | null>(null)
  const image = useRef<SVGFEImageElement>(null)

  useEffect(() => {
    const el = box.current
    const map = image.current
    const chromium = 'userAgentData' in navigator
    if (!el || !map || !chromium) return
    const ro = new ResizeObserver(() => {
      const w = el.offsetWidth
      const h = el.offsetHeight
      if (!w || !h) return
      map.setAttribute('href', lens(w, h, h / 2))
      map.setAttribute('width', String(w))
      map.setAttribute('height', String(h))
      el.style.backdropFilter = `url(#${id}) blur(8px) saturate(1.5)`
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [id])

  return (
    <Tag ref={(el: HTMLElement | null) => { box.current = el }} className={`glass ${className}`} {...rest}>
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage ref={image} x="0" y="0" result="map" preserveAspectRatio="none" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="-70" xChannelSelector="R" yChannelSelector="B" />
        </filter>
      </svg>
      {children}
    </Tag>
  )
}

import type { Metadata } from 'next'
import { SITE_NAME } from '@/lib/site'

// Next.js replaces a parent's openGraph object instead of merging it, so every page states its own.
export function pageMeta(path: string, title: string, description: string): Metadata {
  const full = `${title} — ${SITE_NAME}`
  const images = [{ url: '/opengraph-image.jpg', width: 1200, height: 630, alt: `${SITE_NAME}, AI Engineer` }]
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: path, siteName: SITE_NAME, title: full, description, locale: 'en_US', images },
    twitter: { card: 'summary_large_image', title: full, description, images },
  }
}

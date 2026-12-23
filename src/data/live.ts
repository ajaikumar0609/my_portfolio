// Public web experiences. These are the companies' real public websites, not the engineering projects themselves:
// the ERP is the case study; this site is the public-facing layer. (Kavya's public site did not resolve in Dec 2026.)
export type LiveId = 'yamini'

export interface LiveSite {
  url: string
  domain: string
  /** Accessible iframe title. */
  title: string
  caption: string
  preview: { src: string; width: number; height: number; alt: string }
}

export const liveSites: Record<LiveId, LiveSite> = {
  yamini: {
    url: 'https://yaminicopier.com/',
    domain: 'yaminicopier.com',
    title: 'Yamini Infotech public website',
    caption: 'YAMINI INFOTECH — PUBLIC WEB EXPERIENCE',
    preview: { src: '/projects/yamini/yamini-live-site-preview.webp', width: 1600, height: 1000, alt: 'Preview of the Yamini Infotech public website home page' },
  },
}

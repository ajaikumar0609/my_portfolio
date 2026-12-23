// Single source for the canonical origin: the custom domain (DNS, HTTPS and the www redirect are verified).
// NEXT_PUBLIC_SITE_URL can still override it for previews (no trailing slash).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ajaikumar0609.tech').replace(/\/$/, '')

export const SITE_NAME = 'Ajai Kumar'
export const SITE_TITLE = 'Ajai Kumar — AI Engineer'
export const SITE_DESCRIPTION =
  'AI engineer building grounded LLM systems, computer vision and the backends behind them. Ask my work a question, or try a model live.'

export const PUBLIC_ROUTES = ['/', '/work', '/work/uzhavan', '/work/neuro', '/work/driver', '/work/yamini', '/work/kavya', '/match', '/ai', '/evals', '/about', '/contact'] as const

import type Lenis from 'lenis'
import { person } from '@/data/content'

export type SectionKey = 'system' | 'work' | 'about' | 'stack' | 'contact'

export const sections: { key: SectionKey; label: string; id: string; shortcut?: string }[] = [
  { key: 'system', label: 'Ask', id: 'hero' },
  { key: 'work', label: 'Work', id: 'work', shortcut: 'W' },
  { key: 'about', label: 'About', id: 'about', shortcut: 'A' },
  { key: 'stack', label: 'Stack', id: 'stack', shortcut: 'S' },
  { key: 'contact', label: 'Contact', id: 'contact', shortcut: 'C' },
]

export const external = {
  resume: person.resume,
  github: person.github,
  linkedin: person.linkedin,
}

// Lenis is created once by Chrome; everything else scrolls through here.
let lenis: Lenis | null = null
export const setLenis = (l: Lenis | null) => {
  lenis = l
}
export const getLenis = () => lenis

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function scrollToId(id: string): boolean {
  const el = document.getElementById(id)
  if (!el) return false
  if (lenis && !prefersReducedMotion()) lenis.scrollTo(el, { duration: 1.2 })
  else el.scrollIntoView({ behavior: 'auto', block: 'start' })
  try {
    history.replaceState(null, '', id === 'hero' ? window.location.pathname : `#${id}`)
  } catch {}
  return true
}

export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
}

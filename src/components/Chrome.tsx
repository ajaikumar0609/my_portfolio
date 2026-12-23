'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Cpu, FileText, Github, Layers, Mail, MessageCircle, User } from 'lucide-react'
import Dock, { type DockItemData } from '@/components/ui/Dock'
import Glass from '@/components/ui/Glass'
import Cursor from '@/components/Cursor'
import dynamic from 'next/dynamic'
import { projectKeywords, stackKeywords, type Command } from '@/lib/palette'
import { startTour } from '@/components/Tour'
import ShortcutsDialog from '@/components/ShortcutsDialog'
import { projects, type ProjectId } from '@/data/content'
import {
  external,
  isTypingTarget,
  scrollToId,
  sections,
  setLenis,
  getLenis,
  type SectionKey,
} from '@/lib/system'

const CommandPalette = dynamic(() => import('@/components/CommandPalette'), { ssr: false })

const mono = { fontFamily: 'var(--font-ibm-plex-mono), monospace' } as const
const ICONS: Record<SectionKey, React.ReactNode> = {
  system: <MessageCircle size={18} strokeWidth={1.6} />,
  work: <Layers size={18} strokeWidth={1.6} />,
  about: <User size={18} strokeWidth={1.6} />,
  stack: <Cpu size={18} strokeWidth={1.6} />,
  contact: <Mail size={18} strokeWidth={1.6} />,
}

const openExternal = (url: string) => window.open(url, '_blank', 'noopener,noreferrer')

// The one global navigation system: Dock, search, cursor, shortcuts, palette, scroll.
export default function Chrome() {
  const router = useRouter()
  const pathname = usePathname()
  const [palette, setPalette] = useState(false)
  const [paletteLoaded, setPaletteLoaded] = useState(false)
  const [help, setHelp] = useState(false)
  const [spot, setSpot] = useState<SectionKey | null>(null)
  const [mac, setMac] = useState(true)

  useEffect(() => {
    if (palette) setPaletteLoaded(true)
  }, [palette])

  // Preload the palette chunk once the page is idle so the first ⌘K is instant and no keystrokes are lost.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setPaletteLoaded(true), { timeout: 2500 })
      return () => w.cancelIdleCallback?.(id)
    }
    const t = setTimeout(() => setPaletteLoaded(true), 1500)
    return () => clearTimeout(t)
  }, [])

  const home = pathname === '/'

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent))
  }, [])

  // Smooth scroll for every route.
  useEffect(() => {
    let raf = 0
    let alive = true
    ;(async () => {
      const { default: Lenis } = await import('lenis')
      if (!alive) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const l = new Lenis({ duration: 1.1, smoothWheel: true })
      setLenis(l)
      const tick = (t: number) => {
        l.raf(t)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })()
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      getLenis()?.destroy()
      setLenis(null)
    }
  }, [])

  useEffect(() => {
    const l = getLenis()
    if (palette || help) l?.stop()
    else l?.start()
  }, [palette, help])

  // Arriving at /#section from another route.
  useEffect(() => {
    if (!home || !window.location.hash) return
    const id = window.location.hash.slice(1)
    const t = setTimeout(() => scrollToId(id), 250)
    return () => clearTimeout(t)
  }, [home, pathname])

  // Which section is the viewer in?
  useEffect(() => {
    if (!home) {
      setSpot(pathname.startsWith('/work') ? 'work' : pathname === '/about' ? 'about' : pathname === '/contact' ? 'contact' : null)
      return
    }
    let raf = 0
    const compute = () => {
      raf = 0
      const mid = window.innerHeight * 0.4
      let found: SectionKey = 'system'
      document.querySelectorAll<HTMLElement>('[data-nav]').forEach(el => {
        const r = el.getBoundingClientRect()
        if (r.top <= mid && r.bottom > mid) found = el.dataset.nav as SectionKey
      })
      setSpot(found)
    }
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(compute)
    }
    compute()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [home, pathname])

  const go = useCallback(
    (key: SectionKey) => {
      const s = sections.find(x => x.key === key)!
      if (home) scrollToId(s.id)
      else router.push(key === 'system' ? '/' : `/#${s.id}`)
    },
    [home, router],
  )

  const commands = useMemo<Command[]>(() => {
    const project = (id: ProjectId): Command => {
      const p = projects.find(x => x.id === id)!
      return {
        id,
        label: p.name,
        hint: p.category,
        group: 'PROJECTS',
        keywords: projectKeywords(id),
        run: () => router.push(`/work/${id}`),
      }
    }
    return [
      { id: 'work', label: 'View Work', hint: 'W', group: 'NAVIGATE', keywords: ['projects', 'systems', 'selected'], run: () => go('work') },
      ...projects.map(p => project(p.id)),
      { id: 'about', label: 'About', hint: 'A', group: 'NAVIGATE', keywords: ['who', 'ajai', 'experience', 'internship', 'education'], run: () => go('about') },
      { id: 'stack', label: 'Stack', hint: 'S', group: 'NAVIGATE', keywords: ['skills', 'technology', 'tools', ...stackKeywords()], run: () => go('stack') },
      { id: 'match', label: 'Check a job description', hint: 'FIT', group: 'NAVIGATE', keywords: ['job', 'match', 'fit', 'recruiter', 'hire', 'jd', 'role'], run: () => router.push('/match') },
      { id: 'inside', label: 'Inside Ajai’s AI', hint: 'TRACE', group: 'NAVIGATE', keywords: ['break', 'attack', 'assistant', 'bot', 'prompt injection', 'red team', 'how it works'], run: () => router.push('/ai') },
      { id: 'tour', label: 'Take the tour', hint: '1 MIN', group: 'NAVIGATE', keywords: ['guide', 'start', 'quick', 'overview'], run: startTour },
      { id: 'evals', label: 'Search evals', hint: 'TESTS', group: 'NAVIGATE', keywords: ['evaluation', 'accuracy', 'quality', 'benchmark'], run: () => router.push('/evals') },
      { id: 'contact', label: 'Contact', hint: 'C', group: 'NAVIGATE', keywords: ['email', 'hire', 'message'], run: () => go('contact') },
      { id: 'resume', label: 'Resume', hint: 'R · PDF', group: 'LINKS', keywords: ['cv', 'download'], run: () => openExternal(external.resume) },
      { id: 'github', label: 'GitHub', hint: 'G ↗', group: 'LINKS', keywords: ['code', 'repo', 'source'], run: () => openExternal(external.github) },
      { id: 'linkedin', label: 'LinkedIn', hint: '↗', group: 'LINKS', keywords: ['profile', 'social'], run: () => openExternal(external.linkedin) },
    ]
  }, [go, router])

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (palette) setPalette(false)
        if (help) setHelp(false)
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setHelp(false)
        setPalette(p => !p)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTypingTarget(e.target)) return
      if (palette || document.querySelector('dialog[open]')) return
      if (help) {
        if (e.key === '?') setHelp(false)
        return
      }
      switch (e.key.toLowerCase()) {
        case '/':
          e.preventDefault()
          setPalette(true)
          break
        case '?':
          setHelp(true)
          break
        case 'w': go('work'); break
        case 'a': go('about'); break
        case 's': go('stack'); break
        case 'c': go('contact'); break
        case 'r': openExternal(external.resume); break
        case 'g': openExternal(external.github); break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [palette, help, go])

  const items: DockItemData[] = [
    ...sections.map(s => ({
      icon: ICONS[s.key],
      label: s.label,
      shortcut: s.shortcut,
      active: spot === s.key,
      onClick: () => go(s.key),
    })),
    {
      icon: <FileText size={18} strokeWidth={1.6} />,
      label: 'Resume',
      shortcut: 'R',
      cursor: 'resume',
      onClick: () => openExternal(external.resume),
    },
  ]

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[11000] focus:px-4 focus:py-3"
        style={{ ...mono, fontSize: 11, letterSpacing: '0.18em', background: '#050505', color: '#F4F1EA', border: '1px solid #F4F1EA' }}
      >
        SKIP TO CONTENT
      </a>
      <Cursor />
      <div>
        <Glass className="!fixed right-[5vw] top-[22px] z-[900] rounded-full">
          <button
            type="button"
            onClick={() => setPalette(true)}
            aria-keyshortcuts="Control+K Meta+K"
            className="min-h-[44px] rounded-full bg-transparent px-5 text-[14px] text-[#F4F1EA]"
          >
            Search <span className="ml-1 hidden text-[rgba(244,241,234,0.72)] md:inline">{mac ? '⌘K' : 'Ctrl K'}</span>
          </button>
        </Glass>
        <Dock
          items={items}
          secondary={{ href: external.github, label: 'GitHub', icon: <Github size={18} strokeWidth={1.8} />, cursor: 'github', shortcut: 'G' }}
        />
      </div>
      {paletteLoaded && <CommandPalette open={palette} onClose={() => setPalette(false)} commands={commands} />}
      <ShortcutsDialog open={help} onClose={() => setHelp(false)} />
    </>
  )
}

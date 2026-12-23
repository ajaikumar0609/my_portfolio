'use client'

import { ArrowUp, Maximize2, Minimize2, Plus, Square, X } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig, useDragControls } from 'motion/react'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import Glass from '@/components/ui/Glass'
import { citedIn, LIMITS, parseLine, tidy } from '@/lib/assistant/protocol'
import Message from './Message'
import * as fx from './motion'
import OrbitalCore from './OrbitalCore'
import { INTERVIEW, TOPICS, TOPIC_QUESTIONS } from './prompts'
import { useAssistant, type Link } from './useAssistant'
import Welcome from './Welcome'

// Ajai's AI: a launcher, a panel beside the page, and a full-width view for longer technical conversations.
// A model writes the answers on the server from Ajai's notes and cites them. If none can be reached, the notes
// are quoted instead and the panel says so.

const STATUS: Record<Link, string> = { connecting: 'Connecting', online: 'Online', offline: 'Notes only', busy: 'Busy', unavailable: 'Temporarily unavailable' }

/** True on phone-sized screens, where the panel covers the page. */
function usePhone() {
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    const q = window.matchMedia('(max-width: 767px)')
    const update = () => setPhone(q.matches)
    update()
    q.addEventListener('change', update)
    return () => q.removeEventListener('change', update)
  }, [])
  return phone
}

export default function Assistant() {
  const path = usePathname()
  const phone = usePhone()
  const drag = useDragControls()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState('')
  const [said, setSaid] = useState('')
  const { log, link, busy, send, regenerate, stop, reset, vote } = useAssistant(path, open)
  const wide = expanded && !phone
  const panel = useRef<HTMLElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const spoken = useRef(0)

  const close = () => {
    setOpen(false)
    setExpanded(false)
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'j' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return
      e.preventDefault()
      setOpen(true)
      input.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    stick.current = true
    const id = requestAnimationFrame(() => {
      if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
      // Focusing the input on a phone would cover the welcome with the keyboard.
      const target = window.innerWidth < 768 ? panel.current : input.current
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [open])

  useEffect(() => {
    if (stick.current && scroller.current && log.length) scroller.current.scrollTop = scroller.current.scrollHeight
    const last = log.at(-1)
    // Screen readers hear each finished answer once, not every fragment.
    if (last?.phase === 'done' && last.id > spoken.current) {
      if (spoken.current || open) setSaid(tidy(last.answer).split('\n').map(l => parseLine(l).map(p => ('cite' in p ? '' : p.text)).join('')).join(' ') + ` ${citedIn(last.answer).length} sources.`)
      spoken.current = last.id
    }
  }, [log, open])

  // The text reflows when the panel changes width, so return to the latest answer once it has settled.
  useEffect(() => {
    const t = setTimeout(() => {
      if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
    }, 380)
    return () => clearTimeout(t)
  }, [wide])

  // Keeps the input above the on-screen keyboard.
  useEffect(() => {
    const view = window.visualViewport
    if (!open || !phone || !view) return
    const fit = () => {
      panel.current?.style.setProperty('height', `${view.height}px`)
      panel.current?.style.setProperty('top', `${view.offsetTop}px`)
    }
    const el = panel.current
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
      el?.style.removeProperty('height')
      el?.style.removeProperty('top')
    }
  }, [open, phone])

  const ask = (question: string, notes?: string[]) => {
    stick.current = true
    setDraft('')
    send(question, notes)
  }
  // When the panel covers the page, following a link has to reveal it.
  const leave = () => {
    if (phone) setOpen(false)
    setExpanded(false)
  }
  const icon = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ai-dim)] hover:bg-[var(--ai-raised)] hover:text-[var(--ai-text)]'

  return (
    <MotionConfig reducedMotion="user">
      <div className="sr-only" role="status" aria-live="polite">{said}</div>
      {!open && (
        <motion.div {...fx.launcher} className="fixed bottom-[calc(96px+env(safe-area-inset-bottom))] right-[4vw] z-[890] lg:bottom-[22px] lg:right-[2.4vw]">
          <div className="ai-launcher">
            <Glass className="rounded-full">
              <button ref={opener} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-keyshortcuts="Meta+J Control+J" className="flex min-h-[52px] items-center gap-3 rounded-full bg-transparent px-3 text-[15px] font-medium text-[#F4F1EA] md:pr-5">
                <OrbitalCore size={28} busy={busy} /> <span className="sr-only md:not-sr-only">Curious about Ajai?</span>
              </button>
            </Glass>
          </div>
        </motion.div>
      )}
      <AnimatePresence>
        {open && (
          <motion.section
            ref={panel}
            role="dialog"
            aria-label="Ajai's AI"
            aria-modal={wide || phone || undefined}
            tabIndex={-1}
            data-lenis-prevent
            {...fx.panel}
            drag={phone ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, i) => (i.offset.y > 120 || i.velocity.y > 600) && close()}
            onKeyDown={e => {
              // The site's single-letter shortcuts must not fire from inside the panel.
              if (!e.metaKey && !e.ctrlKey) e.stopPropagation()
              if (e.key === 'Escape') return close()
              if (e.key !== 'Tab' || !(wide || phone)) return
              const all = [...panel.current!.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], textarea, [tabindex="0"]')]
              const edge = e.shiftKey ? all[0] : all.at(-1)
              if (document.activeElement !== edge && document.activeElement !== panel.current) return
              if (document.activeElement === panel.current && !e.shiftKey) return
              e.preventDefault()
              ;(e.shiftKey ? all.at(-1) : all[0])?.focus()
            }}
            className={`ai ai-panel fixed inset-x-0 top-0 z-[950] flex h-dvh origin-bottom-right flex-col bg-[var(--ai-surface)] outline-none focus-visible:!outline-none md:inset-y-3 md:left-auto md:right-3 md:h-auto md:rounded-[28px] md:shadow-[0_24px_80px_rgba(0,0,0,0.6)] ${wide ? 'md:w-[calc(100vw-24px)]' : 'md:w-[430px]'}`}
          >
            <header onPointerDown={e => phone && !(e.target as Element).closest('button') && drag.start(e)} className="flex items-center gap-3 px-5 pb-3 pt-[max(16px,env(safe-area-inset-top))] [touch-action:none] md:[touch-action:auto]">
              <OrbitalCore size={38} busy={busy} />
              <div className="min-w-0 flex-1">
                <h2 className="m-0 text-[18px] font-semibold leading-tight tracking-[-0.01em]">Ajai&apos;s AI</h2>
                <p className="m-0 mt-0.5 flex items-center gap-2 font-mono text-[12px] text-[var(--ai-dim)]">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${link === 'online' ? 'bg-[var(--ai-accent)]' : link === 'busy' || link === 'unavailable' ? 'bg-[#ffb454]' : 'bg-[var(--ai-dim)]'}`} />
                  {busy ? 'Thinking' : STATUS[link]}
                </p>
              </div>
              {log.length > 0 && <button type="button" onClick={() => { reset(); input.current?.focus() }} aria-label="New conversation" title="New conversation" className={icon}><Plus size={19} /></button>}
              {!phone && <button type="button" onClick={() => setExpanded(v => !v)} aria-label={expanded ? 'Shrink to side panel' : 'Expand'} title={expanded ? 'Shrink' : 'Expand'} className={icon}>{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>}
              <button type="button" onClick={close} aria-label="Close" className={icon}><X size={19} /></button>
            </header>

            <div className="flex min-h-0 flex-1">
              {wide && (
                <motion.nav {...fx.fade} aria-label="Topics" className="hidden w-[270px] shrink-0 flex-col gap-1 overflow-y-auto px-4 pt-4 lg:flex">
                  {TOPICS.map(t => (
                    <button key={t.label} type="button" disabled={busy} onClick={() => ask(TOPIC_QUESTIONS[t.label], t.notes)} className="min-h-[48px] rounded-xl px-3 text-left text-[20px] font-semibold tracking-[-0.01em] hover:bg-[var(--ai-raised)] disabled:opacity-50">{t.label}</button>
                  ))}
                  <p className="m-0 mt-6 px-3 text-[14px] text-[var(--ai-dim)]">Interview questions</p>
                  {INTERVIEW.map(q => (
                    <button key={q.label} type="button" disabled={busy} onClick={() => ask(q.label, q.notes)} className="rounded-xl px-3 py-2 text-left text-[14px] leading-[1.4] text-[var(--ai-dim)] hover:bg-[var(--ai-raised)] hover:text-[var(--ai-text)] disabled:opacity-50">{q.label}</button>
                  ))}
                </motion.nav>
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <div
                  ref={scroller}
                  tabIndex={0}
                  role="region"
                  aria-label="Conversation"
                  aria-busy={busy}
                  onScroll={e => {
                    const el = e.currentTarget
                    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60
                  }}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 text-[15px] leading-[1.6]"
                >
                  <div className={wide ? 'mx-auto max-w-[760px] text-[16px]' : ''}>
                    {log.length === 0 && <Welcome path={path} offline={link === 'offline'} wide={wide} onLeave={leave} onAsk={p => ask(p.label, p.notes)} />}
                    {log.map((e, i) => (
                      <Message key={e.id} exchange={e} last={i === log.length - 1} path={path} onLeave={leave} onRegenerate={() => { stick.current = true; regenerate() }} onVote={v => vote(e, v)} />
                    ))}
                  </div>
                </div>
                <form
                  onSubmit={e => {
                    e.preventDefault()
                    if (busy) stop()
                    else ask(draft)
                  }}
                  className={`w-full px-3 pb-[max(12px,env(safe-area-inset-bottom))] ${wide ? 'mx-auto max-w-[800px]' : ''}`}
                >
                  <div className="flex items-end gap-2 rounded-[24px] border border-[var(--ai-line)] bg-[var(--ai-raised)] p-1.5 pl-4 transition-colors focus-within:border-[var(--ai-accent)]">
                    <textarea
                      ref={input}
                      value={draft}
                      rows={1}
                      maxLength={LIMITS.question}
                      aria-label="Ask Ajai's AI"
                      placeholder={log.length ? 'Ask a follow-up' : 'Ask me anything about Ajai'}
                      onChange={e => setDraft(e.target.value)}
                      onKeyDown={e => {
                        if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
                        e.preventDefault()
                        if (!busy) ask(draft)
                      }}
                      className="max-h-[140px] min-h-[44px] flex-1 resize-none bg-transparent py-[11px] text-[16px] leading-[22px] text-[var(--ai-text)] outline-none [field-sizing:content] placeholder:text-[var(--ai-dim)]"
                    />
                    <button type="submit" disabled={!busy && !draft.trim()} aria-label={busy ? 'Stop' : 'Send'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ai-accent)] text-[#050505] disabled:bg-[var(--ai-line)] disabled:text-[var(--ai-dim)]">
                      {busy ? <Square size={14} fill="currentColor" /> : <ArrowUp size={19} />}
                    </button>
                  </div>
                  <p className="m-0 px-3 pt-2 text-[12px] leading-[1.4] text-[var(--ai-dim)]">
                    {link === 'offline' ? 'Answers are quoted from written notes.' : 'AI can make mistakes. Questions go to Groq or OpenRouter, so leave out private details.'}
                  </p>
                </form>
              </div>
            </div>
            <span className="ai-edge hidden md:block" aria-hidden="true" />
          </motion.section>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

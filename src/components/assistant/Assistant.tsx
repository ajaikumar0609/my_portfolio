'use client'

import { ArrowUp, ChevronLeft, ChevronRight, Plus, Sparkles, Square, Type, X } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig, useDragControls } from 'motion/react'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import Glass from '@/components/ui/Glass'
import { ask as search } from '@/lib/retrieval'
import { useReduced } from '@/lib/useReduced'
import { citedIn, grounded, LIMITS, parseLine } from '@/lib/assistant/protocol'
import Message from './Message'
import * as fx from './motion'
import { capturePage, type Snapshot } from './capture'
import { ASK, type AskDetail } from './open'
import { formFor } from './forms'
import LightStage from './LightStage'
import { noteById, topicPrompt } from './prompts'
import Spark from './Spark'
import { useAssistant, type Link } from './useAssistant'
import Welcome from './Welcome'

// Ajai's AI. Opening it turns the page into light, and the light becomes whatever is being talked about.
// It shows one answer at a time; earlier answers are a step back. A model writes the answers on the server from
// Ajai's notes and cites them. If none can be reached, the notes are quoted instead and it says so.
// "Just text", or a browser without WebGL, leaves the light out and keeps everything else.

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
  const [plain, setPlain] = useState(false)
  const [broken, setBroken] = useState(false)
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [origin, setOrigin] = useState({ x: 0, y: 0 })
  const [draft, setDraft] = useState('')
  const [said, setSaid] = useState('')
  const { log, link, busy, send, regenerate, stop, reset, vote } = useAssistant(path, open)
  const panel = useRef<HTMLElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const spoken = useRef(0)
  const reduced = useReduced()
  /** How many answers back the visitor is looking. */
  const [back, setBack] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const index = Math.max(0, log.length - 1 - back)
  const shown = log.at(index)
  const cited = shown ? citedIn(shown.answer) : []
  const active = note && cited.includes(note) ? note : null
  const lit = !plain && !broken
  // The shape follows the notes the answer cites. Until it cites one, the light is a disc the notes fall into.
  const groups = cited.map(id => noteById(id).group)
  const waiting = shown && shown.phase !== 'done' && !cited.length
  const shape = waiting ? 'disc' : formFor(groups)
  const lean = useMemo(() => (draft.trim().length > 3 ? (search(draft).hits[0]?.passage.group ?? null) : null), [draft])
  const step = (by: number) => {
    setBack(b => Math.min(log.length - 1, Math.max(0, b - by)))
    setNote(null)
    stick.current = false
    scroller.current?.scrollTo({ top: 0 })
  }

  const show = (from?: DOMRect) => {
    const r = from ?? opener.current?.getBoundingClientRect()
    setOrigin(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 })
    let text = false
    try {
      text = localStorage.getItem('ajai-ai-text') === '1'
    } catch {}
    setPlain(text)
    if (!text && !reduced) setSnapshot(capturePage(window.innerWidth < 768 ? 26000 : 60000))
    setOpen(true)
  }
  const latestShow = useRef(show)
  useEffect(() => {
    latestShow.current = show
  })
  const togglePlain = () => {
    setPlain(!plain)
    setSnapshot(null)
    try {
      localStorage.setItem('ajai-ai-text', plain ? '0' : '1')
    } catch {}
  }

  // The home page opens with its own question box, so the launcher waits until that has scrolled away.
  const [atTop, setAtTop] = useState(true)
  useEffect(() => {
    const update = () => setAtTop(window.scrollY < window.innerHeight * 0.6)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [path])

  const close = () => {
    setOpen(false)
    setSnapshot(null)
    requestAnimationFrame(() => (opener.current ?? document.getElementById('ask'))?.focus({ preventScroll: true }))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'j' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return
      e.preventDefault()
      if (input.current) input.current.focus({ preventScroll: true })
      else latestShow.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    stick.current = true
    const id = requestAnimationFrame(() => {
      // Focusing the input on a phone would cover the welcome with the keyboard.
      const target = window.innerWidth < 768 ? panel.current : input.current
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [open])

  useEffect(() => {
    const last = log.at(-1)
    // Follow the words while they arrive, then return to the start of the answer to read it.
    if (stick.current && scroller.current && last) scroller.current.scrollTop = last.phase === 'done' ? 0 : scroller.current.scrollHeight
    if (last?.phase === 'done') stick.current = false
    // Screen readers hear each finished answer once, not every fragment.
    if (last?.phase === 'done' && last.id > spoken.current) {
      if (spoken.current || open) setSaid(grounded(last.answer).split('\n').map(l => parseLine(l).map(p => ('cite' in p ? '' : p.text)).join('')).join(' ') + ` ${citedIn(last.answer).length} sources.`)
      spoken.current = last.id
    }
  }, [log, open])

  // Bring the sentence and its source into view together.
  useEffect(() => {
    if (!note) return
    const box = scroller.current
    const line = box?.querySelector(`[data-cite="${note}"]`)?.closest('p')
    if (box && line) box.scrollTo({ top: box.scrollTop + line.getBoundingClientRect().top - box.getBoundingClientRect().top - 18, behavior: reduced ? 'auto' : 'smooth' })
  }, [note, reduced])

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
    setBack(0)
    setNote(null)
    setDraft('')
    send(question, notes)
  }
  // The home page's own question box opens the light with the question already asked.
  const latestAsk = useRef(ask)
  useEffect(() => {
    latestAsk.current = ask
  })
  useEffect(() => {
    const onAsk = (e: Event) => {
      const { question, from } = (e as CustomEvent<AskDetail>).detail
      latestShow.current(from)
      if (question) latestAsk.current(question)
    }
    window.addEventListener(ASK, onAsk)
    return () => window.removeEventListener(ASK, onAsk)
  }, [])
  // The page's own light rests while this one is showing.
  useEffect(() => {
    document.documentElement.classList.toggle('ai-open', open)
    window.dispatchEvent(new Event('ai-open'))
  }, [open])
  // It covers the page, so following a link has to reveal it.
  const leave = () => {
    setOpen(false)
    setSnapshot(null)
  }
  const icon = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ai-dim)] hover:bg-[var(--ai-raised)] hover:text-[var(--ai-text)]'

  return (
    <MotionConfig reducedMotion="user">
      <div className="sr-only" role="status" aria-live="polite">{said}</div>
      {!open && !(path === '/' && atTop) && (
        <motion.div {...fx.launcher} className="fixed bottom-[calc(96px+env(safe-area-inset-bottom))] right-[4vw] z-[890] lg:bottom-[22px] lg:right-[2.4vw]">
          <div className="ai-launcher">
            <Glass className="rounded-full">
              <button ref={opener} type="button" onClick={() => show()} aria-haspopup="dialog" aria-keyshortcuts="Meta+J Control+J" className="flex min-h-[52px] items-center gap-3 rounded-full bg-transparent px-3 text-[15px] font-medium text-[#F4F1EA] md:pr-5">
                <Spark busy={busy} /> <span className="sr-only md:not-sr-only">Curious about Ajai?</span>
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
            aria-modal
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
              if (e.key !== 'Tab') return
              const all = [...panel.current!.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], textarea, [tabindex="0"]')]
              const edge = e.shiftKey ? all[0] : all.at(-1)
              if (document.activeElement !== edge && document.activeElement !== panel.current) return
              if (document.activeElement === panel.current && !e.shiftKey) return
              e.preventDefault()
              ;(e.shiftKey ? all.at(-1) : all[0])?.focus()
            }}
            className="ai ai-panel fixed inset-x-0 top-0 z-[950] flex h-dvh flex-col outline-none focus-visible:!outline-none"
          >
            <div aria-hidden="true" className={`absolute inset-0 bg-[#050604] ${snapshot ? 'ai-dusk' : ''}`} />
            {lit && (
              <LightStage
                shape={shape}
                lean={!shown ? lean : null}
                sent={shown?.sent ?? null}
                busy={busy}
                idle={!shown}
                snapshot={snapshot}
                origin={origin}
                reduced={reduced}
                onTopic={g => { const p = topicPrompt(g); ask(p.label, p.notes) }}
                onFail={() => setBroken(true)}
              />
            )}
            {lit && shown && <div aria-hidden="true" className="ai-shade pointer-events-none absolute inset-0" />}
            <header onPointerDown={e => phone && !(e.target as Element).closest('button') && drag.start(e)} className="relative flex items-center gap-1 px-5 pb-1 md:px-[max(28px,3vw)] pt-[max(14px,env(safe-area-inset-top))] [touch-action:none] md:[touch-action:auto]">
              <div className="min-w-0 flex-1">
                <h2 className="m-0 whitespace-nowrap text-[17px] font-semibold leading-tight tracking-[-0.01em]">Ajai&apos;s AI</h2>
                <p className="m-0 mt-0.5 flex items-center gap-2 text-[14px] text-[var(--ai-dim)]">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${link === 'online' ? 'bg-[var(--ai-accent)]' : link === 'busy' || link === 'unavailable' ? 'bg-[#ffb454]' : 'bg-[var(--ai-dim)]'}`} />
                  {busy ? 'Thinking' : STATUS[link]}
                </p>
              </div>
              {log.length > 1 && (
                <div className="flex items-center" role="group" aria-label="Earlier answers">
                  <button type="button" disabled={!index || busy} onClick={() => step(-1)} aria-label="Previous answer" className={`${icon} disabled:opacity-30`}><ChevronLeft size={19} /></button>
                  <span className="text-[14px] tabular-nums text-[var(--ai-dim)]">{index + 1}<span className="hidden md:inline"> of </span><span className="md:hidden">/</span>{log.length}</span>
                  <button type="button" disabled={index === log.length - 1 || busy} onClick={() => step(1)} aria-label="Next answer" className={`${icon} disabled:opacity-30`}><ChevronRight size={19} /></button>
                </div>
              )}
              {log.length > 0 && <button type="button" onClick={() => { reset(); setBack(0); setNote(null); input.current?.focus() }} aria-label="New conversation" title="New conversation" className={icon}><Plus size={19} /></button>}
              {!broken && <button type="button" onClick={togglePlain} className="flex min-h-[44px] min-w-[40px] items-center justify-center whitespace-nowrap rounded-full text-[14px] font-medium text-[var(--ai-dim)] hover:text-[var(--ai-text)] md:px-3"><span className="sr-only md:not-sr-only">{plain ? 'Show the light' : 'Just text'}</span><span className="md:hidden" aria-hidden="true">{plain ? <Sparkles size={18} /> : <Type size={18} />}</span></button>}
              <button type="button" onClick={close} aria-label="Close" className={icon}><X size={19} /></button>
            </header>

            <div className={`pointer-events-none relative flex min-h-0 flex-1 flex-col ${shown ? `px-5 md:px-0 ${lit ? 'pt-[36dvh] md:ml-[6vw] md:w-[min(43vw,680px)] md:pt-0' : 'md:mx-auto md:w-[min(88vw,760px)]'}` : `items-center px-5 text-center ${lit ? 'justify-end' : 'justify-center'}`}`}>
              {shown && (
                <div
                  ref={scroller}
                  tabIndex={0}
                  role="region"
                  aria-label="Conversation"
                  aria-busy={busy}
                  onScroll={e => {
                    const el = e.currentTarget
                    if (busy) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60
                  }}
                  className="ai-scroll pointer-events-auto min-h-0 flex-1 overflow-y-auto overscroll-contain pr-3 pt-3 text-[16px] leading-[1.6] md:text-[18px]"
                >
                  <div className="flex min-h-full flex-col md:justify-center">
                    <Message key={shown.id} exchange={shown} asked={log.map(e => e.question)} busy={busy} last={index === log.length - 1} active={active} open={note} onNote={setNote} onLeave={leave} onAsk={p => ask(p.label, p.notes)} onRegenerate={() => { stick.current = true; setNote(null); regenerate() }} onVote={v => vote(shown, v)} />
                  </div>
                </div>
              )}
              <div className={`pointer-events-auto w-full ${shown ? '' : 'max-w-[1080px]'}`}>
                <form
                  onSubmit={e => {
                    e.preventDefault()
                    if (busy) stop()
                    else ask(draft)
                  }}
                  className={`w-full ${shown ? 'pb-[max(18px,env(safe-area-inset-bottom))]' : 'pb-3'}`}
                >
                  <div className={`flex items-end gap-2 pt-2 ${shown ? 'border-t' : 'border-b-2 pb-2'} border-[rgba(244,241,234,0.4)] transition-colors focus-within:border-[var(--ai-accent)]`}>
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
                      className={`max-h-[140px] min-h-[44px] flex-1 resize-none bg-transparent text-[var(--ai-text)] outline-none [field-sizing:content] placeholder:text-[var(--ai-dim)] ${shown ? 'py-[9px] text-[20px] leading-[26px]' : 'py-2 text-[clamp(23px,3.1vw,44px)] font-semibold leading-[1.2] tracking-[-0.03em]'}`}
                    />
                    <button type="submit" disabled={!busy && !draft.trim()} aria-label={busy ? 'Stop' : 'Send'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ai-accent)] text-[#050505] disabled:bg-transparent disabled:text-[var(--ai-dim)]">
                      {busy ? <Square size={14} fill="currentColor" /> : <ArrowUp size={19} />}
                    </button>
                  </div>
                  {link === 'offline' && <p className="m-0 pt-1.5 text-[13px] leading-[1.4] text-[var(--ai-dim)]">Answers are quoted from written notes.</p>}
                </form>
                {!shown && <div className="pb-[max(20px,env(safe-area-inset-bottom))]"><Welcome path={path} onLeave={leave} onAsk={p => ask(p.label, p.notes)} /></div>}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

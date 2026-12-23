'use client'

import { ArrowLeft, ArrowRight, Pause, Play, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useReduced } from '@/lib/useReduced'

// One minute through the strongest evidence. It moves the page; the card says why this part matters.
const STOPS = [
  { href: '/work/uzhavan#guard', title: 'An AI that refuses to guess', text: 'A model once invented a pesticide dose. This guard blocks any dose the evidence does not contain. Try to beat it.' },
  { href: '/work/uzhavan#leaf', title: 'A perfect score that was wrong', text: 'My leaf model was perfect on familiar photos and failed in another region. I kept it switched off.' },
  { href: '/work/neuro#leak', title: 'The leak in a public dataset', text: '67% of the test images had a near-copy in the training data. I rebuilt the split and ran everything again.' },
  { href: '/work/yamini#segmentation', title: 'Real software for a client', text: 'Phones report noisy GPS. My algorithm turns it into a clean route with real stops.' },
  { href: '/match', title: 'Now check your own job', text: 'Paste a job description. You will see what I can prove, and what I can’t.' },
]
const SECONDS = 12

export const startTour = () => window.dispatchEvent(new Event('tour'))

export default function Tour() {
  const router = useRouter()
  const path = usePathname()
  const reduced = useReduced()
  const [at, setAt] = useState<number | null>(null)
  const [playing, setPlaying] = useState(true)
  const [held, setHeld] = useState(false)
  const card = useRef<HTMLElement>(null)
  const running = at !== null && playing && !held && !reduced && at < STOPS.length - 1

  const go = useCallback((i: number) => {
    setAt(i)
    router.push(STOPS[i].href)
  }, [router])

  useEffect(() => {
    const begin = () => {
      setPlaying(true)
      go(0)
      setTimeout(() => card.current?.focus({ preventScroll: true }), 80)
    }
    window.addEventListener('tour', begin)
    return () => window.removeEventListener('tour', begin)
  }, [go])

  // Leaving for a page that is not this stop ends the tour.
  const here = at === null ? null : STOPS[at].href.split('#')[0]
  const arrived = useRef(false)
  useEffect(() => { arrived.current = false }, [at])
  useEffect(() => {
    if (path === here) arrived.current = true
    else if (arrived.current) setAt(null)
  }, [path, here])

  // Images and demos above a stop can load late and push it down, so line it up again unless the visitor has scrolled.
  useEffect(() => {
    const id = at === null || path !== here ? '' : STOPS[at].href.split('#')[1]
    if (!id) return
    const align = () => {
      const el = document.getElementById(id)
      if (el && Math.abs(el.getBoundingClientRect().top) > 40) el.scrollIntoView({ block: 'start' })
    }
    const timers = [400, 900, 1600, 2600].map(ms => setTimeout(align, ms))
    const stop = () => timers.forEach(clearTimeout)
    const events = ['wheel', 'touchmove', 'keydown'] as const
    events.forEach(e => window.addEventListener(e, stop, { passive: true }))
    return () => {
      stop()
      events.forEach(e => window.removeEventListener(e, stop))
    }
  }, [at, path, here])

  return (
    <AnimatePresence>
      {at !== null && (
        <motion.aside
          ref={card}
          tabIndex={-1}
          aria-label="Guided tour"
          initial={reduced ? false : { opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduced ? 0 : 20 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          onPointerEnter={e => e.pointerType === 'mouse' && setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onKeyDown={e => e.key === 'Escape' && setAt(null)}
          className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-[4vw] z-[895] w-[min(92vw,400px)] overflow-hidden rounded-[24px] border border-[#30332D] bg-[#10110F] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.6)] outline-none focus-visible:!outline-none lg:bottom-[24px] lg:left-[2.4vw]"
        >
          <div className="flex items-start justify-between gap-3">
            <div aria-live="polite">
              <h2 className="m-0 text-[20px] font-semibold leading-[1.2] tracking-[-0.015em] text-[#F4F1EA]"><span className="sr-only">Stop {at + 1} of {STOPS.length}: </span>{STOPS[at].title}</h2>
              <p className="m-0 mt-2 text-[15px] leading-[1.5] text-[rgba(244,241,234,0.85)]">{STOPS[at].text}</p>
            </div>
            <button type="button" onClick={() => setAt(null)} aria-label="End the tour" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#F4F1EA] hover:bg-[#191B18]"><X size={18} /></button>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex flex-1 gap-1.5" aria-hidden="true">
              {STOPS.map((stop, i) => (
                <span key={stop.href} className="h-[3px] flex-1 overflow-hidden rounded-full bg-[rgba(244,241,234,0.2)]">
                  <span
                    key={`${at}-${i}`}
                    className={`block h-full origin-left bg-[#B8FF3D] ${i === at && !reduced && i < STOPS.length - 1 ? 'tour-fill' : ''}`}
                    style={{ transform: i > at ? 'scaleX(0)' : undefined, animationDuration: `${SECONDS}s`, animationPlayState: running ? 'running' : 'paused' }}
                    onAnimationEnd={() => i === at && go(at + 1)}
                  />
                </span>
              ))}
            </div>
            {!reduced && at < STOPS.length - 1 && <button type="button" onClick={() => setPlaying(p => !p)} aria-label={playing ? 'Pause' : 'Play'} className="flex h-11 w-11 items-center justify-center rounded-full text-[#F4F1EA] hover:bg-[#191B18]">{playing ? <Pause size={16} /> : <Play size={16} />}</button>}
            <button type="button" disabled={!at} onClick={() => go(at - 1)} aria-label="Previous stop" className="flex h-11 w-11 items-center justify-center rounded-full text-[#F4F1EA] hover:bg-[#191B18] disabled:opacity-35"><ArrowLeft size={18} /></button>
            <button type="button" onClick={() => (at < STOPS.length - 1 ? go(at + 1) : setAt(null))} aria-label={at < STOPS.length - 1 ? 'Next stop' : 'Finish the tour'} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F1EA] text-[#050505]"><ArrowRight size={18} /></button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

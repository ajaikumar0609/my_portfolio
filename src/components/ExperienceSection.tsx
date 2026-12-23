'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import LiquidYears from '@/components/experience/LiquidYears'
import { experience, type Experience } from '@/data/content'
import { getLenis } from '@/lib/system'
import { useReduced } from '@/lib/useReduced'

const N = experience.length
const LABELS = experience.map(e => e.year)

function Details({ e }: { e: Experience }) {
  return (
    <div className="grid gap-4 md:grid-cols-[1.1fr_1fr] md:gap-14">
      <div>
        <h3 className="m-0 text-[clamp(1.5rem,3vw,2.9rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-[#F4F1EA]">{e.role}</h3>
        <p className="m-0 mt-2 text-[17px] text-[rgba(244,241,234,0.88)]">{e.org}</p>
        <p className="m-0 mt-1 text-[15px] text-[rgba(244,241,234,0.7)]">{e.period}</p>
      </div>
      <ul className="m-0 list-none p-0 text-[15px] leading-[1.5] text-[rgba(244,241,234,0.88)] md:text-[17px]">
        {e.bullets.map(b => <li key={b} className="mb-2">{b}</li>)}
      </ul>
    </div>
  )
}

// A pinned scene: scrolling melts one year into the next. Without WebGL, or with reduced motion, it is a plain list.
export default function ExperienceSection() {
  const reduced = useReduced()
  const section = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const [active, setActive] = useState(0)
  const [able, setAble] = useState(false)
  const [ready, setReady] = useState(false)
  const pinned = able && !reduced
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const id = requestAnimationFrame(() => setAble(!!document.createElement('canvas').getContext('webgl2')))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    if (!pinned) return
    const update = () => {
      const el = section.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const t = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight))) * (N - 1)
      const i = Math.min(N - 2, Math.floor(t))
      // Each year holds still for a while before it starts to melt.
      const m = Math.min(1, Math.max(0, (t - i - 0.22) / 0.56))
      progress.current = i + m * m * (3 - 2 * m)
      setActive(Math.round(progress.current))
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [pinned])

  const go = (i: number) => {
    const el = section.current
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY + (i / (N - 1)) * (el.offsetHeight - window.innerHeight)
    const lenis = getLenis()
    if (lenis) lenis.scrollTo(y, { duration: 1.4 })
    else window.scrollTo({ top: y })
  }

  if (!pinned)
    return (
      <section id="experience" data-nav="about" aria-labelledby="exp-h" className="px-[6vw] py-[10svh] md:px-[7vw]">
        <h2 id="exp-h" className="m-0 text-[clamp(2.4rem,6vw,5.6rem)] font-semibold leading-[0.95] tracking-[-0.035em]">Experience</h2>
        <ol className="m-0 mt-10 list-none p-0">
          {experience.map(e => (
            <li key={e.id} className="py-10" style={{ borderTop: '1px solid var(--border)' }}>
              <p className="m-0 mb-5 text-[clamp(4rem,14vw,9rem)] font-bold leading-[0.85] tracking-[-0.05em] text-[#F4F1EA]">{e.year}</p>
              <Details e={e} />
            </li>
          ))}
        </ol>
      </section>
    )

  return (
    <section ref={section} id="experience" data-nav="about" aria-labelledby="exp-h" className="relative h-[460svh]">
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden px-[6vw] pb-[104px] pt-[24px] md:px-[7vw]">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-1 pr-[120px]">
          <h2 id="exp-h" className="m-0 flex min-h-[44px] items-center text-[24px] font-semibold tracking-[-0.02em] text-[#F4F1EA]">Experience</h2>
          <div role="group" aria-label="Jump to a year" className="-ml-3 flex md:ml-0">
            {experience.map((e, i) => (
              <button
                key={e.id}
                type="button"
                onClick={() => go(i)}
                aria-current={i === active ? 'step' : undefined}
                className={`min-h-[44px] bg-transparent px-3 text-[15px] transition-colors ${i === active ? 'text-[#F4F1EA] underline underline-offset-[6px]' : 'text-[rgba(244,241,234,0.66)] hover:text-[#F4F1EA]'}`}
              >
                {e.year}
              </button>
            ))}
          </div>
        </div>

        <div className={`-mx-[6vw] h-[34svh] shrink-0 transition-opacity duration-1000 md:-mx-[7vw] md:h-auto md:min-h-0 md:flex-1 md:shrink ${ready ? 'opacity-100' : 'opacity-0'}`}>
          <LiquidYears labels={LABELS} progress={progress} onReady={onReady} />
        </div>

        <ol className="relative m-0 mt-2 min-h-0 flex-1 list-none p-0 md:h-[190px] md:flex-none">
          {experience.map((e, i) => (
            <li
              key={e.id}
              aria-current={i === active ? 'step' : undefined}
              className="absolute inset-x-0 top-0 transition-[opacity,transform,filter] duration-500"
              style={{ opacity: i === active ? 1 : 0, transform: `translateY(${(i - active) * 28}px)`, filter: i === active ? 'none' : 'blur(8px)' }}
            >
              <Details e={e} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

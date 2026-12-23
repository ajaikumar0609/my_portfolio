'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { startTour } from '@/components/Tour'
import PortraitImage from '@/components/ui/PortraitImage'
import Glass from '@/components/ui/Glass'
import NoteSphere from '@/components/ask/NoteSphere'
import Answer from '@/components/ask/Answer'
import { setAsked } from '@/components/field/Field'
import { SUGGESTIONS } from '@/data/knowledge'
import { ask, type Trace } from '@/lib/retrieval'
import { useReduced } from '@/lib/useReduced'

const LINK = 'inline-flex min-h-[44px] items-center bg-transparent p-0 text-[#F4F1EA] underline decoration-[#B8FF3D] decoration-2 underline-offset-[6px] transition-colors hover:text-[#B8FF3D]'

export default function Hero() {
  const reduced = useReduced()
  const [query, setQuery] = useState('')
  const [trace, setTrace] = useState<Trace | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // The portrait comes apart into the knowledge map while there is an answer to show.
  useEffect(() => {
    setAsked(!!trace)
  }, [trace])
  useEffect(() => () => setAsked(false), [])

  const submit = (q: string) => {
    if (!q.trim()) {
      inputRef.current?.focus()
      return
    }
    setQuery(q)
    setTrace(ask(q))
    window.history.replaceState(null, '', `/?q=${encodeURIComponent(q)}`)
  }
  const clear = () => {
    setQuery('')
    setTrace(null)
    window.history.replaceState(null, '', '/')
    inputRef.current?.focus()
  }

  // A shared link such as /?q=... opens with its answer.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q')?.slice(0, 200)
    if (!q) return
    const id = requestAnimationFrame(() => {
      setQuery(q)
      setTrace(ask(q))
    })
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <section id="hero" data-nav="system" aria-label="Introduction" className="relative w-full overflow-hidden md:min-h-[100svh]">
      {trace && <NoteSphere key={trace.query} trace={trace} reduced={reduced} />}

      <div className="relative z-20 px-[6vw] pt-[84px] md:w-[60vw] md:max-w-[960px] md:pb-[130px] md:pl-[7vw] md:pr-0 md:pt-[clamp(64px,10svh,120px)]">
        <h1
          className="m-0 font-bold leading-[0.84] tracking-[-0.06em] text-[#F4F1EA] transition-[font-size] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ fontSize: trace ? 'clamp(2.2rem, 4vw, 3.6rem)' : 'clamp(5rem, min(13vw, 22svh), 13.5rem)' }}
        >
          <span className={trace ? '' : 'block'}>Ajai </span>
          <span className={trace ? '' : 'block'}>Kumar</span>
        </h1>
        <p className="m-0 mt-5 max-w-[19ch] text-[clamp(1.3rem,2.1vw,2rem)] font-medium leading-[1.2] tracking-[-0.01em] text-[#F4F1EA] md:mt-7 md:max-w-[24ch]">
          AI engineer. I build AI, then try to prove it wrong.
        </p>

        <form
          role="search"
          onSubmit={e => {
            e.preventDefault()
            submit(query)
          }}
          className="mt-7 md:max-w-[560px]"
        >
          <label htmlFor="ask" className="block pl-1 text-[15px] text-[rgba(244,241,234,0.85)]">
            Ask my work a question
          </label>
          <Glass className="mt-2 flex rounded-full p-[6px] ring-1 ring-[rgba(244,241,234,0.3)] focus-within:ring-2 focus-within:ring-[#B8FF3D]">
            <input
              id="ask"
              ref={inputRef}
              value={query}
              maxLength={200}
              autoComplete="off"
              enterKeyHint="search"
              onChange={e => setQuery(e.target.value)}
              placeholder="What did you get wrong?"
              className="min-h-[50px] min-w-0 flex-1 rounded-full bg-transparent px-5 text-[17px] text-[#F4F1EA] outline-none placeholder:text-[rgba(244,241,234,0.66)] focus-visible:outline-none"
            />
            <button type="submit" className="min-h-[50px] shrink-0 rounded-full bg-[#F4F1EA] px-7 text-[16px] font-semibold text-[#050505] transition-transform duration-200 hover:scale-[1.03] active:scale-95">
              Ask
            </button>
          </Glass>
        </form>

        {trace ? (
          <div className="pb-10 md:max-w-[560px] md:pb-0">
            <Answer key={trace.query} trace={trace} onClear={clear} />
          </div>
        ) : (
          <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0 md:max-w-[620px]" aria-label="Example questions">
            {SUGGESTIONS.map(s => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => submit(s)}
                  className="min-h-[44px] rounded-full border border-[rgba(244,241,234,0.24)] bg-[rgba(5,5,5,0.5)] px-4 text-left text-[14px] text-[rgba(244,241,234,0.92)] transition-colors hover:border-[#F4F1EA] hover:bg-[#F4F1EA] hover:text-[#050505]"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
        {!trace && (
          <p className="m-0 mt-5 flex flex-wrap gap-x-7 text-[16px] font-medium">
            <button type="button" onClick={startTour} className={LINK}>Take the one-minute tour</button>
            <Link href="/match" className={LINK}>Hiring? Check your job</Link>
          </p>
        )}
      </div>

      {/* One portrait: beside the text on desktop, under the prompt on phones. */}
      <div
        className={`pointer-events-none z-10 justify-center transition-opacity duration-500 md:absolute md:bottom-0 md:right-[4vw] md:flex ${trace ? 'hidden opacity-0 md:flex' : 'flex opacity-100'}`}
      >
        <PortraitImage field eager sizes="(max-width: 768px) 100vw, 46vw" className="h-[60svh] md:h-[64svh] lg:h-[92svh]" />
      </div>
    </section>
  )
}

'use client'

import { ArrowUp } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { openAssistant } from '@/components/assistant/open'
import { startTour } from '@/components/Tour'
import PortraitImage from '@/components/ui/PortraitImage'
import { person } from '@/data/content'

const LINK = 'inline-flex min-h-[44px] items-center bg-transparent p-0 text-[rgba(244,241,234,0.78)] underline decoration-[rgba(244,241,234,0.3)] underline-offset-[6px] transition-colors hover:text-[#F4F1EA] hover:decoration-[#F4F1EA]'

// The opening stays calm: who he is, what he wants, the work. Asking a question takes the page apart and answers it.
export default function Hero() {
  const [query, setQuery] = useState('')
  const box = useRef<HTMLFormElement>(null)
  const submit = (question: string) => {
    openAssistant({ question: question.trim(), from: box.current?.getBoundingClientRect() })
    setQuery('')
  }

  // A shared link such as /?q=... opens with its answer.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q')?.slice(0, 200).trim()
    if (!q) return
    const id = setTimeout(() => {
      window.history.replaceState(null, '', '/')
      openAssistant({ question: q })
    }, 600)
    return () => clearTimeout(id)
  }, [])

  return (
    <section id="hero" data-nav="system" aria-label="Introduction" className="relative w-full overflow-hidden md:min-h-[100svh]">
      <div data-field="wave" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[56svh] md:bottom-auto md:left-[43vw] md:right-[-14vw] md:top-[14svh] md:h-[66svh]" />

      <div className="relative z-20 px-[6vw] pt-[104px] md:flex md:min-h-[100svh] md:w-[56vw] md:flex-col md:justify-center md:pb-[104px] md:pl-[7vw] md:pr-0 md:pt-[32px]">
        <h1 className="m-0 text-[clamp(3.1rem,6.4vw,6.6rem)] font-semibold leading-[0.96] tracking-[-0.045em] text-[#F4F1EA]">Ajai Kumar</h1>
        <p className="m-0 mt-5 max-w-[25ch] text-[clamp(1.35rem,2.05vw,2.05rem)] font-medium leading-[1.25] tracking-[-0.018em] text-[#F4F1EA]">
          AI engineer. I build AI, then try to prove it wrong.
        </p>
        <p className="m-0 mt-4 max-w-[44ch] text-[17px] leading-[1.55] text-[rgba(244,241,234,0.78)]">
          Final-year Computer Science and AI student in India, looking for an AI/ML internship.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a href="#work" className="inline-flex min-h-[50px] items-center rounded-full bg-[#F4F1EA] px-7 text-[16px] font-semibold text-[#050505] transition-colors hover:bg-white">See my work</a>
          <a href={person.resume} target="_blank" rel="noopener" className="inline-flex min-h-[50px] items-center rounded-full border border-[rgba(244,241,234,0.36)] px-7 text-[16px] font-semibold text-[#F4F1EA] transition-colors hover:border-[#F4F1EA]">Resume</a>
        </div>

        <form
          ref={box}
          role="search"
          onSubmit={e => {
            e.preventDefault()
            submit(query)
          }}
          className="mt-10 flex max-w-[540px] items-center gap-3 border-b border-[rgba(244,241,234,0.4)] transition-colors focus-within:border-[#F4F1EA] md:mt-[6.5svh]"
        >
          <input
            id="ask"
            aria-label="Ask a question about my work"
            value={query}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="search"
            onChange={e => setQuery(e.target.value)}
            placeholder="Ask a question about my work"
            className="min-h-[52px] min-w-0 flex-1 bg-transparent text-[18px] text-[#F4F1EA] outline-none placeholder:text-[rgba(244,241,234,0.72)] focus-visible:outline-none"
          />
          <button type="submit" aria-label="Ask" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#F4F1EA] transition-colors hover:bg-[#F4F1EA] hover:text-[#050505]">
            <ArrowUp size={20} />
          </button>
        </form>
        <p className="m-0 mt-2 flex flex-wrap gap-x-7 text-[15px]">
          <Link href="/match" className={LINK}>Compare with a job description</Link>
          <button type="button" onClick={startTour} className={LINK}>One-minute tour</button>
        </p>
      </div>

      {/* A plain studio portrait: neutral light behind, cropped by the edge of the page. */}
      <div className="pointer-events-none relative z-10 mt-8 flex justify-center md:absolute md:bottom-0 md:right-[7vw] md:mt-0">
        <div aria-hidden="true" className="absolute inset-x-[-45%] bottom-0 top-[-6%]" style={{ background: 'radial-gradient(ellipse 50% 41% at 50% 42%, rgba(196,194,186,0.2), rgba(196,194,186,0.07) 55%, transparent 100%)' }} />
        <PortraitImage eager className="h-[58svh] md:h-[min(80svh,56vw)]" />
        <div aria-hidden="true" className="absolute inset-x-[-45%] bottom-0 h-[24%] bg-gradient-to-t from-[#050505] to-transparent" />
      </div>
    </section>
  )
}

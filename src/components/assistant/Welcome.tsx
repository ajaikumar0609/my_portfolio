'use client'

import Link from 'next/link'
import { useState } from 'react'
import OrbitalCore from './OrbitalCore'
import { INTERVIEW, promptsFor, type Prompt } from './prompts'

const LINK = 'inline-flex min-h-[44px] items-center text-[var(--ai-dim)] hover:text-[var(--ai-text)] hover:underline'

export default function Welcome({ path, offline, wide, onAsk, onLeave }: { path: string; offline: boolean; wide: boolean; onLeave: () => void; onAsk: (p: Prompt) => void }) {
  const [interview, setInterview] = useState(false)
  const list = interview ? INTERVIEW : promptsFor(path)
  return (
    <div className="pb-4 pt-[3vh]">
      <OrbitalCore size={wide ? 96 : 72} />
      <p className={`m-0 mt-6 font-semibold text-[var(--ai-text)] leading-[1.05] tracking-[-0.03em] ${wide ? 'text-[48px]' : 'text-[34px]'}`}>
        {interview ? 'Interview Ajai.' : <>Curious about Ajai?<br />Let&apos;s talk.</>}
      </p>
      <p className="m-0 mt-3 max-w-[44ch] text-[var(--ai-dim)]">
        {interview
          ? 'Questions worth asking him about real work. The answers come from his notes, limits included.'
          : offline
            ? "The AI is offline right now, so I'll quote Ajai's own notes on his projects, decisions, skills and experience."
            : "I'm an AI representing Ajai. Ask about his projects, decisions, skills and experience, in English or Tamil."}
      </p>
      <ul className={`m-0 mt-6 grid list-none gap-2 p-0 ${wide ? 'grid-cols-2' : ''}`}>
        {list.map(p => (
          <li key={p.label}>
            <button type="button" onClick={() => onAsk(p)} className="h-full min-h-[48px] w-full rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-raised)] px-4 py-3 text-left text-[15px] leading-[1.4] text-[var(--ai-text)] hover:border-[var(--ai-accent)]">
              {p.label}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setInterview(v => !v)} className="mt-3 min-h-[44px] bg-transparent p-0 text-[15px] font-medium text-[var(--ai-accent)] hover:underline">
        {interview ? 'Back to suggestions' : 'Hiring? Interview Ajai'}
      </button>
      <p className="m-0 mt-1 flex flex-wrap gap-x-5 text-[15px]">
        <Link href="/match" onClick={onLeave} className={LINK}>Check a job description</Link>
        <Link href="/ai" onClick={onLeave} className={LINK}>See how I work</Link>
      </p>
    </div>
  )
}

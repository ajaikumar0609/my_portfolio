'use client'

import Link from 'next/link'
import { useState } from 'react'
import { INTERVIEW, promptsFor, type Prompt } from './prompts'

const LINK = 'inline-flex min-h-[44px] items-center bg-transparent p-0 text-[var(--ai-dim)] underline-offset-[5px] hover:text-[var(--ai-text)] hover:underline'

/** What to ask first. Sits under the input before anything has been asked. */
export default function Welcome({ path, onAsk, onLeave }: { path: string; onLeave: () => void; onAsk: (p: Prompt) => void }) {
  const [interview, setInterview] = useState(false)
  const list = interview ? INTERVIEW.slice(0, 4) : promptsFor(path).slice(0, 3)
  return (
    <div className="ai-in text-center">
      <ul className="m-0 flex list-none flex-col items-center gap-x-8 p-0 md:flex-row md:flex-wrap md:justify-center">
        {list.map(p => (
          <li key={p.label}><button type="button" onClick={() => onAsk(p)} className="min-h-[44px] bg-transparent p-0 text-[16px] font-medium text-[var(--ai-text)] underline decoration-[var(--ai-line)] decoration-2 underline-offset-[7px] hover:decoration-[var(--ai-accent)]">{p.label}</button></li>
        ))}
      </ul>
      <p className="m-0 flex flex-wrap justify-center gap-x-7 text-[15px]">
        <button type="button" onClick={() => setInterview(v => !v)} className={LINK}>{interview ? 'Back' : 'Interview him'}</button>
        <Link href="/match" onClick={onLeave} className={LINK}>Check a job description</Link>
        <Link href="/ai" onClick={onLeave} className={LINK}>See how I work</Link>
      </p>
    </div>
  )
}

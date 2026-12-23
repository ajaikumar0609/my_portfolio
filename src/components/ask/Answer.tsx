'use client'

import Link from 'next/link'
import { useState } from 'react'
import { MIN_COVERAGE, type Trace } from '@/lib/retrieval'
import { person } from '@/data/content'

const Source = ({ children }: { children: string }) => (
  <span className="font-mono text-[11px] tracking-[0.1em] text-[rgba(244,241,234,0.62)]">Source: {children.toLowerCase()}</span>
)

export default function Answer({ trace, onClear }: { trace: Trace; onClear: () => void }) {
  const [xray, setXray] = useState(false)
  const [first, ...rest] = trace.hits
  const max = first?.score ?? 1

  return (
    <div className="mt-6">
      <div role="status" aria-live="polite">
        {first ? (
          <>
            <p className="m-0 text-[clamp(1.15rem,1.7vw,1.5rem)] font-medium leading-[1.4] text-[#F4F1EA]">{first.passage.text}</p>
            <p className="m-0 mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
              <Source>{first.passage.source}</Source>
              <Link href={first.passage.href} className="inline-block py-2 text-[15px] font-medium text-[#F4F1EA] underline underline-offset-4">
                See the proof
              </Link>
            </p>
          </>
        ) : (
          <p className="m-0 text-[clamp(1.1rem,1.6vw,1.4rem)] font-medium leading-[1.4] text-[#F4F1EA]">
            My notes don&apos;t cover that, so I won&apos;t guess.{' '}
            <a href={`mailto:${person.email}?subject=${encodeURIComponent('Question from your portfolio')}&body=${encodeURIComponent(trace.query)}`} className="underline underline-offset-4">
              Ask me by email
            </a>
            .
          </p>
        )}
      </div>

      {rest.length > 0 && (
        <ul className="m-0 mt-4 list-none border-t border-[rgba(244,241,234,0.14)] p-0">
          {rest.map(({ passage: p }) => (
            <li key={p.id} className="border-b border-[rgba(244,241,234,0.14)] py-3">
              <Link href={p.href} className="group block">
                <span className="block text-[15px] font-medium text-[#F4F1EA] group-hover:underline">{p.title}</span>
                <span className="mt-1 block text-[14px] leading-[1.5] text-[rgba(244,241,234,0.72)]">{p.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-x-5">
        <button type="button" aria-expanded={xray} onClick={() => setXray(v => !v)} className="min-h-[44px] bg-transparent text-[14px] text-[#B8FF3D] underline underline-offset-4">
          {xray ? 'Hide how this was found' : 'How was this found?'}
        </button>
        <button type="button" onClick={onClear} className="min-h-[44px] bg-transparent text-[14px] text-[rgba(244,241,234,0.72)] underline underline-offset-4">
          Clear
        </button>
      </div>

      {xray && (
        <div className="border border-[rgba(184,255,61,0.35)] bg-[rgba(5,5,5,0.86)] p-4 text-[14px] leading-[1.55] text-[rgba(244,241,234,0.82)]">
          <p className="m-0">
            Searched {trace.searched} passages in your browser in {trace.ms < 0.1 ? 'under 0.1' : trace.ms.toFixed(1)} ms.{' '}
            {trace.candidates} shared a word with your question. The best one covers {Math.round(trace.coverage * 100)}% of it;
            below {Math.round(MIN_COVERAGE * 100)}% I say I don&apos;t know.
          </p>
          <p className="m-0 mt-2">
            Word roots matched: {trace.known.join(', ') || 'none'}. Not in my notes: {trace.unknown.join(', ') || 'none'}.
          </p>
          {trace.hits.map(h => (
            <div key={h.passage.id} className="mt-3">
              <div className="flex justify-between gap-4">
                <span>{h.passage.title}</span>
                <span className="font-mono text-[13px] text-[#B8FF3D]">{h.score.toFixed(1)}</span>
              </div>
              <div className="mt-1 h-[3px] bg-[rgba(244,241,234,0.12)]">
                <div className="h-full bg-[#B8FF3D]" style={{ width: `${(h.score / max) * 100}%` }} />
              </div>
            </div>
          ))}
          <p className="m-0 mt-3">
            These are passages I wrote, ranked with BM25. No language model writes the answers.{' '}
            <Link href="/evals" className="text-[#F4F1EA] underline underline-offset-4">See how often it gets it right</Link>
          </p>
        </div>
      )}
    </div>
  )
}

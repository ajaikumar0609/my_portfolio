'use client'

import { ArrowUpRight, Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { useState } from 'react'
import { person, type Project } from '@/data/content'
import { citedIn, parseLine, tidy } from '@/lib/assistant/protocol'
import { card, fade, message } from './motion'
import { noteById, projectOf } from './prompts'
import type { Exchange } from './useAssistant'

const WHY = {
  offline: 'The AI is offline, so this is quoted from Ajai’s notes',
  busy: 'The AI is at its limit right now, so this is quoted from Ajai’s notes',
  unavailable: 'The AI can’t be reached right now, so this is quoted from Ajai’s notes',
}
const isTamil = (s: string) => /[\u0B80-\u0BFF]/.test(s)

export function ThinkingIndicator({ status }: { status: string }) {
  return (
    <p className="m-0 flex items-center gap-3 text-[14px] text-[var(--ai-dim)]">
      <span className="ai-dots flex gap-1" aria-hidden="true"><i /><i /><i /></span>
      <motion.span key={status} {...fade}>{status}</motion.span>
    </p>
  )
}

export function AnswerText({ text, cited, writing, onLeave }: { text: string; cited: string[]; writing: boolean; onLeave: () => void }) {
  // Half-arrived citations and bold marks stay hidden until they are complete.
  const shown = writing ? text.replace(/\s*\[[^\]]*$/, '').replace(/\*\*(?=[^*]*$)(?![\s\S]*\*\*)/, m => ((text.match(/\*\*/g)?.length ?? 0) % 2 ? '' : m)) : text
  const lines = shown.split('\n').filter(l => l.trim())
  return lines.map((line, i) => {
    const bullet = /^\s*[-•*]\s+/.test(line)
    return (
      <p key={i} className={`m-0 text-[var(--ai-text)] ${i ? 'mt-3' : ''} ${bullet ? "relative pl-4 before:absolute before:left-0 before:top-[0.66em] before:h-[5px] before:w-[5px] before:rounded-full before:bg-[var(--ai-accent)] before:content-['']" : ''} ${writing && i === lines.length - 1 ? 'ai-caret' : ''}`}>
        {parseLine(line.replace(/^\s*[-•*]\s+/, '')).map((piece, k) =>
          'cite' in piece ? (
            <Link key={k} href={noteById(piece.cite).href} onClick={onLeave} title={noteById(piece.cite).title} aria-label={`Source ${cited.indexOf(piece.cite) + 1}: ${noteById(piece.cite).title}`} className="ml-1 rounded-full bg-[rgba(181,255,85,0.16)] px-[7px] py-[2px] text-[12px] font-semibold text-[var(--ai-accent)] no-underline hover:bg-[var(--ai-accent)] hover:text-[#050505]">
              {cited.indexOf(piece.cite) + 1}
            </Link>
          ) : piece.bold ? <strong key={k} className="font-semibold">{piece.text}</strong> : <span key={k}>{piece.text}</span>,
        )}
      </p>
    )
  })
}

function CitationList({ cited, onLeave }: { cited: string[]; onLeave: () => void }) {
  return (
    <motion.ul {...fade} className="m-0 mt-4 flex list-none flex-col p-0 text-[13px]" aria-label="Sources">
      {cited.map((id, i) => (
        <li key={id}>
          <Link href={noteById(id).href} onClick={onLeave} className="inline-flex min-h-[28px] items-center gap-2.5 text-[var(--ai-dim)] hover:text-[var(--ai-text)] hover:underline">
            <span className="font-mono text-[12px] text-[var(--ai-accent)]">{i + 1}</span> {noteById(id).title}
          </Link>
        </li>
      ))}
    </motion.ul>
  )
}

function ProjectPreviewCard({ project, delay, onLeave }: { project: Project; delay: number; onLeave: () => void }) {
  return (
    <motion.div {...card} transition={{ ...card.transition, delay }}>
      <Link href={`/work/${project.id}`} onClick={onLeave} className="group block h-full rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-raised)] p-4 no-underline transition-[border-color,box-shadow] duration-200 hover:border-[var(--ai-accent)] hover:shadow-[0_0_28px_rgba(181,255,85,0.12)]">
        <span className="flex items-start justify-between gap-3 text-[16px] font-semibold leading-tight text-[var(--ai-text)]">
          {project.name.replace(/:.*/, '')}
          <ArrowUpRight size={18} className="shrink-0 text-[var(--ai-accent)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
        <span className="mt-1.5 block text-[14px] leading-[1.45] text-[var(--ai-dim)]">{project.tagline}</span>
        <span className="mt-3 block font-mono text-[12px] text-[var(--ai-dim)]">{project.stack.slice(0, 3).join(', ')}</span>
      </Link>
    </motion.div>
  )
}

interface Props {
  exchange: Exchange
  last: boolean
  path: string
  onLeave: () => void
  onRegenerate: () => void
  onVote: (value: 'up' | 'down') => void
}

export default function Message({ exchange: e, last, path, onLeave, onRegenerate, onVote }: Props) {
  const [copied, setCopied] = useState(false)
  const text = tidy(e.answer)
  const cited = citedIn(text)
  const done = e.phase === 'done'
  const cards = [...new Set(cited.map(projectOf))].filter((p): p is Project => !!p && path !== `/work/${p.id}`).slice(0, 2)
  const hiring = /\b(hire|hiring|recruit\w*|resume|cv|internship|available|availability|fit|role)\b|résumé/i.test(e.question)
  const resume = cited.includes('me-resume') || hiring
  const contact = cited.includes('me-contact') || cited.includes('me-seeking') || hiring
  const plain = text.split('\n').map(l => parseLine(l).map(p => ('cite' in p ? '' : p.text)).join('')).join('\n').trim()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }
  const action = 'flex h-9 w-9 items-center justify-center rounded-full text-[var(--ai-dim)] hover:bg-[var(--ai-raised)] hover:text-[var(--ai-text)] aria-pressed:text-[var(--ai-accent)]'

  return (
    <article className="group/msg mt-7 first:mt-2">
      <motion.p {...message} lang={isTamil(e.question) ? 'ta' : undefined} className="m-0 ml-auto line-clamp-6 w-fit max-w-[86%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-[var(--ai-text)] px-4 py-2.5 text-[#050505]">
        <span className="sr-only">You asked: </span>{e.question}
      </motion.p>
      <motion.div {...message} lang={isTamil(text) ? 'ta' : undefined} className="mt-5 break-words">
        {e.quoted && <p className="m-0 mb-2.5 text-[13px] text-[var(--ai-dim)]">{WHY[e.quoted]}</p>}
        {e.phase === 'thinking' ? <ThinkingIndicator status={e.status} /> : <AnswerText text={text} cited={cited} writing={!done} onLeave={onLeave} />}
        {done && e.cut && <p className="m-0 mt-2 text-[13px] text-[var(--ai-dim)]">This answer was cut short.</p>}
        {done && cited.length > 0 && <CitationList cited={cited} onLeave={onLeave} />}
        {done && cards.length > 0 && (
          <div className="mt-4 grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
            {cards.map((p, i) => <ProjectPreviewCard key={p.id} project={p} delay={i * 0.06} onLeave={onLeave} />)}
          </div>
        )}
        {done && (resume || contact) && (
          <motion.div {...fade} className="mt-3 flex flex-wrap gap-2 text-[14px]">
            {resume && <a href={person.resume} target="_blank" rel="noopener" className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--ai-line)] px-4 text-[var(--ai-text)] no-underline hover:border-[var(--ai-accent)]">Open résumé</a>}
            {contact && <a href={`mailto:${person.email}`} className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--ai-line)] px-4 text-[var(--ai-text)] no-underline hover:border-[var(--ai-accent)]">Email Ajai</a>}
          </motion.div>
        )}
        {done && (
          <div className={`-ml-2 mt-2 flex items-center transition-opacity duration-200 ${last ? '' : 'md:opacity-0 md:focus-within:opacity-100 md:group-hover/msg:opacity-100'}`}>
            <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy answer'} className={action}>{copied ? <Check size={16} /> : <Copy size={16} />}</button>
            {last && <button type="button" onClick={onRegenerate} aria-label="Answer again" className={action}><RotateCcw size={16} /></button>}
            <button type="button" onClick={() => onVote('up')} aria-pressed={e.vote === 'up'} aria-label="Good answer" className={action}><ThumbsUp size={16} /></button>
            <button type="button" onClick={() => onVote('down')} aria-pressed={e.vote === 'down'} aria-label="Bad answer" className={action}><ThumbsDown size={16} /></button>
          </div>
        )}
      </motion.div>
    </article>
  )
}

'use client'

import { ArrowRight, ArrowUpRight, Check, Copy, RotateCcw, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { Fragment, useState } from 'react'
import { person } from '@/data/content'
import { citedIn, grounded, parseLine, type Piece } from '@/lib/assistant/protocol'
import { fade, message } from './motion'
import { colorOf, followUps, noteById, projectOf, type Prompt } from './prompts'
import type { Exchange } from './useAssistant'

const WHY = {
  offline: 'The AI is offline, so this is quoted from Ajai’s notes',
  busy: 'The AI is at its limit right now, so this is quoted from Ajai’s notes',
  unavailable: 'The AI can’t be reached right now, so this is quoted from Ajai’s notes',
}
export const isTamil = (s: string) => /[\u0B80-\u0BFF]/.test(s)

interface TextProps {
  text: string
  cited: string[]
  writing: boolean
  /** With `onCite`, a citation selects its note. Without it, it links to the page. */
  onCite?: (id: string) => void
  active?: string | null
  /** A note to show right under the first paragraph that cites it. */
  open?: string | null
  onLeave?: () => void
  /** Sets the first paragraph larger. */
  lead?: boolean
}

export function AnswerText({ text, cited, writing, onCite, active, open, onLeave, lead }: TextProps) {
  // Half-arrived citations and bold marks stay hidden until they are complete.
  const shown = writing ? text.replace(/\s*\[[^\]]*$/, '').replace(/\*\*(?=[^*]*$)(?![\s\S]*\*\*)/, m => ((text.match(/\*\*/g)?.length ?? 0) % 2 ? '' : m)) : text
  const lines = shown.split('\n').filter(l => l.trim())
  const home = open && onCite ? lines.findIndex(l => citedIn(l).includes(open)) : -1
  return lines.map((line, i) => {
    const bullet = /^\s*[-•*]\s+/.test(line)
    // A full stop after a citation belongs to the sentence before it.
    const pieces = parseLine(line.replace(/^\s*[-•*]\s+/, '')).flatMap((p, k): Piece[] => {
      const stop = k && 'text' in p && !p.bold ? p.text.match(/^[.,;:!?)]+\s*/)?.[0] : ''
      return stop && 'text' in p ? [{ text: stop.trimEnd() }, { text: stop.slice(stop.trimEnd().length) + p.text.slice(stop.length) }] : [p]
    }).flatMap((p, k, all): Piece[] => {
      // Split off the last word before a citation, so the two can be kept on one line.
      const words = 'text' in p && all[k + 1] && 'cite' in all[k + 1] ? p.text.trimEnd().match(/^([\s\S]*\s)(\S+)$/) : null
      return words && 'text' in p ? [{ ...p, text: words[1] }, { ...p, text: words[2] }] : [p]
    })
    // Runs of pieces that must not be broken across lines: word, citations, full stop.
    const runs: number[][] = []
    pieces.forEach((p, k) => {
      const prev = pieces[k - 1]
      const joins = k > 0 && ('cite' in p || ('cite' in prev && 'text' in p && /^[.,;:!?)]+$/.test(p.text)))
      if (joins) runs[runs.length - 1].push(k)
      else runs.push([k])
    })
    const large = lead && !i && !bullet && line.length < 320
    // The words a citation supports are the ones just before it.
    const backs = (k: number) => {
      let j = k + 1
      while (j < pieces.length && !('cite' in pieces[j])) j++
      for (; j < pieces.length && 'cite' in pieces[j]; j++) if ((pieces[j] as { cite: string }).cite === active) return true
      return false
    }
    return (
      <Fragment key={i}>
      <p className={`m-0 text-[var(--ai-text)] ${i ? 'mt-3.5' : large ? 'ai-lead' : ''} ${bullet ? "relative pl-5 before:absolute before:left-0 before:top-[0.68em] before:h-[5px] before:w-[5px] before:rounded-full before:bg-[var(--ai-accent)] before:content-['']" : ''} ${writing && i === lines.length - 1 ? 'ai-caret' : ''}`}>
        {runs.map(run => {
          const nodes = run.map(k => {
          const piece = pieces[k]
          if (!('cite' in piece)) {
            const cls = `ai-words ${active && backs(k) ? 'ai-backed' : ''}`
            const style = active ? ({ '--c': colorOf(active) } as React.CSSProperties) : undefined
            return piece.bold ? <strong key={k} className={`font-semibold ${cls}`} style={style}>{piece.text}</strong> : <span key={k} className={cls} style={style}>{piece.text}</span>
          }
          const id = piece.cite
          const n = cited.indexOf(id) + 1
          const props = { 'data-cite': id, title: noteById(id).title, 'aria-label': `Source ${n}: ${noteById(id).title}`, className: `ai-cite ${active === id ? 'ai-cite-on' : ''}`, style: { '--c': colorOf(id) } as React.CSSProperties }
          return <Fragment key={k}>{onCite ? <button type="button" onClick={() => onCite(id)} aria-pressed={active === id} {...props}>{n}</button> : <Link href={noteById(id).href} {...props}>{n}</Link>}</Fragment>
          })
          return run.length > 1 ? <span key={run[0]} className="whitespace-nowrap">{nodes}</span> : nodes
        })}
      </p>
      {i === home && <div key={open} className="mt-4"><Evidence id={open!} onClose={() => onCite!(open!)} onLeave={onLeave!} /></div>}
      </Fragment>
    )
  })
}

/** The note behind a citation, in Ajai's own words. */
export function Evidence({ id, onClose, onLeave }: { id: string; onClose: () => void; onLeave: () => void }) {
  const note = noteById(id)
  const project = projectOf(id)
  return (
    <motion.aside {...message} aria-label="Source" className="relative rounded-[20px] bg-[var(--ai-raised)] p-5 pr-12 text-[15px] leading-[1.55]">
      <h3 className="m-0 text-[16px] font-semibold" style={{ color: colorOf(id) }}>{note.title}</h3>
      <p className="m-0 mt-1.5 text-[var(--ai-text)]">“{note.text}”</p>
      <Link href={note.href} onClick={onLeave} target={note.href.endsWith('.pdf') ? '_blank' : undefined} className="mt-1.5 inline-flex min-h-[40px] items-center gap-1.5 font-medium text-[var(--ai-text)] underline decoration-[var(--ai-accent)] decoration-2 underline-offset-[5px]">
        {project ? `Open ${project.name.replace(/:.*/, '')}` : 'Open the page'} <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
      <button type="button" onClick={onClose} aria-label="Close source" className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full text-[var(--ai-dim)] hover:text-[var(--ai-text)]"><X size={17} /></button>
    </motion.aside>
  )
}

interface Props {
  exchange: Exchange
  asked: string[]
  busy: boolean
  last: boolean
  active: string | null
  /** The note opened by the visitor. */
  open: string | null
  onNote: (id: string | null) => void
  onLeave: () => void
  onAsk: (p: Prompt) => void
  onRegenerate: () => void
  onVote: (value: 'up' | 'down') => void
}

export default function Message({ exchange: e, asked, busy, last, active, open, onNote, onLeave, onAsk, onRegenerate, onVote }: Props) {
  const [copied, setCopied] = useState(false)
  const text = grounded(e.answer)
  const cited = citedIn(text)
  const done = e.phase === 'done'
  const hiring = /\b(hire|hiring|recruit\w*|resume|cv|internship|available|availability|fit|role)\b|résumé/i.test(e.question)
  const plain = text.split('\n').map(l => parseLine(l).map(p => ('cite' in p ? '' : p.text)).join('')).join('\n').trim()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }
  const action = 'flex h-10 w-10 items-center justify-center rounded-full text-[var(--ai-dim)] hover:bg-[var(--ai-raised)] hover:text-[var(--ai-text)] aria-pressed:text-[var(--ai-accent)]'
  const link = 'inline-flex min-h-[44px] items-center font-medium text-[var(--ai-text)] underline decoration-[var(--ai-accent)] decoration-2 underline-offset-[5px]'

  return (
    <article className="break-words pb-6">
      <h3 lang={isTamil(e.question) ? 'ta' : undefined} className="m-0 line-clamp-3 whitespace-pre-wrap text-[15px] font-medium leading-[1.45] text-[var(--ai-dim)]"><span className="sr-only">You asked: </span>{e.question}</h3>
      <div lang={isTamil(text) ? 'ta' : undefined} className="mt-3.5">
        {e.quoted && <p className="m-0 mb-2.5 text-[14px] text-[#FFB454]">{WHY[e.quoted]}</p>}
        {e.phase === 'thinking' ? <motion.p key={e.status} {...fade} className="ai-lead m-0">{e.status}<span className="ai-dots ml-1 inline-flex gap-1" aria-hidden="true"><i /><i /><i /></span></motion.p> : <AnswerText lead text={text} cited={cited} writing={!done} active={active} open={open} onLeave={onLeave} onCite={id => onNote(open === id ? null : id)} />}
        {done && e.cut && <p className="m-0 mt-3 text-[14px] text-[var(--ai-dim)]">This answer was cut short.</p>}
      </div>
      {done && (
        <motion.div {...fade}>
          <div className="-ml-3 mt-3 flex items-center">
            <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy answer'} className={action}>{copied ? <Check size={17} /> : <Copy size={17} />}</button>
            {last && <button type="button" onClick={onRegenerate} aria-label="Answer again" className={action}><RotateCcw size={17} /></button>}
            <button type="button" onClick={() => onVote('up')} aria-pressed={e.vote === 'up'} aria-label="Good answer" className={action}><ThumbsUp size={17} /></button>
            <button type="button" onClick={() => onVote('down')} aria-pressed={e.vote === 'down'} aria-label="Bad answer" className={action}><ThumbsDown size={17} /></button>
          </div>
          {hiring && (
            <p className="m-0 mt-2 flex flex-wrap gap-x-6 text-[15px]">
              <a href={person.resume} target="_blank" rel="noopener" className={link}>Open résumé</a>
              <a href={`mailto:${person.email}`} className={link}>Email Ajai</a>
              <Link href="/match" onClick={onLeave} className={link}>Check your job</Link>
            </p>
          )}
          {last && (
            <ul className="m-0 mt-4 list-none p-0" aria-label="Ask next">
              {followUps(cited, asked).map(p => (
                <li key={p.label} className="border-t border-[var(--ai-line)]">
                  <button type="button" disabled={busy} onClick={() => onAsk(p)} className="group flex min-h-[50px] w-full items-center justify-between gap-4 py-2.5 text-left text-[15px] leading-[1.4] text-[var(--ai-text)]">
                    {p.label} <ArrowRight size={17} className="shrink-0 text-[var(--ai-accent)] transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
      )}
    </article>
  )
}

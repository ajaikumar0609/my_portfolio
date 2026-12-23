'use client'

import { Check, CircleDashed, Copy, Minus, Square } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { noteById } from '@/components/assistant/prompts'
import { person } from '@/data/content'
import { JOB, wordMatch, type Level, type MatchEvent, type Row } from '@/lib/assistant/match'
import { readEvents } from '@/lib/assistant/stream'
import { SITE_URL } from '@/lib/site'
import { SAMPLES } from './samples'

const GROUPS: { level: Level; title: string; icon: typeof Check; color: string }[] = [
  { level: 'shown', title: 'Proven by his work', icon: Check, color: '#B8FF3D' },
  { level: 'partly', title: 'Partly covered', icon: CircleDashed, color: '#FFB454' },
  { level: 'missing', title: 'Not in his notes', icon: Minus, color: 'rgba(244,241,234,0.62)' },
]
const NOTICE = {
  words: 'The AI can’t be reached right now, so this is a simple word search. It shows notes that share words with the job, and can’t tell you what is missing.',
  cut: 'The check stopped early, so some requirements may not be listed.',
}
const BUTTON = 'inline-flex min-h-[50px] items-center gap-2.5 rounded-full px-7 text-[16px] font-semibold transition-transform duration-200 hover:scale-[1.03] active:scale-95 disabled:pointer-events-none disabled:opacity-45'

export default function JobMatch() {
  const [job, setJob] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done'>('idle')
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState<keyof typeof NOTICE | null>(null)
  const [fixed, setFixed] = useState({ dropped: 0, lowered: 0 })
  const [copied, setCopied] = useState(false)
  const control = useRef<AbortController | null>(null)
  const results = useRef<HTMLDivElement>(null)
  useEffect(() => () => control.current?.abort(), [])

  const run = async (text: string) => {
    control.current?.abort()
    const c = (control.current = new AbortController())
    setJob(text)
    setRows([])
    setNotice(null)
    setFixed({ dropped: 0, lowered: 0 })
    setPhase('busy')
    setStatus('Reading the job description')
    if (window.innerWidth < 900) results.current?.scrollIntoView({ block: 'start' })
    let got = 0
    let ended = false
    const words = () => {
      const found = wordMatch(text)
      setRows(found)
      setNotice('words')
      got = found.length
    }
    try {
      const res = await fetch('/api/match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: text }), signal: c.signal })
      if (!res.ok || !res.body) words()
      else {
        await readEvents<MatchEvent>(res, e => {
          if (e.type === 'reading') setStatus('Looking for each requirement')
          else if (e.type === 'waiting') setStatus('The free AI is busy, so this takes a few seconds more')
          else if (e.type === 'row') {
            got++
            setStatus(`${got} ${got === 1 ? 'requirement' : 'requirements'} checked`)
            setRows(all => [...all, e.row])
          } else {
            ended = true
            if (e.type === 'done') setFixed({ dropped: e.dropped, lowered: e.lowered })
            else if (got) setNotice('cut')
            else words()
          }
        })
        if (!ended) throw new Error('closed early')
      }
    } catch {
      if (control.current !== c) return
      if (got) setNotice('cut')
      else if (!c.signal.aborted) words()
    }
    if (control.current !== c) return
    setPhase('done')
  }

  const count = (l: Level) => rows.filter(r => r.level === l).length
  const summary = notice === 'words' ? `${rows.length} notes share words with this job` : `${count('shown')} proven, ${count('partly')} partly covered, ${count('missing')} not in his notes`
  const copy = async () => {
    const text = [
      `${person.name}: ${summary}`,
      ...GROUPS.filter(g => count(g.level)).flatMap(g => ['', g.title, ...rows.filter(r => r.level === g.level).map(r => `- ${r.req}${r.why ? `: ${r.why}` : ''}${r.notes.length ? ` (${r.notes.map(id => noteById(id).title).join('; ')})` : ''}`)]),
      '',
      `Checked by the AI on ${SITE_URL}/match. Please confirm anything important with Ajai: ${person.email}`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }
  const ready = job.trim().length >= JOB.min

  return (
    <MotionConfig reducedMotion="user">
      <div className="mt-14 grid gap-14 min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[900px]:gap-[5vw]">
        <form
          onSubmit={e => {
            e.preventDefault()
            if (phase === 'busy') control.current?.abort()
            else if (ready) void run(job.trim())
          }}
          className="min-[900px]:sticky min-[900px]:top-[90px] min-[900px]:self-start"
        >
          <label htmlFor="job" className="block text-[16px] font-medium text-[#F4F1EA]">Job description</label>
          <textarea
            id="job"
            value={job}
            maxLength={JOB.max}
            onChange={e => setJob(e.target.value)}
            placeholder="Paste the whole posting, or just the requirements."
            data-lenis-prevent
            className="mt-3 block h-[300px] w-full resize-y rounded-[24px] border border-[rgba(244,241,234,0.3)] bg-[rgba(16,17,15,0.86)] p-5 text-[16px] leading-[1.55] text-[#F4F1EA] outline-none placeholder:text-[rgba(244,241,234,0.62)] focus:border-[#B8FF3D] min-[900px]:h-[26svh]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="submit" disabled={phase !== 'busy' && !ready} className={`${BUTTON} bg-[#B8FF3D] text-[#050505]`}>
              {phase === 'busy' ? <><Square size={13} fill="currentColor" aria-hidden="true" /> Stop</> : 'Check the fit'}
            </button>
            {job.trim() && !ready && <span className="text-[14px] text-[rgba(244,241,234,0.75)]">Paste a little more text.</span>}
          </div>
          <p className="m-0 mt-7 text-[15px] text-[rgba(244,241,234,0.75)]">Or try an example</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SAMPLES.map(s => (
              <button key={s.label} type="button" disabled={phase === 'busy'} onClick={() => void run(s.text)} className="min-h-[44px] rounded-full border border-[rgba(244,241,234,0.28)] bg-[rgba(5,5,5,0.6)] px-4 text-[14px] text-[#F4F1EA] transition-colors hover:bg-[#F4F1EA] hover:text-[#050505] disabled:opacity-50">{s.label}</button>
            ))}
          </div>
          <p className="m-0 mt-6 max-w-[52ch] text-[14px] leading-[1.5] text-[rgba(244,241,234,0.7)]">
            The text goes to Groq to be read. This site does not store it. Leave out names and private details.
          </p>
        </form>

        <div ref={results} className="min-w-0 scroll-mt-6">
          <p role="status" className="m-0 min-h-[1.2em] text-[clamp(1.4rem,2.3vw,2.1rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-[#F4F1EA]">
            {phase === 'idle' ? 'You will see every requirement, not an invented score.' : phase === 'busy' ? status : rows.length ? summary : 'I could not find requirements in that text.'}
          </p>
          {phase === 'idle' && (
            <ul className="m-0 mt-8 list-none p-0">
              {GROUPS.map(g => (
                <li key={g.level} className="flex items-center gap-4 py-4 text-[17px] text-[rgba(244,241,234,0.85)]" style={{ borderTop: '1px solid var(--border)' }}>
                  <g.icon size={20} color={g.color} aria-hidden="true" /> {g.title}
                </li>
              ))}
            </ul>
          )}
          {notice && <p className="m-0 mt-4 max-w-[60ch] text-[15px] leading-[1.5] text-[#FFB454]">{NOTICE[notice]}</p>}
          <div aria-busy={phase === 'busy'}>
            {GROUPS.map(g => {
              const list = rows.filter(r => r.level === g.level)
              if (!list.length) return null
              return (
                <motion.section key={g.level} layout="position" className="mt-10" aria-label={notice === 'words' ? 'Notes that may match' : g.title}>
                  <h2 className="m-0 flex items-center gap-3 text-[17px] font-semibold text-[#F4F1EA]">
                    <g.icon size={20} color={g.color} aria-hidden="true" /> {notice === 'words' ? 'Notes that may match' : g.title}
                  </h2>
                  <ul className="m-0 mt-3 list-none p-0">
                    <AnimatePresence initial={false}>
                      {list.map(r => (
                        <motion.li key={r.req} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="py-5" style={{ borderTop: '1px solid var(--border)' }}>
                          <h3 className={`m-0 text-[clamp(1.15rem,1.7vw,1.5rem)] font-semibold leading-[1.2] tracking-[-0.015em] ${g.level === 'missing' ? 'text-[rgba(244,241,234,0.78)]' : 'text-[#F4F1EA]'}`}>{r.req}</h3>
                          {r.why && <p className="m-0 mt-1.5 max-w-[62ch] text-[16px] leading-[1.5] text-[rgba(244,241,234,0.82)]">{r.why}</p>}
                          {r.notes.map(id => (
                            <details key={id} className="mt-2.5 max-w-[62ch] text-[15px]">
                              <summary className="w-fit cursor-pointer py-1 text-[rgba(244,241,234,0.92)] underline decoration-[rgba(244,241,234,0.35)] underline-offset-4 hover:decoration-[#B8FF3D]">{noteById(id).title}</summary>
                              <p className="m-0 mt-1.5 leading-[1.55] text-[rgba(244,241,234,0.8)]">
                                “{noteById(id).text}” <Link href={noteById(id).href} className="whitespace-nowrap font-medium text-[#B8FF3D]">Open the source</Link>
                              </p>
                            </details>
                          ))}
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </motion.section>
              )
            })}
          </div>
          {phase === 'done' && rows.length > 0 && (
            <div className="mt-8">
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={copy} className={`${BUTTON} bg-[#F4F1EA] text-[#050505]`}><Copy size={17} aria-hidden="true" /> {copied ? 'Copied' : 'Copy the result'}</button>
                <a href={`mailto:${person.email}`} className={`${BUTTON} border border-[rgba(244,241,234,0.35)] text-[#F4F1EA]`}>Email Ajai</a>
              </div>
              <p className="m-0 mt-6 max-w-[62ch] text-[14px] leading-[1.55] text-[rgba(244,241,234,0.72)]">
                An AI wrote the one-line reasons, so check anything important with me. The quoted notes are my own words.
                {fixed.lowered > 0 && ` I removed ${fixed.lowered} claimed ${fixed.lowered === 1 ? 'match' : 'matches'} that had no note behind ${fixed.lowered === 1 ? 'it' : 'them'}.`}
                {fixed.dropped > 0 && ` ${fixed.dropped} ${fixed.dropped === 1 ? 'requirement was' : 'requirements were'} left out because the job text does not contain ${fixed.dropped === 1 ? 'it' : 'them'}.`}
              </p>
            </div>
          )}
        </div>
      </div>
    </MotionConfig>
  )
}

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { projects } from '@/data/content'
import { citedIn, fit, LIMITS, type ServerEvent, type Turn } from '@/lib/assistant/protocol'
import { ask } from '@/lib/retrieval'
import { quote } from './prompts'

export interface Exchange {
  id: number
  question: string
  notes?: string[]
  answer: string
  phase: 'thinking' | 'writing' | 'done'
  /** What the server is really doing, while the visitor waits. */
  status: string
  /** Set when the answer is quoted from the notes instead of written by a model, and why. */
  quoted?: 'offline' | 'busy' | 'unavailable'
  cut?: boolean
  vote?: 'up' | 'down'
}
export type Link = 'connecting' | 'online' | 'offline' | 'busy' | 'unavailable'

const KEY = 'ajai-ai'
const groupName = (id: string) => projects.find(p => p.id === id)?.name.replace(/:.*/, '')

function restore(): Exchange[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Exchange[]
    return saved.map(e => (e.phase === 'done' ? e : { ...e, phase: 'done' as const, cut: true })).filter(e => e.answer)
  } catch {
    return []
  }
}

export function useAssistant(path: string, open: boolean) {
  const [log, setLog] = useState<Exchange[]>([])
  const [link, setLink] = useState<Link>('connecting')
  const current = useRef<AbortController | null>(null)
  const next = useRef(1)
  const ready = useRef(false)
  const busy = log.some(e => e.phase !== 'done')

  useEffect(() => {
    const saved = restore()
    next.current = Math.max(0, ...saved.map(e => e.id)) + 1
    setLog(saved)
    ready.current = true
    return () => current.current?.abort()
  }, [])

  useEffect(() => {
    if (!ready.current || busy) return
    try {
      sessionStorage.setItem(KEY, JSON.stringify(log))
    } catch {
      // Storage can be full or blocked; the conversation still works.
    }
  }, [log, busy])

  useEffect(() => {
    if (!open) return
    fetch('/api/assistant')
      .then(r => r.json())
      .then(r => setLink(r.ai === true ? 'online' : 'offline'))
      .catch(() => setLink('unavailable'))
  }, [open])

  const run = async (question: string, notes: string[] | undefined, before: Exchange[]) => {
    const id = next.current++
    const patch = (p: Partial<Exchange>) => setLog(all => all.map(e => (e.id === id ? { ...e, ...p } : e)))
    const control = new AbortController()
    current.current = control
    setLog([...before, { id, question, notes, answer: '', phase: 'thinking', status: 'Understanding your question' }])
    const fallBack = (why: Exchange['quoted']) => {
      // On a project page, "his contribution" means his contribution to that project.
      const project = projects.find(p => path === `/work/${p.id}`)
      let hits = ask(question).hits
      if (!hits.length && project) hits = ask(`${project.id} ${question}`).hits.filter(h => h.passage.group === project.id)
      const ids = notes ?? hits.map(h => h.passage.id)
      patch({ phase: 'done', quoted: why, answer: ids.length ? quote(ids) : "I don't have a note that answers that, and I would rather not guess. Ajai can answer it by email. [me-contact]" })
    }
    if (link === 'offline') return fallBack('offline')

    const turns: Turn[] = before.flatMap(e => [{ role: 'user' as const, content: e.question }, { role: 'assistant' as const, content: e.answer.slice(0, LIMITS.answer) }])
    let text = ''
    let ended = false
    const handle = (event: ServerEvent) => {
      if (event.type === 'notes') {
        const names = event.groups.map(groupName).filter(Boolean)
        patch({ status: names.length ? `Reading the notes on ${names.slice(0, 2).join(' and ')}` : `Reading ${event.count} notes about Ajai` })
      } else if (event.type === 'model') patch({ status: event.backup ? 'Switching to the backup model' : 'Preparing your answer' })
      else if (event.type === 'text') {
        text += event.text
        patch({ answer: text, phase: 'writing' })
      } else if (event.type === 'done') {
        ended = true
        setLink('online')
        patch({ phase: 'done' })
      } else {
        ended = true
        if (event.reason === 'interrupted') return patch({ phase: 'done', cut: true })
        setLink(event.reason)
        fallBack(event.reason)
      }
    }
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: fit([...turns, { role: 'user', content: question }]), page: path }),
        signal: control.signal,
      })
      if (!res.ok || !res.body) {
        const why = res.status === 429 ? 'busy' : 'unavailable'
        setLink(why)
        return fallBack(why)
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += value
        const lines = buffer.split('\n')
        buffer = lines.pop()!
        lines.filter(Boolean).forEach(l => handle(JSON.parse(l)))
      }
      if (!ended) throw new Error('connection closed early')
    } catch {
      if (control.signal.aborted) patch({ phase: 'done', cut: true, answer: text || 'Stopped.' })
      else if (text) patch({ phase: 'done', cut: true })
      else {
        setLink('unavailable')
        fallBack('unavailable')
      }
    }
  }

  const send = (question: string, notes?: string[]) => {
    const q = question.trim()
    if (q && !busy) void run(q, notes, log)
  }
  const regenerate = () => {
    const last = log.at(-1)
    if (last && !busy) void run(last.question, last.notes, log.slice(0, -1))
  }
  const stop = useCallback(() => current.current?.abort(), [])
  const reset = () => {
    current.current?.abort()
    setLog([])
    try {
      sessionStorage.removeItem(KEY)
    } catch {}
  }
  const vote = (e: Exchange, value: 'up' | 'down') => {
    if (e.vote === value) return
    setLog(all => all.map(x => (x.id === e.id ? { ...x, vote: value } : x)))
    void fetch('/api/assistant/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vote: value, notes: citedIn(e.answer) }) }).catch(() => {})
  }
  return { log, link, busy, send, regenerate, stop, reset, vote }
}

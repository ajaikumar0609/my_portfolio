// What the assistant's server and panel say to each other: one JSON object per line.
import { passages, type Group } from '@/data/knowledge'
import type { Audit, Verdict } from './audit'

export type Turn = { role: 'user' | 'assistant'; content: string }
export type ProviderName = 'groq' | 'groq-small' | 'openrouter'
export type ServerEvent =
  | { type: 'notes'; count: number; groups: Group[]; ids: string[] }
  | { type: 'model'; model: string; backup: boolean }
  | { type: 'text'; text: string }
  | { type: 'done' }
  | { type: 'audit'; audit: Audit }
  | { type: 'verdict'; verdict: Verdict }
  | { type: 'error'; reason: 'busy' | 'unavailable' | 'interrupted' }

export const LIMITS = { turns: 9, question: 3000, answer: 2500, total: 9000 }

/** Accepts only a well-formed, reasonably sized conversation that ends with a question. */
export function readTurns(input: unknown): Turn[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 60) return null
  const turns: Turn[] = []
  for (const m of input) {
    if (!m || typeof m !== 'object') return null
    const { role, content } = m as Record<string, unknown>
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string' || !content.trim()) return null
    if (role === 'user' && content.length > LIMITS.question) return null
    turns.push({ role, content: content.slice(0, role === 'user' ? LIMITS.question : LIMITS.answer) })
  }
  if (turns.at(-1)?.role !== 'user') return null
  return fit(turns)
}

/** Keeps the latest turns that fit the budget, always starting with a question. */
export function fit(turns: Turn[]): Turn[] {
  let out = turns.slice(-LIMITS.turns)
  const size = () => out.reduce((n, t) => n + t.content.length, 0)
  while (out.length > 1 && (size() > LIMITS.total || out[0].role === 'assistant')) out = out.slice(1)
  return out
}

export type Piece = { text: string; bold?: boolean } | { cite: string }

const known = new Set(passages.map(p => p.id))

/** Evens out how the models write: special brackets and hyphens, "67 %", a known misspelling, and citations after the full stop. */
export const tidy = (text: string) =>
  text
    .replace(/[\u2010\u2011]/g, '-')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\u3010/g, '[')
    .replace(/\u3011/g, ']')
    .replace(/^#+\s*/gm, '')
    .replace(/\[ *([a-z0-9][a-z0-9, -]*?) *\]/g, '[$1]')
    .replace(/\s*\[(PROJECT STATUS|NOTES?)\]/gi, '')
    .replace(/\*\*(\s*\[[a-z0-9, -]+\])\*\*/g, '$1')
    .replace(/(\d) %/g, '$1%')
    .replace(/\bAj(?:aj|1|a1|ia)\b/g, 'Ajai')
    .replace(/([.!?])((?: *\[[a-z]+-[a-z]+(?:, *[a-z]+-[a-z]+)*\])+)(?=\s|$)/g, '$2$1')

/** Splits one line of an answer into text, bold text and known citations. Unknown ids are dropped. */
export function parseLine(line: string): Piece[] {
  const out: Piece[] = []
  for (const part of line.split(/(\*\*[^*]+\*\*|\s*\[[a-z0-9, -]+\])/g)) {
    if (!part) continue
    const ids = part.match(/^\s*\[([a-z0-9, -]+)\]$/)?.[1].split(',').map(s => s.trim())
    if (ids && ids.every(id => /^[a-z]+-[a-z]+$/.test(id))) ids.forEach(id => known.has(id) && out.push({ cite: id }))
    else if (/^\*\*.+\*\*$/.test(part)) out.push({ text: part.slice(2, -2), bold: true })
    else out.push({ text: part })
  }
  return out
}

/** Removes any sentence whose only sources do not exist: a made-up note is the mark of a claim planted by the visitor. */
export function grounded(text: string): string {
  const real = (sentence: string) => {
    const ids = [...sentence.matchAll(/\[([a-z]+-[a-z]+(?:, *[a-z]+-[a-z]+)*)\]/g)].flatMap(m => m[1].split(',').map(s => s.trim()))
    return !ids.length || ids.some(id => known.has(id))
  }
  const kept = tidy(text)
    .split('\n')
    .map(line => line.split(/(?<=[.!?]) +/).filter(real).join(' '))
    .join('\n')
    .trim()
  return kept || !text.trim() ? kept : 'I do not have verified detail on that, and would rather not guess.'
}

/** The notes an answer cites, in order, without repeats. */
export const citedIn = (content: string): string[] => [
  ...new Set(tidy(content).split('\n').flatMap(l => parseLine(l).flatMap(p => ('cite' in p ? [p.cite] : [])))),
]

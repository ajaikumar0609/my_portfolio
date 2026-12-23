// Picks the notes a question needs. Sending only those keeps each request small enough for the free model limits.
import { passages, type Group, type Passage } from '@/data/knowledge'
import { rank } from '@/lib/retrieval'
import type { Turn } from './protocol'

/** Always included, so that broad questions, and questions in Tamil that share no words with the notes, still work. */
const CORE = ['me-now', 'me-edu', 'me-seeking', 'me-contact', 'me-resume', 'uz-what', 'mri-what', 'dms-what', 'ya-what', 'ka-what']
/** Hiring questions and criticism deserve the weak points as well as the strengths. */
const JUDGING = /\b(hire|hiring|recruit\w*|fit|strengths?|weak\w*|limit\w*|challenge|criticis\w*|student|real|just)\b/i
const CANDID = ['me-approach', 'uz-leaf', 'uz-limits', 'dms-limits', 'ya-role', 'ka-role']
const byId = new Map(passages.map(p => [p.id, p]))

export function gather(turns: Turn[], project?: Group): { notes: Passage[]; groups: Group[] } {
  const questions = turns.filter(t => t.role === 'user').map(t => t.content)
  const now = rank(questions.at(-1)!, 8)
  // A follow-up such as "why?" only makes sense with the question before it.
  const before = questions.length > 1 ? rank(questions.at(-2)!, 4) : []
  const here = project && now.length < 4 ? passages.filter(p => p.group === project) : []
  const notes = [...new Set([...now, ...before, ...here, ...[...(JUDGING.test(questions.at(-1)!) ? CANDID : []), ...CORE].map(id => byId.get(id)!)])]
  const groups = [...new Set([...now.slice(0, 3), ...here].map(p => p.group))].filter(g => g !== 'about')
  return { notes, groups }
}

// "Ask my work": BM25 search over data/knowledge.ts, in the browser. It only ever returns written passages.
// It never generates text, and it abstains when too little of the question is covered by the evidence.
import { passages, type Passage } from '@/data/knowledge'

const STOP = new Set(
  `a an and any anything are as at be been but by can could did do does done for from get give had has have he her him his how i if in into is it its
  just know like made make many me more most much my of on one or our please show she so some tell than that the their them then there they thing things
  this to up use used uses using was we were what when where which will with work worked works would you your ajai ajais kumar really ever before after`.split(/\s+/),
)

// Visitor phrasing -> the vocabulary the passages use.
const PHRASES: [RegExp, string][] = [
  [/mak(e|es|ing) (things|stuff|it) up|making up/g, 'hallucination'],
  [/(did|do|does|got|get|gets|getting|went|go) (you |it |things )?(get )?(things )?wrong|biggest fail\w*/g, 'mistake failure'],
  [/shipped|real (client|customer|user)s?|in production/g, 'deployed client'],
  [/where (do|did|are) you study\w*/g, 'college university study'],
  [/get in touch|reach you|reach out/g, 'contact'],
  [/\bai\/ml\b|\bmachine learning\b|\bml\b/g, 'deep learning'],
  [/language models?/g, 'llm'],
]

const stem = (w: string) =>
  w.length <= 3 ? w : w.length === 4 ? w.replace(/s$/, '') : w.replace(/(ations|ation|ates|ated|ating|ate|ments|ment|ings|ing|ies|ers|er|ed|es|s|ly|e)$/, '').replace(/(.)\1$/, '$1')

const words = (text: string) => text.toLowerCase().replace(/['’]/g, '').match(/[a-z0-9][a-z0-9.+#-]*[a-z0-9+#]|[a-z0-9]/g) ?? []

export const tokenize = (text: string) => words(text).filter(w => !STOP.has(w)).map(stem)

const K1 = 1.4
const B = 0.6
const TITLE_WEIGHT = 2
/** Minimum share of the question's information the evidence must cover before anything is quoted. */
export const MIN_COVERAGE = 0.45

const docs = passages.map(p => {
  const tf = new Map<string, number>()
  const add = (text: string, w: number) => tokenize(text).forEach(t => tf.set(t, (tf.get(t) ?? 0) + w))
  add(p.title, TITLE_WEIGHT)
  add(p.text, 1)
  add(p.terms, 1)
  return { p, tf, len: [...tf.values()].reduce((a, b) => a + b, 0) }
})
const avgLen = docs.reduce((a, d) => a + d.len, 0) / docs.length
const df = new Map<string, number>()
docs.forEach(d => d.tf.forEach((_, t) => df.set(t, (df.get(t) ?? 0) + 1)))
const idf = (t: string) => {
  const n = df.get(t) ?? 0
  return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5))
}

export interface Hit {
  passage: Passage
  score: number
  matched: string[]
}

export interface Trace {
  query: string
  known: string[]
  unknown: string[]
  coverage: number
  candidates: number
  searched: number
  ms: number
  answered: boolean
  hits: Hit[]
}

function score(query: string) {
  let q = query.toLowerCase()
  for (const [re, to] of PHRASES) q = q.replace(re, ` ${to} `)
  const terms = [...new Set(tokenize(q))]
  const known = terms.filter(t => df.has(t))
  const ranked: Hit[] = docs
    .map(({ p, tf, len }) => {
      const matched = known.filter(t => tf.has(t))
      const score = matched.reduce((sum, t) => {
        const f = tf.get(t)!
        return sum + (idf(t) * f * (K1 + 1)) / (f + K1 * (1 - B + (B * len) / avgLen))
      }, 0)
      return { passage: p, score, matched }
    })
    .filter(h => h.score > 0)
    .sort((a, b) => b.score - a.score)
  return { terms, known, ranked }
}

/** The best notes for a question, with no judgement on whether they answer it. */
export const rank = (query: string, limit: number): Passage[] => score(query).ranked.slice(0, limit).map(h => h.passage)

export function ask(query: string): Trace {
  const t0 = performance.now()
  const { terms, known, ranked } = score(query)
  const unknown = terms.filter(t => !df.has(t))

  // Coverage is measured on the best passage, not across the corpus: one passage has to carry the question.
  const total = terms.reduce((s, t) => s + idf(t), 0)
  const coverage = ranked.length && total ? ranked[0].matched.reduce((s, t) => s + idf(t), 0) / total : 0
  const answered = coverage >= MIN_COVERAGE
  const floor = answered ? ranked[0].score * 0.4 : Infinity

  return {
    query,
    known,
    unknown,
    coverage,
    candidates: ranked.length,
    searched: docs.length,
    ms: performance.now() - t0,
    answered,
    hits: answered ? ranked.filter(h => h.score >= floor).slice(0, 3) : [],
  }
}

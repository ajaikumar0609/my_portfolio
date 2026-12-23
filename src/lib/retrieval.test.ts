import { describe, expect, it } from 'vitest'
import { passages } from '@/data/knowledge'
import { evalCases } from '@/data/evals'
import { ask } from '@/lib/retrieval'
import { runEvals } from '@/lib/evaluate'

describe('ask my work', () => {
  // Release gate: `npm run build` runs this, so a drop in quality blocks a deploy.
  it('meets the release gate', () => {
    const { rows, answer, abstain } = runEvals()
    const failed = rows.filter(r => !r.pass).map(r => `${r.q} -> ${r.got?.id ?? 'abstained'} (${r.coverage.toFixed(2)})`)
    expect(answer.pass / answer.total, failed.join('\n')).toBeGreaterThanOrEqual(0.9)
    expect(abstain.pass / abstain.total, failed.join('\n')).toBeGreaterThanOrEqual(0.85)
  })
  it('has unique ids and valid eval targets', () => {
    const ids = new Set(passages.map(p => p.id))
    expect(ids.size).toBe(passages.length)
    evalCases.forEach(c => c.expect?.forEach(id => expect(ids.has(id), id).toBe(true)))
  })
  it('handles empty, symbol-only and non-Latin input', () => {
    for (const q of ['', '   ', '???', 'வணக்கம்']) expect(ask(q).answered).toBe(false)
  })
})

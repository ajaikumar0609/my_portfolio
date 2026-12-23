import { evalCases } from '@/data/evals'
import { ask } from '@/lib/retrieval'

export function runEvals() {
  const rows = evalCases.map(c => {
    const t = ask(c.q)
    const got = t.hits[0]?.passage ?? null
    return { ...c, got, coverage: t.coverage, pass: c.expect ? !!got && c.expect.includes(got.id) : got === null }
  })
  const rate = (rs: typeof rows) => ({ pass: rs.filter(r => r.pass).length, total: rs.length })
  const dev = rows.filter(r => !r.heldOut)
  return {
    rows,
    answer: rate(dev.filter(r => r.expect)),
    abstain: rate(dev.filter(r => !r.expect)),
    heldOut: rate(rows.filter(r => r.heldOut)),
  }
}

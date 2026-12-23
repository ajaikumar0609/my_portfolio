import { checkLine, JOB, matchPrompt, readJob, type MatchEvent } from '@/lib/assistant/match'
import { answer, ProviderError, providers, restingFor } from '@/lib/assistant/providers'
import { admit, stream } from '@/lib/assistant/serve'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Only the large model reads jobs. In tests the small one called things missing that the notes do say, and a wrong
// "missing" is worse than the plain word search the page falls back to.
const large = () => providers().filter(p => p.name === 'groq')
const PATIENCE_MS = 25_000

export async function POST(request: Request) {
  const job = await admit(request, body => readJob(body.job))
  if (job instanceof Response) return job

  return stream<MatchEvent>(
    request,
    async (send, signal) => {
      let buffer = ''
      let dropped = 0
      let lowered = 0
      const seen = new Set<string>()
      const take = (line: string) => {
        const checked = checkLine(line, job)
        if (!checked) return
        if (checked === 'dropped') return void dropped++
        const key = checked.row.req.toLowerCase()
        if (seen.has(key) || seen.size >= JOB.rows) return
        seen.add(key)
        if (checked.lowered) lowered++
        send({ type: 'row', row: checked.row })
      }
      const read = async () => {
        const words = answer([{ role: 'system', content: matchPrompt() }, { role: 'user', content: `JOB TEXT\n${job}` }], {
          signal,
          list: large(),
          extra: { groq: { max_completion_tokens: 2400 } },
          onModel: () => send({ type: 'reading' }),
        })
        for await (const text of words) {
          buffer += text
          const lines = buffer.split('\n')
          buffer = lines.pop()!
          lines.forEach(take)
        }
      }
      try {
        await read()
      } catch (error) {
        // The free allowance refills every minute, so a short wait is usually enough.
        const wait = restingFor('groq') + 500
        if (!(error instanceof ProviderError) || error.kind !== 'busy' || seen.size || wait > PATIENCE_MS) throw error
        send({ type: 'waiting' })
        await new Promise(done => setTimeout(done, wait))
        signal.throwIfAborted()
        await read()
      }
      take(buffer)
      if (!seen.size) throw new Error('no requirements found')
      send({ type: 'done', dropped, lowered })
    },
    reason => ({ type: 'error', reason }),
  )
}

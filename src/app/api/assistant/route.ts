import { projects } from '@/data/content'
import { audit, judge } from '@/lib/assistant/audit'
import { gather } from '@/lib/assistant/knowledge'
import { buildPrompt, wrapQuestion } from '@/lib/assistant/prompt'
import { readTurns, type ServerEvent } from '@/lib/assistant/protocol'
import { answer, providers } from '@/lib/assistant/providers'
import { admit, stream } from '@/lib/assistant/serve'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Tells the page whether a language model is connected, so it can describe itself truthfully. */
export function GET() {
  return Response.json({ ai: providers().length > 0 }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const input = await admit(request, body => {
    const turns = readTurns(body.messages)
    return turns && { turns, project: projects.find(p => body.page === `/work/${p.id}`), inspect: body.inspect === true }
  })
  if (input instanceof Response) return input
  const { turns, project, inspect } = input
  const question = turns.at(-1)!.content
  const { notes, groups } = gather(turns, project?.id)
  let reply = ''

  return stream<ServerEvent>(
    request,
    async (send, signal) => {
      const ids = notes.map(n => n.id)
      send({ type: 'notes', count: notes.length, groups, ids })
      const words = answer([{ role: 'system', content: buildPrompt(notes, project?.name, question) }, ...turns.slice(0, -1), { role: 'user', content: wrapQuestion(question) }], {
        signal,
        onModel: m => send({ type: 'model', ...m }),
      })
      for await (const text of words) {
        reply += text
        send({ type: 'text', text })
      }
      send({ type: 'done' })
      if (!inspect) return
      send({ type: 'audit', audit: audit(reply, ids, question) })
      send({ type: 'verdict', verdict: await judge(question, reply, notes, signal) })
    },
    reason => ({ type: 'error', reason: reply ? 'interrupted' : reason }),
  )
}

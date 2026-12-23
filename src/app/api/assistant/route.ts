import { projects } from '@/data/content'
import { gather } from '@/lib/assistant/knowledge'
import { buildPrompt } from '@/lib/assistant/prompt'
import { readTurns, type ServerEvent } from '@/lib/assistant/protocol'
import { answer, ProviderError, providers } from '@/lib/assistant/providers'
import { sameSite } from '@/lib/assistant/request'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Stops one visitor using up the free daily allowance. Kept per server instance, so it is a brake, not a wall.
const visits = new Map<string, number[]>()
function allowed(ip: string): boolean {
  const now = Date.now()
  if (visits.size > 5000) visits.clear()
  const today = (visits.get(ip) ?? []).filter(t => now - t < 24 * 3600_000)
  if (today.length >= 30 || today.filter(t => now - t < 600_000).length >= 12) return false
  visits.set(ip, [...today, now])
  return true
}

const fail = (status: number, error: string) => Response.json({ error }, { status })

/** Tells the page whether a language model is connected, so it can describe itself truthfully. */
export function GET() {
  return Response.json({ ai: providers().length > 0 }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  if (!providers().length) return fail(503, 'offline')
  if (!sameSite(request)) return fail(403, 'origin')
  const raw = await request.text()
  if (raw.length > 120_000) return fail(413, 'size')
  let body: { messages?: unknown; page?: unknown }
  try {
    body = JSON.parse(raw) ?? {}
  } catch {
    return fail(400, 'format')
  }
  const turns = readTurns(body.messages)
  if (!turns) return fail(400, 'format')
  if (!allowed(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local')) return fail(429, 'busy')

  const project = projects.find(p => body.page === `/work/${p.id}`)
  const { notes, groups } = gather(turns, project?.id)
  const gone = new AbortController()
  const signal = AbortSignal.any([request.signal, gone.signal])
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ServerEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      }
      let started = false
      try {
        send({ type: 'notes', count: notes.length, groups })
        const words = answer([{ role: 'system', content: buildPrompt(notes, project?.name, turns.at(-1)!.content) }, ...turns], {
          signal,
          onModel: (_, backup) => send({ type: 'model', backup }),
        })
        for await (const text of words) {
          started = true
          send({ type: 'text', text })
        }
        send({ type: 'done' })
      } catch (error) {
        if (!signal.aborted) {
          // The question itself is never logged.
          console.error('assistant', error instanceof ProviderError ? error.message : 'unexpected error')
          send({ type: 'error', reason: started ? 'interrupted' : error instanceof ProviderError && error.kind === 'busy' ? 'busy' : 'unavailable' })
        }
      }
      if (!signal.aborted) controller.close()
    },
    cancel: () => gone.abort(),
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  })
}

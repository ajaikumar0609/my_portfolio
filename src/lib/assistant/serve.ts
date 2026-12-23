// What the assistant's routes share: who may call them, how often, and how they stream one JSON object per line.
import { ProviderError, providers } from './providers'
import { sameSite } from './request'

// Stops one visitor using up the free daily allowance. Kept per server instance, so it is a brake, not a wall:
// the hosted site needs a firewall rule in front of /api as well.
const visits = new Map<string, number[]>()
function allowed(ip: string): boolean {
  const now = Date.now()
  if (visits.size > 5000) visits.clear()
  const today = (visits.get(ip) ?? []).filter(t => now - t < 24 * 3600_000)
  if (today.length >= 30 || today.filter(t => now - t < 600_000).length >= 12) return false
  visits.set(ip, [...today, now])
  return true
}

export const fail = (status: number, error: string) => Response.json({ error }, { status })

/** The parsed request body, or the refusal to send back. `valid` runs before the visit is counted. */
export async function admit<T>(request: Request, valid: (body: Record<string, unknown>) => T | null): Promise<T | Response> {
  if (!providers().length) return fail(503, 'offline')
  if (!sameSite(request)) return fail(403, 'origin')
  const raw = await request.text()
  if (raw.length > 120_000) return fail(413, 'size')
  let body: T | null
  try {
    body = valid(JSON.parse(raw) ?? {})
  } catch {
    return fail(400, 'format')
  }
  if (body === null) return fail(400, 'format')
  if (!allowed(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local')) return fail(429, 'busy')
  return body
}

export type Failure = 'busy' | 'unavailable'

/** Runs `work` and streams what it sends. What the visitor wrote is never logged. */
export function stream<E>(request: Request, work: (send: (event: E) => void, signal: AbortSignal) => Promise<void>, onError: (reason: Failure) => E): Response {
  const gone = new AbortController()
  const signal = AbortSignal.any([request.signal, gone.signal])
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: E) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      }
      try {
        await work(send, signal)
      } catch (error) {
        if (!signal.aborted) {
          console.error('assistant', error instanceof ProviderError ? error.message : 'unexpected error')
          send(onError(error instanceof ProviderError && error.kind === 'busy' ? 'busy' : 'unavailable'))
        }
      }
      if (!signal.aborted) controller.close()
    },
    cancel: () => gone.abort(),
  })
  return new Response(body, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  })
}

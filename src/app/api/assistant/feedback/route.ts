import { passages } from '@/data/knowledge'
import { sameSite } from '@/lib/assistant/request'

/** Writes a thumbs up or down to the server log, with the notes that were cited. Never the conversation. */
export async function POST(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 })
  const body = (await request.json().catch(() => null)) as { vote?: unknown; notes?: unknown } | null
  if (body?.vote !== 'up' && body?.vote !== 'down') return new Response(null, { status: 400 })
  const cited = Array.isArray(body.notes) ? passages.filter(p => (body.notes as unknown[]).includes(p.id)).map(p => p.id) : []
  console.log('assistant feedback', body.vote, cited.join(',') || 'no notes cited')
  return new Response(null, { status: 204 })
}

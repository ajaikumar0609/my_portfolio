// Groq's large model answers first, then its small one, which has its own free allowance and is just as quick.
// OpenRouter's free models are the last resort: they can take 25 seconds. A backup steps in only when there is a
// temporary problem and no words have been sent yet: a wrong key or a malformed request is our mistake, and hiding it behind a fallback would not fix it.
import type { ProviderName, Turn } from './protocol'

type Message = { role: 'system'; content: string } | Turn
type Env = Record<string, string | undefined>

interface Provider {
  name: ProviderName
  key: string
  url: string
  body: Record<string, unknown>
}

/** Free models on OpenRouter can queue for a while, and there is nobody left to hand over to. */
const FIRST_WORD_MS: Record<ProviderName, number> = { groq: 8_000, 'groq-small': 8_000, openrouter: 28_000 }
const SILENCE_MS = 15_000

export function providers(env: Env = process.env): Provider[] {
  const list: Provider[] = []
  const key = env.GROQ_API_KEY
  if (key) {
    const groq = (name: ProviderName, model: string): Provider => ({
      name,
      key,
      url: 'https://api.groq.com/openai/v1/chat/completions',
      body: { model, max_completion_tokens: 1400, reasoning_effort: 'low', include_reasoning: false },
    })
    list.push(groq('groq', env.GROQ_MODEL || 'openai/gpt-oss-120b'), groq('groq-small', 'openai/gpt-oss-20b'))
  }
  if (env.OPENROUTER_API_KEY)
    list.push({
      name: 'openrouter',
      key: env.OPENROUTER_API_KEY,
      url: 'https://openrouter.ai/api/v1/chat/completions',
      // The router picks a free model at random. Left alone, many spend the whole budget thinking and never answer.
      body: { model: env.OPENROUTER_MODEL || 'openrouter/free', max_tokens: 3000, reasoning: { effort: 'low', exclude: true } },
    })
  return list
}

export class ProviderError extends Error {
  constructor(
    readonly provider: ProviderName,
    readonly kind: 'busy' | 'temporary' | 'permanent',
    detail: string,
  ) {
    super(`${provider}: ${detail}`)
  }
}

/** Providers that asked us to wait, and until when. Kept per server instance. */
const resting = new Map<ProviderName, number>()
export const forgetLimits = () => resting.clear()
/** How long a provider still wants to be left alone, in milliseconds. */
export const restingFor = (name: ProviderName) => Math.max(0, (resting.get(name) ?? 0) - Date.now())

async function* read(p: Provider, messages: Message[], signal: AbortSignal, call: typeof fetch, extra?: Partial<Record<ProviderName, Record<string, unknown>>>): AsyncGenerator<string> {
  const control = new AbortController()
  const stop = () => control.abort()
  signal.addEventListener('abort', stop)
  if (signal.aborted) stop()
  let timer = setTimeout(stop, FIRST_WORD_MS[p.name])
  let reader: ReadableStreamDefaultReader<string> | undefined
  try {
    const res = await call(p.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${p.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...p.body, ...extra?.[p.name], messages, stream: true, temperature: 0.2 }),
      signal: control.signal,
    })
    if (!res.ok || !res.body) {
      if (res.status === 429) {
        const wait = Number(res.headers.get('retry-after')) || 20
        resting.set(p.name, Date.now() + Math.min(wait, 3600) * 1000)
        throw new ProviderError(p.name, 'busy', '429')
      }
      const temporary = res.status === 408 || res.status >= 500
      throw new ProviderError(p.name, temporary ? 'temporary' : 'permanent', String(res.status))
    }
    reader = res.body.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>).getReader()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      buffer += done ? '\n' : value
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const line of lines) {
        // Lines that start with ":" are keep-alive comments.
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') return
        let chunk: { error?: unknown; choices?: { delta?: { content?: string | null } }[] }
        try {
          chunk = JSON.parse(data)
        } catch {
          continue
        }
        if (chunk.error) throw new ProviderError(p.name, 'temporary', 'error in stream')
        const text = chunk.choices?.[0]?.delta?.content
        if (!text) continue
        clearTimeout(timer)
        timer = setTimeout(stop, SILENCE_MS)
        yield text
      }
      if (done) return
    }
  } catch (error) {
    if (error instanceof ProviderError || signal.aborted) throw error
    throw new ProviderError(p.name, 'temporary', error instanceof Error ? error.name : 'network')
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    reader?.cancel().catch(() => {})
  }
}

export async function* answer(
  messages: Message[],
  { signal, onModel, list = providers(), call = fetch, extra }: { signal: AbortSignal; onModel?: (m: { model: string; backup: boolean }) => void; list?: Provider[]; call?: typeof fetch; /** Request settings to change for one task, per provider. */
    extra?: Partial<Record<ProviderName, Record<string, unknown>>> },
): AsyncGenerator<string> {
  let failure: ProviderError | undefined
  for (const p of list) {
    if ((resting.get(p.name) ?? 0) > Date.now()) {
      failure = new ProviderError(p.name, 'busy', 'waiting for its limit to reset')
      continue
    }
    onModel?.({ model: String(p.body.model), backup: !!failure })
    let started = false
    try {
      for await (const text of read(p, messages, signal, call, extra)) {
        started = true
        yield text
      }
      if (started) return
      failure = new ProviderError(p.name, 'temporary', 'empty answer')
    } catch (error) {
      if (!(error instanceof ProviderError) || started || error.kind === 'permanent') throw error
      failure = error
    }
  }
  throw failure ?? new Error('no provider configured')
}

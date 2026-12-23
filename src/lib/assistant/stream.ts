/** Reads a streamed reply in the browser, one JSON object per line. */
export async function readEvents<E>(res: Response, onEvent: (event: E) => void): Promise<void> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()!
    lines.filter(Boolean).forEach(l => onEvent(JSON.parse(l)))
  }
}

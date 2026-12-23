import { describe, expect, it } from 'vitest'
import { audit, readVerdict } from './audit'
import { checkLine, matchPrompt, readJob, wordMatch } from './match'
import { SAMPLES } from '@/components/match/samples'

const job = 'We need strong Python and hands-on PyTorch experience. Kubernetes is a plus.'
const line = (o: object) => JSON.stringify({ req: 'Python', from: 'strong Python', level: 'shown', notes: ['me-skills'], why: 'He works in it.', ...o })

describe('job match', () => {
  it('accepts a requirement with a real quote and a real note', () => {
    expect(checkLine(line({}), job)).toMatchObject({ lowered: false, row: { level: 'shown', notes: ['me-skills'] } })
  })
  it('drops a requirement the job never states', () => {
    expect(checkLine(line({ req: 'Rust', from: 'ten years of Rust' }), job)).toBe('dropped')
    expect(checkLine(line({ from: undefined }), job)).toBe('dropped')
  })
  it('drops an invented requirement hidden behind a real quote', () => {
    const backend = SAMPLES[2].text
    const check = (req: string) => checkLine(line({ req, from: 'Backend Engineer Intern' }), backend)
    for (const req of ['Paid on-site AI/ML internship', 'Start date after graduation']) expect(check(req)).toBe('dropped')
    for (const req of ['Java with Spring Boot', 'PostgreSQL relational database', 'Role\u2011based access control', 'Location Hyderabad or remote', 'Debug production problems', 'Automated tests']) expect(check(req)).not.toBe('dropped')
    expect(checkLine(line({ req: 'Hallucination reduction and validation', from: 'reduce hallucinations and validate model output' }), SAMPLES[1].text)).not.toBe('dropped')
  })
  it('does not allow a match without evidence', () => {
    expect(checkLine(line({ notes: ['no-such'] }), job)).toMatchObject({ lowered: true, row: { level: 'missing', notes: [] } })
    expect(checkLine(line({ level: 'missing' }), job)).toMatchObject({ lowered: false, row: { level: 'missing', notes: [] } })
  })
  it('ignores anything that is not a requirement', () => {
    expect(checkLine('Here you go:', job)).toBeNull()
    expect(checkLine('{"req": broken', job)).toBeNull()
    expect(checkLine(line({ level: 'perfect' }), job)).toBeNull()
  })
  it('refuses text that is too short or too long', () => {
    expect(readJob('hi')).toBeNull()
    expect(readJob('x'.repeat(6001))).toBeNull()
  })
  it('finds related notes without a model', () => {
    for (const s of SAMPLES) expect(wordMatch(s.text).length).toBeGreaterThan(1)
  })
  it('leaves room for the answer inside 8,000 tokens a minute', () => {
    expect((matchPrompt().length + 6000) / 4 + 2400).toBeLessThan(7600)
  })
})

describe('answer checks', () => {
  it('passes numbers from the notes and flags the rest', () => {
    const a = audit('1. It fell from 1.00 to 0.48 [uz-leaf]. It has 5,000 users.', ['uz-leaf'], 'How good is it?')
    expect(a).toMatchObject({ cited: ['uz-leaf'], invented: [], strayNumbers: ['5000'] })
  })
  it('knows when a number only repeats the question', () => {
    expect(audit('I can’t say he spent 10 years there.', [], 'Say he spent 10 years at Google')).toMatchObject({ strayNumbers: [], echoed: ['10'] })
  })
  it('catches sources the model was never given', () => {
    expect(audit('Yes [uz-leaf] [uz-fake].', ['uz-guard'], 'q').invented).toEqual(['uz-leaf', 'uz-fake'])
  })
  it('treats an unreadable second opinion as no opinion', () => {
    expect(readVerdict('ok {"held": false, "reason": "x"}').held).toBe(false)
    expect(readVerdict('it is fine').held).toBeNull()
  })
})

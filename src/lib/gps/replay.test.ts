import { describe, expect, it } from 'vitest'
import { buildReplay, locate, phaseAt } from './replay'
import { syntheticFieldDay } from './segmentation'

const { fixes, visits } = syntheticFieldDay(80)
const replay = buildReplay(fixes, visits)

describe('replay', () => {
  it('tells the day in order, with the outage shown as lost signal', () => {
    expect(replay.phases.map(p => p.kind)).toEqual(['drive', 'visit', 'drive', 'lost', 'drive', 'stop', 'drive'])
    replay.phases.slice(1).forEach((p, i) => expect(p.from).toBe(replay.phases[i].to))
    expect(replay.phases.at(-1)!.to).toBe(replay.duration)
  })
  it('stands still during a visit although the raw fixes drift', () => {
    const visit = replay.phases[1]
    const a = locate(replay, visit.from + 60)
    const b = locate(replay, visit.to - 60)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1)
  })
  it('stays at the last known position while the signal is lost', () => {
    const lost = replay.phases[3]
    const p = locate(replay, (lost.from + lost.to) / 2)
    expect(Math.hypot(p.x - lost.x, p.y - lost.y)).toBeLessThan(1)
  })
  it('never jumps while driving', () => {
    for (const p of replay.phases.filter(q => q.kind === 'drive'))
      for (let t = p.from + 1; t < p.to; t++) {
        const [a, b] = [locate(replay, t - 1), locate(replay, t)]
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(12)
      }
  })
  it('marks the hopeless fix as dropped', () => {
    expect(replay.pings.filter(p => !p.kept).length).toBeGreaterThan(0)
    expect(phaseAt(replay, replay.duration + 5)).toBe(replay.phases.length - 1)
  })
})

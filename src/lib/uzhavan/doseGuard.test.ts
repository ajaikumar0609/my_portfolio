import { describe, expect, it } from 'vitest'
import { checkDoses } from './doseGuard'

const EV = 'Mix product A at 2.5 ml per litre of water. Apply 50 kg/ha of fertiliser B. Repeat after 20 days.'
const ok = (a: string) => checkDoses(a, EV).map(d => d.supported)

describe('dose guard', () => {
  it('accepts a dose stated in the evidence', () => expect(ok('Use 2.5 ml per litre.')).toEqual([true]))
  it('blocks an invented dose', () => expect(ok('Use 20 ml per litre.')).toEqual([false]))
  it('needs the unit to match, not just the number', () => expect(ok('Use 50 g per litre.')).toEqual([false]))
  it('does not match part of a longer number', () => expect(ok('Use 5 ml per litre.')).toEqual([false]))
  it('treats ml and cc as the same unit', () => expect(ok('Use 2.5 cc per litre.')).toEqual([true]))
  it('reads Tamil units', () => expect(ok('2.5 மில்லி ஒரு லிட்டர் தண்ணீரில்')).toEqual([true]))
  it('ignores answers with no dose', () => expect(ok('Ask your agricultural officer.')).toEqual([]))
})

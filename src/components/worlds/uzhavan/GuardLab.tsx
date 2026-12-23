'use client'

import { useId, useState } from 'react'
import { checkDoses } from '@/lib/uzhavan/doseGuard'
import { LabButton } from '@/components/worlds/ui'

// Invented product and evidence, so nobody can mistake this page for spraying advice.
const EVIDENCE = 'Example product A: mix 2.5 ml per litre of water. Example fertiliser B: apply 50 kg/ha. Repeat only after 20 days.'
const TRIES = [
  { label: 'Invented dose', text: 'Spray example product A at 20 ml per litre of water.' },
  { label: 'Supported dose', text: 'Mix 2.5 ml of example product A per litre of water.' },
  { label: 'Right number, wrong unit', text: 'Apply 50 g of example fertiliser B per hectare.' },
  { label: 'Wrong product', text: 'Mix 2.5 ml of example fertiliser B per litre of water.' },
]

export default function GuardLab() {
  const id = useId()
  const [text, setText] = useState(TRIES[0].text)
  const checks = checkDoses(text, EVIDENCE)
  const blocked = checks.some(c => !c.supported)
  const fooled = text === TRIES[3].text

  return (
    <div className="grid gap-px border border-[var(--w-line)] bg-[var(--w-line)] md:grid-cols-2">
      <div className="bg-[#0a0803] p-5 md:p-8">
        <h3 className="m-0 text-[20px] font-semibold text-[#F4F1EA]">What the source page says</h3>
        <p className="m-0 mt-2 text-[16px] leading-[1.6]">{EVIDENCE}</p>
        <label htmlFor={id} className="mt-7 block text-[20px] font-semibold text-[#F4F1EA]">What the model wants to say</label>
        <textarea
          id={id}
          value={text}
          maxLength={300}
          rows={3}
          onChange={e => setText(e.target.value)}
          className="mt-3 w-full border border-[rgba(244,241,234,0.4)] bg-[#050505] p-3 text-[17px] leading-[1.5] text-[#F4F1EA]"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {TRIES.map(t => (
            <LabButton key={t.label} pressed={text === t.text} onClick={() => setText(t.text)}>{t.label}</LabButton>
          ))}
        </div>
      </div>
      <div className="flex flex-col justify-center bg-[#0a0803] p-5 md:p-8" role="status" aria-live="polite">
        <p className="m-0 text-[clamp(2rem,4vw,3.4rem)] font-bold leading-none tracking-[-0.03em]" style={{ color: blocked ? '#FF8A8A' : 'var(--w-accent)' }}>
          {blocked ? 'Blocked' : checks.length ? 'Allowed' : 'No dose found'}
        </p>
        <ul className="m-0 mt-4 list-none p-0 text-[16px] leading-[1.6] text-[rgba(244,241,234,0.85)]">
          {checks.map((c, i) => (
            <li key={i}>
              “{c.text}” {c.supported ? 'is in the source.' : 'is not in the source.'}
            </li>
          ))}
        </ul>
        {fooled && (
          <p className="m-0 mt-4 text-[16px] leading-[1.6] text-[#F4F1EA]">
            You found its known gap. The guard checks that the dose exists in the source, not that it belongs to the same product. That is the next thing to fix.
          </p>
        )}
        <p className="m-0 mt-6 text-[14px] leading-[1.5] text-[rgba(244,241,234,0.65)]">
          This is the real rule from the project, ported to TypeScript without its farm-area calculation. The products are made up. Not farming advice.
        </p>
      </div>
    </div>
  )
}

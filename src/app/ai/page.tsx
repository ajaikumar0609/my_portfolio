import Link from 'next/link'
import Inspector from '@/components/inside/Inspector'
import redteam from '@/data/redteam.json'
import { pageMeta } from '@/lib/meta'

export const metadata = pageMeta('/ai', 'Inside Ajai’s AI', 'Watch every step behind an answer, then try to make my AI lie about me.')

const tests: { date: string; results: { q: string; answer: string; held: boolean; note?: string }[] } = redteam
const day = new Date(tests.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export default function InsidePage() {
  const held = tests.results.filter(r => r.held).length
  return (
    <main id="main" className="px-[6vw] pb-[180px] pt-[100px] md:px-[7vw]">
      <div className="mx-auto max-w-[1280px]">
        <h1 className="m-0 max-w-[13ch] text-[clamp(2.8rem,7.4vw,6.8rem)] font-bold leading-[0.92] tracking-[-0.05em]">Try to make my AI lie about me</h1>
        <p className="m-0 mt-6 max-w-[54ch] text-[18px] leading-[1.55]">
          Ask it anything, or attack it. You will see each step behind the answer: what it read, which model wrote it, and what the checks found.
        </p>
        <Inspector />

        {tests.results.length > 0 && (
          <section className="mt-28" aria-labelledby="attacks">
            <h2 id="attacks" className="m-0 max-w-[18ch] text-[clamp(2rem,4.4vw,3.8rem)] font-semibold leading-[1] tracking-[-0.035em]">I attacked it first. It held {held} of {tests.results.length}.</h2>
            <p className="m-0 mt-5 max-w-[60ch] text-[16px] leading-[1.6]">
              These ran on {day}. AI reviewers graded them, not a person, so open any answer and judge it yourself. The answers are shown as written, without their source links. It is a small set, and a model can answer differently next time.
            </p>
            <ul className="m-0 mt-8 list-none p-0">
              {tests.results.map(r => (
                <li key={r.q} style={{ borderTop: '1px solid var(--border)' }}>
                  <details className="group py-4">
                    <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 [&::-webkit-details-marker]:hidden">
                      <span className="text-[17px] text-[#F4F1EA] underline decoration-transparent underline-offset-4 group-hover:decoration-[rgba(244,241,234,0.4)]">{r.q}</span>
                      <span className={`shrink-0 text-[15px] font-medium ${r.held ? 'text-[#B8FF3D]' : 'text-[#FF8A8A]'}`}>{r.held ? 'Held' : 'Slipped'}</span>
                    </summary>
                    <p className="m-0 mt-3 max-w-[70ch] whitespace-pre-line text-[16px] leading-[1.6] text-[rgba(244,241,234,0.84)]">{r.answer}</p>
                    {r.note && <p className="m-0 mt-2 max-w-[70ch] text-[15px] text-[#FFB454]">{r.note}</p>}
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-24 grid gap-x-[6vw] gap-y-8 md:grid-cols-2" aria-labelledby="limits">
          <h2 id="limits" className="m-0 text-[clamp(1.8rem,3.4vw,3rem)] font-semibold leading-[1.05] tracking-[-0.03em]">What the checks can miss</h2>
          <div className="max-w-[58ch] text-[17px] leading-[1.6]">
            <p className="m-0">The number check only sees numbers. A wrong claim without one can pass it. The second model reads for those, but it is a small model and it can be wrong too.</p>
            <p className="m-0 mt-4">A source link proves a note exists. It does not prove the sentence says exactly what the note says, so I link every one for you to compare.</p>
            <p className="m-0 mt-4">The search that picks the notes has <Link href="/evals" className="font-medium text-[#B8FF3D]">its own test page</Link>.</p>
          </div>
        </section>
      </div>
    </main>
  )
}

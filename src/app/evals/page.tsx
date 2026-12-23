import Link from 'next/link'
import { passages } from '@/data/knowledge'
import { runEvals } from '@/lib/evaluate'
import { pageMeta } from '@/lib/meta'

export const metadata = pageMeta('/evals', 'How well does the search work?', 'Test questions, results and failures for the search on this site, re-run on every build.')

const title = (id: string) => passages.find(p => p.id === id)?.title ?? id

export default function EvalsPage() {
  const { rows, answer, abstain, heldOut } = runEvals()
  const failed = rows.filter(r => !r.pass)
  const stats = [
    { v: heldOut, label: 'on questions I never tuned for', main: true },
    { v: answer, label: 'found the right passage' },
    { v: abstain, label: 'said "I don\'t know" when it should' },
  ]
  return (
    <main id="main" className="px-[6vw] pb-[160px] pt-[100px] md:px-[7vw]">
      <div className="mx-auto max-w-[1100px]">
        <h1 className="m-0 max-w-[14ch] text-[clamp(2.4rem,6vw,5rem)] font-semibold leading-[0.98] tracking-[-0.035em]">How well does the search work?</h1>
        <p className="m-0 mt-5 max-w-[60ch] text-[18px] leading-[1.55]">
          The home page search is tested with {rows.length} questions each time this site is built. If too many fail, the build stops and nothing goes live.
        </p>
        <dl className="m-0 mt-12 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr] md:items-end">
          {stats.map(s => (
            <div key={s.label} className="flex flex-col-reverse">
              <dt className="mt-2 max-w-[24ch] text-[16px] leading-[1.4] text-[rgba(244,241,234,0.78)]">{s.label}</dt>
              <dd className={`m-0 font-bold leading-none tracking-[-0.04em] text-[#F4F1EA] ${s.main ? 'text-[clamp(4rem,10vw,8rem)]' : 'text-[clamp(2.4rem,5vw,4rem)]'}`}>
                {s.v.pass}<span className="text-[rgba(244,241,234,0.45)]">/{s.v.total}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="m-0 mt-8 max-w-[62ch] text-[16px] leading-[1.6]">
          The first number is the honest one. I adjusted the search using the other questions, so those scores flatter it. This is also a small set that I wrote myself.
        </p>

        {failed.length > 0 && (
          <section className="mt-16">
            <h2 className="m-0 text-[28px] font-semibold tracking-[-0.02em]">What it still gets wrong</h2>
            <ul className="m-0 mt-4 list-none p-0">
              {failed.map(r => (
                <li key={r.q} className="py-4 text-[17px]" style={{ borderTop: '1px solid var(--border)' }}>
                  <span className="block font-medium text-[#F4F1EA]">{r.q}</span>
                  <span className="mt-1 block text-[15px] text-[rgba(244,241,234,0.75)]">
                    {r.got ? `Answered with "${r.got.title}"` : 'Said "I don\'t know"'}, but should have {r.expect ? `found "${title(r.expect[0])}"` : 'said "I don\'t know"'}.
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-16">
          <h2 className="m-0 text-[28px] font-semibold tracking-[-0.02em]">Every question</h2>
          <ul className="m-0 mt-4 list-none p-0">
            {rows.map(r => (
              <li key={r.q} className="grid gap-1 py-3 md:grid-cols-[1.2fr_1fr_90px] md:gap-6" style={{ borderTop: '1px solid var(--border)' }}>
                <Link href={`/?q=${encodeURIComponent(r.q)}`} className="text-[16px] text-[#F4F1EA] underline decoration-[rgba(244,241,234,0.35)] underline-offset-4">{r.q}</Link>
                <span className="text-[15px] text-[rgba(244,241,234,0.72)]">{r.got ? r.got.title : 'I don\'t know'}{r.heldOut ? ' (held out)' : ''}</span>
                <span className={`text-[15px] font-medium md:text-right ${r.pass ? 'text-[rgba(244,241,234,0.85)]' : 'text-[#FF8A8A]'}`}>{r.pass ? 'Correct' : 'Wrong'}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

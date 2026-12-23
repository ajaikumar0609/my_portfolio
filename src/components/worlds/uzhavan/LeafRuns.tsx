'use client'

import { useState } from 'react'

// Every training run, scored on the same photos from West Bengal: 600 healthy leaves and 120 with rust.
// Source: agri/M4_V2_AUDIT.md, reports/M4_V2_2_THREE_SEED_REPORT.md, reports/M4_V2_3_1_S1_EVALUATION.md.
const VERSIONS = [
  { name: 'First model', change: 'Perfect on familiar photos', healthy: [5.5, 0.8, 0.2], rust: [68.3, 95.8, 95.8] },
  { name: 'V2.2', change: 'Field-style photos and balanced classes', healthy: [70.3, 34, 97.3], rust: [95, 95, 81.7] },
  { name: 'V2.3', change: 'More healthy green leaves', healthy: [84.7], rust: [60] },
  { name: 'V2.3.1', change: 'Fewer of those, more weight on rust', healthy: [33.7], rust: [96.7] },
]
const PANELS = [
  { key: 'healthy', title: 'Healthy leaves recognised', goal: 80 },
  { key: 'rust', title: 'Rust recognised', goal: 90 },
] as const

export default function LeafRuns() {
  const [on, setOn] = useState<string | null>(null)
  return (
    <figure className="m-0 mt-16">
      <h3 className="m-0 max-w-[24ch] text-[clamp(1.5rem,2.6vw,2.3rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#F4F1EA]">Each fix for one class broke the other</h3>
      <p className="m-0 mt-3 max-w-[60ch] text-[16px] leading-[1.55] text-[rgba(244,241,234,0.82)]">Each dot is one training run, tested on the same photos from another region. The line is the score I wanted before switching it on.</p>
      <div className="mt-9 grid gap-x-10 gap-y-12 md:grid-cols-[190px_1fr_1fr]">
        <div aria-hidden="true" className="hidden pt-[44px] md:block">
          {VERSIONS.map(v => (
            <div key={v.name} className="flex h-[72px] flex-col justify-center">
              <span className="text-[17px] font-semibold text-[#F4F1EA]">{v.name}</span>
              <span className="mt-0.5 text-[14px] leading-[1.3] text-[rgba(244,241,234,0.72)]">{v.change}</span>
            </div>
          ))}
        </div>
        {PANELS.map(p => (
          <div key={p.key}>
            <p className="m-0 h-[44px] text-[16px] font-medium text-[#F4F1EA]">{p.title}</p>
            <div className="relative">
              <div aria-hidden="true" className="absolute bottom-[26px] top-0 w-px bg-[rgba(244,241,234,0.55)]" style={{ left: `${p.goal}%` }} />
              {VERSIONS.map(v => (
                <div key={v.name} className="relative h-[72px]">
                  <span className="absolute left-0 top-[4px] text-[14px] text-[rgba(244,241,234,0.72)] md:hidden">{v.name}</span>
                  <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-[rgba(244,241,234,0.14)]" />
                  {v[p.key].map((x, i) => {
                    const id = `${p.key}-${v.name}-${i}`
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={`${v.name}, run ${i + 1}: ${x}%`}
                        onPointerEnter={() => setOn(id)}
                        onPointerLeave={() => setOn(null)}
                        onFocus={() => setOn(id)}
                        onBlur={() => setOn(null)}
                        className="absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-transparent p-0"
                        style={{ left: `${x}%`, zIndex: on === id ? 2 : 1 }}
                      >
                        <span className="h-[13px] w-[13px] rounded-full ring-2 ring-[#050505]" style={{ background: 'var(--w-accent)' }} />
                        {on === id && <span className="pointer-events-none absolute bottom-[26px] whitespace-nowrap rounded-lg bg-[#F4F1EA] px-2.5 py-1 text-[14px] font-semibold text-[#050505]">{x}%</span>}
                      </button>
                    )
                  })}
                </div>
              ))}
              <div className="relative mt-1 h-5 text-[13px] text-[rgba(244,241,234,0.7)]" aria-hidden="true">
                <span className="absolute left-0">0%</span>
                <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${p.goal}%` }}>Goal {p.goal}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-8 max-w-[64ch] text-[15px] leading-[1.6] text-[rgba(244,241,234,0.78)]">
        Two versions were trained once, so treat their dots with care. No version passed every check, so I stopped there and the feature stayed off.
      </figcaption>
      <details className="mt-4 text-[15px]">
        <summary className="w-fit cursor-pointer text-[rgba(244,241,234,0.9)] underline decoration-[rgba(244,241,234,0.35)] underline-offset-4">Show the numbers</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="border-collapse text-left text-[rgba(244,241,234,0.85)] [&_td]:py-1.5 [&_td]:pr-8 [&_th]:py-1.5 [&_th]:pr-8 [&_th]:font-medium">
            <thead><tr><th scope="col">Version</th><th scope="col">Healthy, each run</th><th scope="col">Rust, each run</th></tr></thead>
            <tbody>{VERSIONS.map(v => <tr key={v.name}><th scope="row">{v.name}</th><td>{v.healthy.map(x => `${x}%`).join(', ')}</td><td>{v.rust.map(x => `${x}%`).join(', ')}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

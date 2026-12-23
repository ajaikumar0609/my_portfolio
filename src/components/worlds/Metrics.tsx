import type { Metric } from '@/data/content'

export default function Metrics({ items }: { items: Metric[] }) {
  return (
    <dl className="m-0 grid gap-x-14 gap-y-10 md:grid-cols-2">
      {items.map(m => (
        <div key={m.label} className="flex flex-col-reverse justify-end">
          <dt className="mt-3">
            <span className="block max-w-[30ch] text-[18px] font-medium leading-[1.35] text-[#F4F1EA]">{sentence(m.label)}</span>
            {m.note && <span className="mt-1 block max-w-[40ch] text-[15px] leading-[1.5] text-[rgba(244,241,234,0.7)]">{m.note}</span>}
          </dt>
          <dd className="m-0 text-[clamp(3.4rem,9vw,7rem)] font-bold leading-none tracking-[-0.05em]" style={{ color: 'var(--w-accent)' }}>{m.value}</dd>
        </div>
      ))}
    </dl>
  )
}

const sentence = (s: string) => (s.charAt(0) + s.slice(1).toLowerCase()).replace('macro-f1', 'macro-F1').replace(/^V1 /, 'V1 ')

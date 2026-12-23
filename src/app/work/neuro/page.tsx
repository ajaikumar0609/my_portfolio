import WorldShell from '@/components/worlds/WorldShell'
import Metrics from '@/components/worlds/Metrics'
import { Beats, Section } from '@/components/worlds/ui'
import { projects } from '@/data/content'
import { neuro } from '@/data/worlds'
import { pageMeta } from '@/lib/meta'

const project = projects.find(p => p.id === 'neuro')!
export const metadata = pageMeta('/work/neuro', 'Brain MRI GAN study', project.summary)

const LO = 0.76
const HI = 0.92
const x = (v: number) => ((v - LO) / (HI - LO)) * 100
const maxFid = 200

export default function NeuroPage() {
  return (
    <WorldShell id="neuro">
      <Section id="leak" label="What I found"><Metrics items={project.metrics} /></Section>
      <Section id="control" label="Did GAN images help? Not against a fair control">
        <figure className="m-0">
          <ul className="m-0 list-none p-0">
            {neuro.conditions.map(c => {
              const best = c.id === 'C'
              return (
                <li key={c.id} className="grid gap-2 py-5 md:grid-cols-[280px_1fr_150px] md:items-center md:gap-8" style={{ borderTop: '1px solid var(--w-line)' }}>
                  <span className="text-[17px] font-medium text-[#F4F1EA]">{c.label}</span>
                  <span aria-hidden="true" className="relative block h-7">
                    <span className="absolute inset-x-0 top-1/2 h-px bg-[rgba(244,241,234,0.15)]" />
                    <span className="absolute top-1/2 h-[3px] -translate-y-1/2" style={{ left: `${x(c.acc - c.sd)}%`, width: `${x(c.acc + c.sd) - x(c.acc - c.sd)}%`, background: best ? 'var(--w-accent)' : 'rgba(244,241,234,0.5)' }} />
                    <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${x(c.acc)}%`, background: best ? 'var(--w-accent)' : '#F4F1EA' }} />
                  </span>
                  <span className="text-[17px] text-[#F4F1EA] md:text-right">{c.acc.toFixed(3)} <span className="text-[rgba(244,241,234,0.65)]">± {c.sd.toFixed(3)}</span></span>
                </li>
              )
            })}
          </ul>
          <figcaption className="mt-4 max-w-[64ch] text-[15px] leading-[1.55] text-[rgba(244,241,234,0.72)]">
            Test accuracy on 492 real images, mean and standard deviation over 3 seeds. The axis runs from {LO} to {HI}, not from zero.
          </figcaption>
        </figure>
      </Section>
      <Section label="Image quality, lower is better">
        <figure className="m-0">
          <ul className="m-0 list-none p-0">
            {neuro.fid.map(f => (
              <li key={f.label} className="grid gap-2 py-3 md:grid-cols-[280px_1fr_70px] md:items-center md:gap-8">
                <span className="text-[17px] text-[#F4F1EA]">{f.label}</span>
                <span aria-hidden="true" className="block h-4 bg-[rgba(244,241,234,0.07)]">
                  <span className="block h-full" style={{ width: `${(f.value / maxFid) * 100}%`, background: f.label.includes('mine') ? 'var(--w-accent)' : 'rgba(244,241,234,0.55)' }} />
                </span>
                <span className="text-[17px] text-[#F4F1EA] md:text-right">{f.value}</span>
              </li>
            ))}
          </ul>
          <figcaption className="mt-4 max-w-[64ch] text-[15px] leading-[1.55] text-[rgba(244,241,234,0.72)]">FID against real test images, averaged over 3 generation seeds.</figcaption>
        </figure>
      </Section>
      <Section label="The story"><Beats beats={neuro.beats} /></Section>
      <Section label="What this study cannot tell you">
        <ul className="m-0 max-w-[62ch] list-disc pl-5 text-[17px] leading-[1.6] text-[rgba(244,241,234,0.88)]">
          {neuro.limits.map(l => <li key={l} className="mt-3">{l}</li>)}
        </ul>
        <p className="m-0 mt-8 text-[15px] text-[rgba(244,241,234,0.7)]">Data: Brain Tumor MRI Dataset by Masoud Nickparvar, Kaggle.</p>
      </Section>
    </WorldShell>
  )
}

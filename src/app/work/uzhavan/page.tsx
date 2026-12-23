import WorldShell from '@/components/worlds/WorldShell'
import { Beats, Section } from '@/components/worlds/ui'
import GuardLab from '@/components/worlds/uzhavan/GuardLab'
import LeafRuns from '@/components/worlds/uzhavan/LeafRuns'
import Metrics from '@/components/worlds/Metrics'
import { TAMIL_FONT } from '@/components/worlds/uzhavan/tamil'
import { projects } from '@/data/content'
import { uzhavan } from '@/data/worlds'
import { pageMeta } from '@/lib/meta'

const project = projects.find(p => p.id === 'uzhavan')!

export const metadata = pageMeta('/work/uzhavan', 'Uzhavan AI', project.summary)

export default function UzhavanPage() {
  return (
    <WorldShell
      id="uzhavan"
      heroExtra={<p lang="ta" className="m-0 mt-5" style={{ fontFamily: TAMIL_FONT, fontSize: 'clamp(1.6rem, 3.4vw, 2.6rem)', lineHeight: 1.7, color: 'var(--w-accent)' }}>உழவன்</p>}
    >
      <Section id="guard" label="Try to get a fake dose past the guard"><GuardLab /></Section>
      <Section label="The story"><Beats beats={uzhavan.beats} /></Section>
      <Section id="leaf" label="Leaf disease: tested away from home"><Metrics items={project.metrics} /><LeafRuns /></Section>
      <Section label="Checking someone else's models">
        <p className="m-0 max-w-[60ch] text-[clamp(1.05rem,1.5vw,1.35rem)] leading-[1.55] text-[rgba(244,241,234,0.9)]">{uzhavan.satellite}</p>
      </Section>
    </WorldShell>
  )
}

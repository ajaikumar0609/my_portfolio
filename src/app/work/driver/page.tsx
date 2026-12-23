import WorldShell from '@/components/worlds/WorldShell'
import { Beats, Section } from '@/components/worlds/ui'
import DriverLab from '@/components/worlds/driver/DriverLab'
import { projects } from '@/data/content'
import { driver } from '@/data/worlds'
import { pageMeta } from '@/lib/meta'

const project = projects.find(p => p.id === 'driver')!
export const metadata = pageMeta('/work/driver', 'Driver Monitoring', project.summary)

export default function DriverPage() {
  return (
    <WorldShell id="driver">
      <Section id="live" label="Try it on yourself"><DriverLab /></Section>
      <Section label="The story"><Beats beats={driver.beats} /></Section>
    </WorldShell>
  )
}

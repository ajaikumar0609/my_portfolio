import { pageMeta } from '@/lib/meta'
import WorldShell from '@/components/worlds/WorldShell'
import LiveMap from '@/components/worlds/yamini/LiveMap'
import YaminiSections from '@/components/worlds/yamini/YaminiSections'
import { projects } from '@/data/content'
import { EvidenceFigure } from '@/components/worlds/Evidence'
import { screenshots } from '@/data/screenshots'

const project = projects.find(p => p.id === 'yamini')!

export const metadata = pageMeta('/work/yamini', 'Yamini Infotech ERP', project.summary)

export default function YaminiPage() {
  const hero = screenshots.yamini.find(s => s.role === 'hero')
  return (
    <WorldShell
      id="yamini"
      stage={<LiveMap className="relative -mx-[6vw] h-[64svh] md:absolute md:inset-0 md:mx-0 md:h-[100svh]" />}
      screen={hero && <EvidenceFigure shot={hero} sizes="88vw" />}
    >
      <YaminiSections />
    </WorldShell>
  )
}

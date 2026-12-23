import { pageMeta } from '@/lib/meta'
import WorldShell from '@/components/worlds/WorldShell'
import KavyaSections from '@/components/worlds/kavya/KavyaSections'
import { projects } from '@/data/content'
import { EvidenceFigure } from '@/components/worlds/Evidence'
import { screenshots } from '@/data/screenshots'

const kavyaProject = projects.find(p => p.id === 'kavya')!

export const metadata = pageMeta('/work/kavya', 'Kavya Transports', kavyaProject.summary)

export default function KavyaPage() {
  const hero = screenshots.kavya.find(s => s.role === 'hero')
  return (
    <WorldShell
      id="kavya"
      screen={hero && <EvidenceFigure shot={hero} sizes="88vw" />}
    >
      <KavyaSections />
    </WorldShell>
  )
}

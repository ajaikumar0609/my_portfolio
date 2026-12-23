import { pageMeta } from '@/lib/meta'
import WorkList from '@/components/WorkList'

export const metadata = pageMeta('/work', 'Work', 'Grounded LLM systems, generative vision research, real-time computer vision and production backends by Ajai Kumar.')

export default function WorkPage() {
  return (
    <main id="main">
      <h1 className="sr-only">Work by Ajai Kumar</h1>
      <WorkList standalone />
    </main>
  )
}

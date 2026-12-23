import { pageMeta } from '@/lib/meta'
import AboutSection from '@/components/AboutSection'
import ExperienceSection from '@/components/ExperienceSection'

export const metadata = pageMeta('/about', 'About', 'Ajai Kumar is an AI engineer and a final-year Computer Science and AI student at Karunya Institute of Technology and Sciences.')

export default function AboutPage() {
  return (
    <main id="main">
      <h1 className="sr-only">About Ajai Kumar</h1>
      <AboutSection />
      <ExperienceSection />
    </main>
  )
}

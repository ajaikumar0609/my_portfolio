import Hero from '@/components/Hero'
import WorkList from '@/components/WorkList'
import StackList from '@/components/StackList'
import AboutSection from '@/components/AboutSection'
import ExperienceSection from '@/components/ExperienceSection'
import ContactSection from '@/components/ContactSection'

export default function Home() {
  return (
    <main id="main">
      <Hero />
      <WorkList />
      <StackList />
      <ExperienceSection />
      <AboutSection />
      <ContactSection />
    </main>
  )
}

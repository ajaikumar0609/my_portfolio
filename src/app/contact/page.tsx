import { pageMeta } from '@/lib/meta'
import ContactSection from '@/components/ContactSection'

export const metadata = pageMeta('/contact', 'Contact', 'Get in touch with Ajai Kumar by email, LinkedIn or GitHub, or download the resume.')

export default function ContactPage() {
  return (
    <main id="main">
      <h1 className="sr-only">Contact Ajai Kumar</h1>
      <ContactSection />
    </main>
  )
}

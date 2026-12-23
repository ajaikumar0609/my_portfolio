'use client'

import Link from 'next/link'
import NoteSphere from '@/components/ask/NoteSphere'
import ContactLink from '@/components/contact/ContactLink'
import CopyEmail from '@/components/contact/CopyEmail'
import { person } from '@/data/content'
import { useReduced } from '@/lib/useReduced'

const sans = { fontFamily: 'var(--font-space-grotesk), sans-serif' } as const

const EMAIL_ID = 'contact-email-text'
const hostPath = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '')

export default function ContactSection() {
  const reduced = useReduced()

  return (
    <section
      id="contact"
      data-nav="contact"
      aria-label="Contact"
      className="relative flex min-h-[100svh] w-full flex-col justify-end overflow-hidden px-[6vw] pb-[130px] pt-[48svh] md:pt-[8svh] md:px-[7vw]"
      style={{ borderTop: '1px solid var(--border)' }}
    >
      <div data-field="map" aria-hidden="true" className="pointer-events-none absolute left-[6vw] top-[12svh] h-[36svh] w-[88vw] md:left-[4vw] md:top-[6svh] md:h-[42svh] md:w-[46vw]">
        {!reduced && <NoteSphere trace={null} reduced={reduced} />}
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[1400px] gap-8 md:grid-cols-[1.05fr_1fr] md:items-end md:gap-14">
        <div className="min-w-0">
          <h2
            className="m-0 text-[22vw] md:text-[clamp(3.4rem,11.5vw,11rem)]"
            style={{ ...sans, fontWeight: 700, lineHeight: 0.86, letterSpacing: '-0.05em', color: '#F4F1EA' }}
          >
            <span className="block">Let&apos;s</span>
            <span className="block">build.</span>
          </h2>
          <p className="m-0 mt-5" style={{ ...sans, fontSize: 17, color: 'rgba(244,241,234,0.88)' }}>
            Ajai Kumar, AI engineer, India
          </p>
          <Link href="/match" className="mt-3 inline-flex min-h-[44px] items-center text-[17px] font-medium text-[#F4F1EA] underline decoration-[#B8FF3D] decoration-2 underline-offset-[6px]">Check your job description against my work</Link>
        </div>

        <div className="min-w-0">
          <nav aria-label="Contact links">
            <ContactLink label="Email" hint={person.email} hintId={EMAIL_ID} href={`mailto:${person.email}`} cursor="email" reduced={reduced} />
            <ContactLink label="LinkedIn" hint={hostPath(person.linkedin)} href={person.linkedin} cursor="email" reduced={reduced} external />
            <ContactLink label="GitHub" hint={hostPath(person.github)} href={person.github} cursor="github" reduced={reduced} external />
            <ContactLink label="Resume" hint="PDF" href={person.resume} cursor="resume" reduced={reduced} external download />
            <div style={{ borderTop: '1px solid var(--border)' }} />
          </nav>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <CopyEmail email={person.email} targetId={EMAIL_ID} />
            <p className="m-0" style={{ ...sans, fontSize: 14, color: 'rgba(244,241,234,0.66)' }}>
              © 2026 Ajai Kumar
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

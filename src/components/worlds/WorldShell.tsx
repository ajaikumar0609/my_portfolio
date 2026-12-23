import Link from 'next/link'
import { ViewTransition, type CSSProperties, type ReactNode } from 'react'
import { projects, type ProjectId } from '@/data/content'
import { worldTheme } from '@/data/worlds'
import { logos } from '@/data/screenshots'
import { LogoPlate } from '@/components/worlds/Evidence'


const SHORT: Record<ProjectId, string> = { uzhavan: 'Uzhavan', neuro: 'Brain MRI', driver: 'Driver', yamini: 'Yamini', kavya: 'Kavya' }

// Common frame for every project: the particles form the project's shape beside its title, then its own sections follow.
export default function WorldShell({
  id,
  heroExtra,
  stage,
  screen,
  children,
}: {
  id: ProjectId
  heroExtra?: ReactNode
  /** Replaces the particle shape in the opening. */
  stage?: ReactNode
  /** The strongest real screenshot, unfolding under the opening. */
  screen?: ReactNode
  children: ReactNode
}) {
  const p = projects.find(x => x.id === id)!
  const theme = worldTheme[id]
  const logo = (logos as Partial<Record<string, (typeof logos)['uzhavan']>>)[id]
  const next = projects[(projects.findIndex(x => x.id === id) + 1) % projects.length]

  return (
    <main
      id="main"
      data-world={id}
      className="min-h-screen w-full overflow-x-clip"
      style={{ ['--w-accent' as string]: theme.accent, ['--w-line' as string]: theme.line } as CSSProperties}
    >
      <header className="relative px-[6vw] pb-[8svh] pt-[22px] md:min-h-[100svh] md:px-[7vw] md:pb-[140px]">
        <nav aria-label="Projects" className="relative z-10 flex flex-wrap items-center gap-x-5 pr-[110px] text-[14px]">
          <Link href="/#work" data-cursor="project" className="flex min-h-[44px] items-center text-[rgba(244,241,234,0.8)] hover:text-[#F4F1EA]">
            All work
          </Link>
          {projects.map(q => (
            <Link
              key={q.id}
              href={`/work/${q.id}`}
              aria-current={q.id === id ? 'page' : undefined}
              className="hidden min-h-[44px] items-center hover:text-[#F4F1EA] md:flex"
              style={{ color: q.id === id ? theme.accent : 'rgba(244,241,234,0.7)' }}
            >
              {SHORT[q.id]}
            </Link>
          ))}
        </nav>

        {stage && <div data-field="dust" aria-hidden="true" className="absolute inset-0 -z-10" />}
        {stage ?? <div data-field={id} aria-hidden="true" className={`pointer-events-none relative mx-auto mt-2 h-[40svh] w-full md:absolute md:top-[9svh] md:m-0 md:h-[76svh] ${id === 'neuro' ? 'md:right-[2vw] md:w-[42vw]' : 'md:right-[3vw] md:w-[50vw]'}`} />}

        <div className="relative z-10 mt-4 md:mt-[clamp(40px,13svh,150px)] md:max-w-[46vw]">
          <div className="flex items-center gap-3">
            {logo && <LogoPlate src={logo.src} alt={logo.alt} size={44} />}
            <p className="m-0 text-[16px]" style={{ color: theme.accent }}>{sentence(p.category)}</p>
          </div>
          {heroExtra}
          <ViewTransition name={`title-${id}`} share="title" default="none">
            <h1 className="m-0 mt-4 w-fit text-[clamp(2.7rem,6.4vw,6.6rem)] font-bold leading-[0.92] tracking-[-0.045em] text-[#F4F1EA]">{p.name}</h1>
          </ViewTransition>
          <p className="m-0 mt-6 max-w-[30ch] text-[clamp(1.15rem,1.7vw,1.55rem)] leading-[1.35] text-[rgba(244,241,234,0.9)]">{p.tagline}</p>
          <p className="m-0 mt-5 text-[15px] text-[rgba(244,241,234,0.72)]">
            <span style={{ color: theme.accent }}>{sentence(p.status)}</span>
            {p.period && <span className="ml-4">{p.period}</span>}
          </p>
          <p className="m-0 mt-2 max-w-[52ch] text-[15px] leading-[1.6] text-[rgba(244,241,234,0.72)]">{p.stack.join(', ')}</p>
        </div>
      </header>

      <div data-field="dust">
        {screen && <div className="unfold px-[6vw] pb-[10svh] md:px-[7vw]">{screen}</div>}
        {children}
      </div>

      <footer className="relative px-[6vw] pb-[170px] pt-[10svh] md:px-[7vw]" style={{ borderTop: `1px solid ${theme.line}` }}>
        <Link href={`/work/${next.id}`} data-cursor="project" className="grid items-center gap-6 md:grid-cols-2">
          <span>
            <span className="block text-[16px] text-[rgba(244,241,234,0.7)]">Next project</span>
            <span className="mt-3 block text-[clamp(2.2rem,5.4vw,5rem)] font-bold leading-[0.98] tracking-[-0.04em] text-[#F4F1EA]">{next.name}</span>
          </span>
          <span data-field={next.id} aria-hidden="true" className="block h-[40svh] md:h-[62svh]" />
        </Link>
      </footer>
    </main>
  )
}

const sentence = (s: string) => (s.charAt(0) + s.slice(1).toLowerCase()).replace('llm', 'LLM').replace(' · ', ', ')

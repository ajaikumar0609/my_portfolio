import Image from 'next/image'
import Link from 'next/link'
import { ViewTransition, type ReactNode } from 'react'
import { projects, type ProjectId } from '@/data/content'
import { screenshots } from '@/data/screenshots'
import { worldTheme } from '@/data/worlds'
import LiveMap from '@/components/worlds/yamini/LiveMap'

// Each project gets a pinned scene. The light on the other side of the text forms its shape.

const NOTE: Record<ProjectId, ReactNode> = {
  uzhavan: 'My leaf model scored 1.00 on familiar photos and 0.48 on photos from another region. I kept it switched off.',
  neuro: '67% of the public test images had a near-copy in the training data. I rebuilt the split and ran every experiment again.',
  driver: 'Six points around the eye decide if a driver is falling asleep. Turn on your camera and test it. The video never leaves your browser.',
  yamini: 'Live tracking for a field team. My algorithm turns noisy GPS into a clean route, finds each stop, and says so when the signal is lost.',
  kavya: 'Trips, vehicles, GPS, documents and billing for a transport company, in one platform.',
}

function Screen({ id }: { id: ProjectId }) {
  if (id !== 'kavya') return null
  const s = screenshots[id][0]
  return <Image src={s.src} alt={s.alt} width={s.width} height={s.height} sizes="(max-width: 768px) 88vw, 420px" className="mt-7 block h-auto w-full max-w-[380px]" />
}

export default function WorkList({ standalone = false }: { standalone?: boolean }) {
  return (
    <section id="work" data-nav="work" aria-labelledby="work-h" className={standalone ? 'pb-[120px] pt-[110px]' : 'pt-[16svh]'}>
      <div className="px-[6vw] md:px-[7vw]">
        <h2 id="work-h" className="gain m-0 max-w-[13ch] text-[clamp(2.8rem,8.4vw,8.4rem)] font-bold leading-[0.9] tracking-[-0.05em]">
          Five projects, and what went wrong
        </h2>
      </div>
      <ol className="m-0 list-none p-0">
        {projects.map((p, i) => {
          const flip = i % 2 === 1
          const wide = p.id === 'yamini'
          return (
            <li key={p.id} className="relative overflow-x-clip md:h-[175vh]">
              <div className={`px-[6vw] pb-16 pt-10 md:sticky md:top-0 md:h-[100svh] md:px-[7vw] md:py-0 ${wide ? '' : 'md:grid md:grid-cols-2 md:items-center md:gap-[4vw]'}`}>
                {wide ? (
                  <>
                    <div data-field="dust" aria-hidden="true" className="absolute inset-0 -z-10" />
                    <LiveMap className="relative -mx-[6vw] h-[64svh] md:absolute md:inset-0 md:mx-0 md:h-auto" />
                  </>
                ) : (
                  <div data-field={p.id} aria-hidden="true" className={`h-[48svh] md:h-[94svh] ${flip ? 'md:-ml-[6vw]' : 'md:order-2 md:-mr-[6vw]'}`} />
                )}
                <div className={wide ? 'pointer-events-none relative mt-8 md:mt-0 md:max-w-[560px] md:pt-[16svh] [&_a]:pointer-events-auto' : 'md:pb-[70px]'}>
                  <p className="m-0 text-[17px]" style={{ color: worldTheme[p.id].accent }}>
                    {p.category.charAt(0) + p.category.slice(1).toLowerCase().replace('llm', 'LLM')}
                  </p>
                  <ViewTransition name={`title-${p.id}`} share="title" default="none">
                    <h3 className="m-0 mt-3 w-fit text-[clamp(2.4rem,5.2vw,5.4rem)] font-bold leading-[0.94] tracking-[-0.045em] text-[#F4F1EA]">{p.name}</h3>
                  </ViewTransition>
                  <p className="m-0 mt-5 max-w-[40ch] text-[clamp(1.05rem,1.35vw,1.3rem)] leading-[1.5] text-[rgba(244,241,234,0.88)]">{NOTE[p.id]}</p>
                  <Screen id={p.id} />
                  <Link
                    href={`/work/${p.id}`}
                    aria-label={`${p.id === 'driver' ? 'Open the live demo' : 'Read the case study'}: ${p.name}`}
                    className="mt-7 inline-flex min-h-[50px] items-center rounded-full bg-[#F4F1EA] px-7 text-[16px] font-semibold text-[#050505] transition-transform duration-200 hover:scale-[1.03] active:scale-95"
                  >
                    {p.id === 'driver' ? 'Open the live demo' : 'Read the case study'}
                  </Link>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

import Link from 'next/link'
import { projects, stack, type StackCategory } from '@/data/content'

const ORDER: StackCategory[] = ['AI / ML', 'BACKEND', 'DATA', 'MOBILE & WEB', 'LANGUAGES & TOOLS']
const HEAD: Record<StackCategory, string> = { 'AI / ML': 'AI and machine learning', BACKEND: 'Backend', DATA: 'Data', 'MOBILE & WEB': 'Mobile and web', 'LANGUAGES & TOOLS': 'Languages and testing' }
const SHORT: Record<string, string> = { uzhavan: 'Uzhavan', neuro: 'Brain MRI', driver: 'Driver', yamini: 'Yamini', kavya: 'Kavya' }

export default function StackList() {
  return (
    <section id="stack" data-nav="stack" data-field="dust" aria-labelledby="stack-h" className="px-[6vw] py-[12svh] md:px-[7vw]" style={{ borderTop: '1px solid var(--border)' }}>
      <div className="mx-auto max-w-[1400px]">
        <h2 id="stack-h" className="gain m-0 text-[clamp(2.4rem,6vw,5.6rem)] font-semibold leading-[0.95] tracking-[-0.035em]">Tools, with proof</h2>
        <p className="m-0 mt-4 max-w-[46ch] text-[17px] leading-[1.5]">Each one links to a project where I used it.</p>
        <div className="mt-12 grid gap-x-14 gap-y-12 md:grid-cols-2">
          {ORDER.map(c => (
            <div key={c} className={c === 'AI / ML' ? 'md:col-span-2' : ''}>
              <h3 className="m-0 text-[20px] font-semibold text-[#F4F1EA]">{HEAD[c]}</h3>
              <ul className={`m-0 mt-4 list-none p-0 ${c === 'AI / ML' ? 'md:grid md:grid-cols-2 md:gap-x-14' : ''}`}>
                {stack.filter(t => t.category === c).map(t => (
                  <li key={t.name} className="py-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <span className="block text-[17px] font-medium text-[#F4F1EA]">{t.name}</span>
                    <span className="mt-0.5 block text-[15px] text-[rgba(244,241,234,0.7)]">{t.use}</span>
                    <span className="flex flex-wrap gap-x-4 text-[14px]">
                      {t.usedIn.map(id =>
                        projects.some(p => p.id === id) ? (
                          <Link key={id} href={`/work/${id}`} className="py-1.5 text-[rgba(244,241,234,0.85)] underline underline-offset-4 hover:text-[#F4F1EA]">{SHORT[id]}</Link>
                        ) : (
                          <Link key={id} href="/about#experience" className="py-1.5 text-[rgba(244,241,234,0.85)] underline underline-offset-4 hover:text-[#F4F1EA]">Internship</Link>
                        ),
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

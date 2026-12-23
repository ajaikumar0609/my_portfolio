import JobMatch from '@/components/match/JobMatch'
import { pageMeta } from '@/lib/meta'

export const metadata = pageMeta('/match', 'Does Ajai fit your job?', 'Paste a job description. See what Ajai’s work proves, what it only partly covers, and what is missing.')

export default function MatchPage() {
  return (
    <main id="main" className="px-[6vw] pb-[180px] pt-[100px] md:px-[7vw]">
      <div className="mx-auto max-w-[1280px]">
        <h1 className="m-0 max-w-[12ch] text-[clamp(2.8rem,7.4vw,6.8rem)] font-bold leading-[0.92] tracking-[-0.05em]">Does Ajai fit your job?</h1>
        <p className="m-0 mt-6 max-w-[52ch] text-[18px] leading-[1.55]">
          Paste a job description. My AI finds each requirement, then shows the proof from my work, or says plainly that there is none.
        </p>
        <JobMatch />
      </div>
    </main>
  )
}

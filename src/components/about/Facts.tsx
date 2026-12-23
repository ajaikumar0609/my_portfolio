import { education, person } from '@/data/content'

const sans = { fontFamily: 'var(--font-space-grotesk), sans-serif' } as const

const row = (label: string, value: string) => (
  <div className="grid gap-1 py-4 md:grid-cols-[130px_1fr] md:gap-6" style={{ borderTop: '1px solid var(--border)' }}>
    <dt style={{ ...sans, fontSize: 15, color: 'rgba(244,241,234,0.68)' }}>{label}</dt>
    <dd className="m-0" style={{ ...sans, fontSize: 'clamp(1rem, 1.3vw, 1.2rem)', color: '#F4F1EA', lineHeight: 1.4 }}>{value}</dd>
  </div>
)

// Quiet hairline-ruled facts. Everything here comes from content.ts (resume).
export default function Facts() {
  return (
    <div className="max-w-[640px]">
      <p className="m-0 max-w-[52ch]" style={{ ...sans, fontSize: 'clamp(1rem, 1.25vw, 1.15rem)', lineHeight: 1.55, color: 'rgba(244,241,234,0.82)' }}>
        I study Computer Science and AI, and I build the whole system: the model, the checks around it, and the backend
        that serves it. Before the AI work I built an ERP and a fleet platform for business clients.
      </p>

      <dl className="m-0 mt-8">
        {row('Studying', 'Computer Science and Artificial Intelligence')}
        {row('College', education.school)}
        {row('Based in', person.location)}
        {row('Programme', `Started ${education.started}, expected ${education.expected}`)}
        <div style={{ borderTop: '1px solid var(--border)' }} />
      </dl>
    </div>
  )
}

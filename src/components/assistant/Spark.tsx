/** The launcher's mark: the core with one dot for each of the six groups of notes. */
const DOTS = ['#D8B35A', '#C3A6FF', '#FF8A8A', '#FF9B6A', '#4DE8FF', '#F4F1EA']

export default function Spark({ busy = false }: { busy?: boolean }) {
  return (
    <svg viewBox="-16 -16 32 32" width="30" height="30" aria-hidden="true" className={`spark ${busy ? 'spark-busy' : ''}`}>
      <circle r="4.4" fill="#B5FF55" />
      <g>
        {DOTS.map((c, i) => {
          const a = (i / 6) * Math.PI * 2
          const r = i % 2 ? 12.4 : 10
          return <circle key={c} cx={(Math.cos(a) * r).toFixed(2)} cy={(Math.sin(a) * r).toFixed(2)} r={i % 2 ? 1.5 : 2.1} fill={c} />
        })}
      </g>
    </svg>
  )
}

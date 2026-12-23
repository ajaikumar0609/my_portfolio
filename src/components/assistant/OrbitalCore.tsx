export default function OrbitalCore({ size = 28, busy = false }: { size?: number; busy?: boolean }) {
  return (
    <span aria-hidden="true" className={`core ${busy ? 'core-busy' : ''}`} style={{ width: size, height: size }}>
      <span className="core-glow" />
      <span className="core-tilt"><span className="core-ring"><span className="core-dot" /></span></span>
      <span className="core-tilt"><span className="core-ring" /></span>
      <span className="core-fast"><span><span className="core-dot" /></span></span>
    </span>
  )
}

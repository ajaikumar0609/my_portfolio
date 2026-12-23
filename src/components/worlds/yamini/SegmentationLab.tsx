'use client'

import { useMemo, useState } from 'react'
import { LabButton, LabFrame, LiveStatus, RangeField } from '@/components/worlds/ui'
import {
  FIELD_DAY,
  PRODUCTION,
  deriveRoutePathSegments,
  deriveRouteSegments,
  preprocessGps,
  syntheticFieldDay,
  toMetres,
  trailDistanceKm,
  type GpsFix,
  type LatLng,
  type RouteSegment,
} from '@/lib/gps/segmentation'

type SegmentType = RouteSegment['type']
type Layer = 'both' | 'raw' | 'clean'

const mono = { fontFamily: 'var(--font-ibm-plex-mono), monospace' } as const
const dim = 'rgba(244,241,234,0.7)'
const label = { ...mono, fontSize: 11, letterSpacing: '0.18em', color: dim } as const

const TYPES: SegmentType[] = ['MOVING', 'STATIONARY', 'CUSTOMER_DWELL']
const COLOR: Record<SegmentType, string> = { MOVING: '#F4F1EA', STATIONARY: '#8FB8DE', CUSTOMER_DWELL: 'var(--w-accent)' }
const GLYPH: Record<SegmentType, string> = { MOVING: '━', STATIONARY: '◆', CUSTOMER_DWELL: '■' }
const NAME: Record<SegmentType, string> = { MOVING: 'moving', STATIONARY: 'stationary', CUSTOMER_DWELL: 'customer dwell' }

const DEFAULT_NOISE_M = 80
const W = 320
const H = 240
const VIEWS = {
  day: { x: 0, y: 40, width: 2000 },
  stop: { x: FIELD_DAY.customer[0] - 220, y: FIELD_DAY.customer[1] - 165, width: 440 },
}

const clock = (ms: number) => {
  const s = Math.round(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const spoken = (s: number) => (s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`)
const latLng = (p: GpsFix): LatLng => [p.latitude, p.longitude]

export default function SegmentationLab() {
  const [noise, setNoise] = useState(DEFAULT_NOISE_M)
  const [dwell, setDwell] = useState(PRODUCTION.stopMinDurationSec)
  const [gap, setGap] = useState(PRODUCTION.maxPointGapSec)
  const [aware, setAware] = useState(true)
  const [layer, setLayer] = useState<Layer>('both')
  const [zoomed, setZoomed] = useState(false)

  const reset = () => {
    setNoise(DEFAULT_NOISE_M)
    setDwell(PRODUCTION.stopMinDurationSec)
    setGap(PRODUCTION.maxPointGapSec)
    setAware(true)
  }
  const isDefault = noise === DEFAULT_NOISE_M && dwell === PRODUCTION.stopMinDurationSec && gap === PRODUCTION.maxPointGapSec && aware

  const day = useMemo(() => {
    const { fixes, visits } = syntheticFieldDay(noise)
    const raw = [...fixes].sort((a, b) => a.timestamp - b.timestamp)
    return { raw, visits, clean: preprocessGps(fixes), rawKm: trailDistanceKm(raw) }
  }, [noise])

  const result = useMemo(() => {
    const config = {
      ...PRODUCTION,
      stopMinDurationSec: dwell,
      maxPointGapSec: gap,
      // Cap = floor turns the accuracy-aware radius into a fixed 50 m one.
      stationaryRadiusMaxM: aware ? PRODUCTION.stationaryRadiusMaxM : PRODUCTION.stationaryRadiusM,
    }
    const segments = deriveRouteSegments(day.raw, day.visits, config)
    const pieces = deriveRoutePathSegments(day.raw, config)
    const byTime = new Map(day.clean.map(p => [p.timestamp, p]))
    const stops = segments.flatMap(s => {
      const first = byTime.get(s.startUtc)
      const last = byTime.get(s.endUtc)
      return s.type === 'MOVING' || !first || !last ? [] : [{ type: s.type, first: latLng(first), last: latLng(last) }]
    })
    const outages = day.clean.flatMap((p, i) => {
      const prev = day.clean[i - 1]
      return prev && p.timestamp - prev.timestamp > gap * 1000 ? [{ start: prev.timestamp, end: p.timestamp }] : []
    })
    const movingKm = segments.reduce((km, s) => (s.type === 'MOVING' ? km + s.distanceKm : km), 0)
    return { segments, pieces, stops, outages, movingKm }
  }, [day, dwell, gap, aware])

  const { segments, pieces, stops, outages, movingKm } = result
  const view = zoomed ? VIEWS.stop : VIEWS.day
  const scale = W / view.width
  const project = (p: LatLng): [number, number] => {
    const [x, y] = toMetres(p)
    return [(x - view.x) * scale, H - (y - view.y) * scale]
  }
  const line = (points: LatLng[]) => points.map(p => project(p).map(n => n.toFixed(1)).join(',')).join(' ')
  const kept = new Set(day.clean)
  const [cx, cy] = [(FIELD_DAY.customer[0] - view.x) * scale, H - (FIELD_DAY.customer[1] - view.y) * scale]

  const radii = aware ? [PRODUCTION.stationaryRadiusM, PRODUCTION.stationaryRadiusMaxM] : [PRODUCTION.stationaryRadiusM]

  const t0 = day.clean[0].timestamp
  const total = day.clean[day.clean.length - 1].timestamp - t0
  const pct = (ms: number) => `${((ms / total) * 100).toFixed(3)}%`

  const summary = segments
    .map(s => `${NAME[s.type]} ${spoken(s.durationSeconds)}${s.type === 'MOVING' ? `, ${s.distanceKm.toFixed(2)} km` : ''}`)
    .join('; ')

  return (
    <LabFrame
      title="ROUTE SEGMENTATION · GPS TRAIL TO SEGMENTS"
      kind="simulated-data"
      caption="The production route-segmentation algorithm from the ERP backend, ported from Python to TypeScript and running in your browser on synthetic data. The trail is generated from a seeded random source on an abstract plane measured in metres; it is not a real place, person or customer."
    >
      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0">
          <div role="group" aria-label="Map layers and zoom" className="mb-3 flex flex-wrap gap-2">
            <LabButton pressed={layer === 'both'} onClick={() => setLayer('both')}>OVERLAY</LabButton>
            <LabButton pressed={layer === 'raw'} onClick={() => setLayer('raw')}>RAW</LabButton>
            <LabButton pressed={layer === 'clean'} onClick={() => setLayer('clean')}>CLEANED</LabButton>
            <LabButton pressed={zoomed} onClick={() => setZoomed(z => !z)}>ZOOM TO CUSTOMER</LabButton>
          </div>

          <div style={{ border: '1px solid var(--w-line)', background: '#050805' }}>
            <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-hidden" aria-hidden="true">
              {zoomed &&
                radii.map(r => (
                  <circle key={r} cx={cx} cy={cy} r={r * scale} fill="none" stroke="var(--w-accent)" strokeOpacity="0.45" strokeDasharray="3 3" />
                ))}

              {layer !== 'clean' && (
                <g opacity={layer === 'both' ? 0.5 : 1}>
                  <polyline points={line(day.raw.map(latLng))} fill="none" stroke="#F4F1EA" strokeOpacity="0.5" strokeWidth="0.8" />
                  {day.raw.map((p, i) => {
                    const [x, y] = project(latLng(p))
                    return kept.has(p) ? (
                      <circle key={i} cx={x} cy={y} r="1.5" fill="#F4F1EA" fillOpacity="0.8" />
                    ) : (
                      <path key={i} d={`M${x - 3} ${y - 3}l6 6m0 -6l-6 6`} stroke="#F4F1EA" strokeWidth="1.2" />
                    )
                  })}
                </g>
              )}

              {layer !== 'raw' && (
                <g>
                  {pieces.map((piece, i) => (
                    <polyline key={i} points={line(piece)} fill="none" stroke={COLOR.MOVING} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
                  ))}
                  {stops.map((s, i) => {
                    const [x, y] = project(s.first)
                    return (
                      <g key={i}>
                        <polyline points={line([s.first, s.last])} fill="none" stroke={COLOR[s.type]} strokeWidth="2.6" strokeLinecap="round" />
                        <rect
                          x={x - 5}
                          y={y - 5}
                          width="10"
                          height="10"
                          fill={COLOR[s.type]}
                          stroke="#050805"
                          transform={s.type === 'STATIONARY' ? `rotate(45 ${x} ${y})` : undefined}
                        />
                      </g>
                    )
                  })}
                </g>
              )}

              {zoomed &&
                radii.map(r => (
                  <text key={r} x={cx} y={cy - r * scale + 4} textAnchor="middle" fontSize="12.5" fill="#F4F1EA" stroke="#050805" strokeWidth="4" paintOrder="stroke" style={mono}>{r} m</text>
                ))}
              <line x1={W - 10 - (zoomed ? 100 : 500) * scale} x2={W - 10} y1={H - 10} y2={H - 10} stroke="#F4F1EA" strokeOpacity="0.7" />
              <text x={W - 10} y={H - 16} textAnchor="end" fontSize="12.5" fill="#F4F1EA" fillOpacity="0.8" style={mono}>{zoomed ? '100 m' : '500 m'}</text>
            </svg>
            <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-3" style={{ ...label, letterSpacing: '0.12em', borderTop: '1px solid var(--w-line)' }}>
              {TYPES.map(t => (
                <li key={t}><span aria-hidden="true" style={{ color: COLOR[t] }}>{GLYPH[t]} </span>{t}</li>
              ))}
              <li><span aria-hidden="true">• </span>RAW FIX</li>
              <li><span aria-hidden="true">× </span>FILTERED OUT</li>
            </ul>
          </div>

          <div aria-hidden="true" className="mt-5">
            <p className="m-0" style={label}>TIMELINE · MIN:SEC</p>
            <div className="relative mt-2 h-8 overflow-hidden" style={{ border: '1px solid var(--w-line)' }}>
              {segments.map(s => (
                <span
                  key={s.startUtc}
                  className="absolute inset-y-0"
                  style={{ left: pct(s.startUtc - t0), width: pct(s.endUtc - s.startUtc), background: COLOR[s.type], opacity: s.type === 'MOVING' ? 0.45 : 1, borderRight: '1px solid #050805' }}
                />
              ))}
              {outages.map(o => (
                <span
                  key={o.start}
                  className="absolute inset-y-0"
                  style={{ left: pct(o.start - t0), width: pct(o.end - o.start), background: 'repeating-linear-gradient(135deg, #050805 0 4px, rgba(244,241,234,0.45) 4px 6px)' }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between gap-3" style={{ ...label, letterSpacing: '0.08em' }}>
              <span>00:00</span>
              {outages.length > 0 && <span>HATCHED = NO GPS</span>}
              <span>{clock(total)}</span>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div className="grid gap-6">
            <RangeField label="GPS NOISE INDOORS" value={noise} min={0} max={120} step={10} unit="m" onChange={setNoise} describe={v => `up to ${v} metres of drift`} />
            <RangeField label="DWELL THRESHOLD" value={dwell} min={60} max={900} step={30} unit="s" onChange={setDwell} describe={v => `${v} seconds`} />
            <RangeField label="GAP LIMIT" value={gap} min={60} max={600} step={30} unit="s" onChange={setGap} describe={v => `${v} seconds`} />
          </div>

          <div role="group" aria-label="Stop radius" className="mt-6 flex flex-wrap gap-2">
            <LabButton pressed={!aware} onClick={() => setAware(false)}>FIXED 50 m</LabButton>
            <LabButton pressed={aware} onClick={() => setAware(true)}>ACCURACY-AWARE 50–150 m</LabButton>
            <LabButton onClick={reset} disabled={isDefault}>RESET TO PRODUCTION</LabButton>
          </div>
          <p className="m-0 mt-4" style={{ fontSize: 14, lineHeight: 1.5, color: 'rgba(244,241,234,0.8)' }}>
            {aware
              ? 'A fix that admits to 120 m of uncertainty cannot prove the phone moved 90 m, so the stop radius widens with the reported accuracy, up to 150 m.'
              : 'With a fixed 50 m radius, indoor drift keeps leaving the circle, so a parked phone can look like it is travelling.'}
          </p>

          <dl className="m-0 mt-6 grid grid-cols-2 gap-4" style={mono}>
            <div>
              <dt style={label}>RAW TRAIL</dt>
              <dd className="m-0 mt-1" style={{ fontSize: 20, color: '#F4F1EA' }}>{day.rawKm.toFixed(2)} km</dd>
            </div>
            <div>
              <dt style={label}>COUNTED AS MOVING</dt>
              <dd className="m-0 mt-1" style={{ fontSize: 20, color: 'var(--w-accent)' }}>{movingKm.toFixed(2)} km</dd>
            </div>
          </dl>
        </div>
      </div>

      <table className="mt-8 w-full border-collapse" style={{ ...mono, fontSize: 12 }}>
        <caption className="pb-2 text-left" style={label}>SEGMENTS</caption>
        <thead>
          <tr style={{ color: dim, textAlign: 'left', fontSize: 11 }}>
            <th scope="col" className="py-2 pr-2 font-normal">TYPE</th>
            <th scope="col" className="py-2 pr-2 font-normal">START</th>
            <th scope="col" className="py-2 pr-2 font-normal">LENGTH</th>
            <th scope="col" className="py-2 text-right font-normal">DISTANCE</th>
          </tr>
        </thead>
        <tbody>
          {segments.map(s => (
            <tr key={s.startUtc} style={{ borderTop: '1px solid var(--w-line)', color: '#F4F1EA' }}>
              <th scope="row" className="py-2 pr-2 text-left font-normal" style={{ color: COLOR[s.type], overflowWrap: 'anywhere' }}>
                <span aria-hidden="true">{GLYPH[s.type]} </span>{s.type.replace('_', ' ')}
              </th>
              <td className="py-2 pr-2">{clock(s.startUtc - t0)}</td>
              <td className="py-2 pr-2">{clock(s.durationSeconds * 1000)}</td>
              <td className="py-2 text-right">{s.type === 'MOVING' ? `${s.distanceKm.toFixed(2)} km` : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 mt-3" style={{ fontSize: 13, lineHeight: 1.5, color: dim }}>
        As in production, a gap breaks stops and the drawn route, while a MOVING segment&apos;s time and distance run straight through it.
      </p>

      <div className="mt-5">
        <LiveStatus>
          {aware ? 'Accuracy-aware radius' : 'Fixed 50 m radius'}. {segments.length} {segments.length === 1 ? 'segment' : 'segments'}: {summary}. Route drawn in {pieces.length} {pieces.length === 1 ? 'piece' : 'pieces'}.
        </LiveStatus>
      </div>
    </LabFrame>
  )
}

'use client'

import { Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import Glass from '@/components/ui/Glass'
import { buildReplay, phaseAt, type Phase } from '@/lib/gps/replay'
import { syntheticFieldDay } from '@/lib/gps/segmentation'
import { useReduced } from '@/lib/useReduced'
import { createCity, type City } from './city'

// Ride-hailing style tracking for one working day. The day is made up; the stop detection is the ERP's own.

/** Seconds of the day that pass per second of watching. Waiting is boring, so it goes faster. */
const PACE: Record<Phase['kind'], number> = { drive: 62, visit: 190, stop: 80, lost: 110 }
const mins = (s: number) => Math.max(1, Math.round(s / 60))
const clock = (s: number) => new Date(Date.UTC(2000, 0, 1, 9, 10) + s * 1000).toISOString().slice(11, 16)

function describe(p: Phase, next: Phase | undefined, t: number) {
  switch (p.kind) {
    case 'visit': return { title: `At ${p.name?.toLowerCase()}`, note: `Arrived ${clock(p.from)}. Here for ${mins(t - p.from)} min` }
    case 'stop': return { title: 'Stopped', note: `No visit was logged here. Waiting ${mins(t - p.from)} min` }
    case 'lost': return { title: 'Signal lost', note: `Showing the last known place, ${mins(t - p.from)} min ago` }
    default:
      return next?.kind === 'visit'
        ? { title: `On the way to ${next.name?.toLowerCase()}`, note: `Arrives in ${mins(p.to - t)} min` }
        : { title: 'On the road', note: 'Moving' }
  }
}

export default function LiveMap({ className = '' }: { className?: string }) {
  const reduced = useReduced()
  const replay = useMemo(() => {
    const day = syntheticFieldDay(80)
    return buildReplay(day.fixes, day.visits)
  }, [])
  const stops = useMemo(() => replay.phases.filter(p => p.kind === 'visit' || p.kind === 'stop'), [replay])
  const canvas = useRef<HTMLCanvasElement>(null)
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const time = useRef(200)
  const wake = useRef<() => void>(() => {})
  const [shown, setShown] = useState(200)
  const [paused, setPaused] = useState(false)
  const playing = !paused && !reduced
  const play = useRef(playing)

  useEffect(() => {
    play.current = playing
    wake.current()
  }, [playing])

  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext('webgl2', { alpha: true, antialias: true })
    if (!el || !gl) return
    let city: City | null = null
    let raf = 0
    let alive = true
    let visible = false
    let last = performance.now()
    let told = 0
    let live = 1

    const draw = (now: number) => {
      raf = 0
      if (!alive || !visible || document.hidden || !el.clientWidth) return
      city ??= createCity(gl, replay)
      if (!city) return
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const phase = replay.phases[phaseAt(replay, time.current)]
      if (play.current) {
        time.current += dt * PACE[phase.kind]
        if (time.current > replay.duration + 150) time.current = 0
      }
      const target = phase.kind === 'lost' ? 0 : 1
      live = reduced ? target : live + (target - live) * Math.min(1, dt * 5)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const [w, h] = [el.clientWidth, el.clientHeight]
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr)
        el.height = Math.round(h * dpr)
      }
      city.resize(w, h, dpr)
      city.draw({ t: Math.min(time.current, replay.duration), live, still: reduced }, dt).forEach((p, i) => {
        const label = labels.current[i]
        if (!label) return
        label.style.opacity = p ? '1' : '0'
        if (p) label.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`
      })
      if (now - told > 200) {
        told = now
        setShown(Math.min(time.current, replay.duration))
      }
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    wake.current = () => {
      if (!raf && alive) raf = requestAnimationFrame(draw)
    }
    const awake = () => wake.current()
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      last = performance.now()
      awake()
    })
    io.observe(el)
    const ro = new ResizeObserver(awake)
    ro.observe(el)
    document.addEventListener('visibilitychange', awake)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', awake)
      city?.dispose()
    }
  }, [replay, reduced])

  const index = phaseAt(replay, shown)
  const phase = replay.phases[index]
  const done = shown >= replay.duration
  const { title, note } = done ? { title: 'Day complete', note: `${stops.length} stops found` } : describe(phase, replay.phases[index + 1], shown)

  return (
    <div className={`overflow-hidden ${className}`}>
      <canvas ref={canvas} aria-hidden="true" className="live-map absolute inset-0 h-full w-full" />
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        {stops.map((s, i) => (
          <div
            key={s.from}
            ref={el => { labels.current[i] = el }}
            className="absolute left-0 top-0 whitespace-nowrap rounded-full bg-[#F4F1EA] px-3 py-1.5 text-[13px] font-semibold text-[#050505] opacity-0 transition-opacity duration-300"
          >
            {s.kind === 'visit' ? s.name : 'Unlogged stop'}, {mins(s.to - s.from)} min
          </div>
        ))}
      </div>

      <Glass className="!absolute inset-x-[5vw] bottom-3 z-10 rounded-[24px] p-4 md:inset-x-auto md:bottom-[116px] md:right-[5vw] md:w-[380px] md:p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="m-0 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-[#F4F1EA]">{title}</p>
            <p className="m-0 mt-1 text-[14px] text-[rgba(244,241,234,0.8)]">{note}</p>
          </div>
          {!reduced && (
            <button
              type="button"
              onClick={() => setPaused(p => !p)}
              aria-label={paused ? 'Play the day' : 'Pause the day'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#050505]"
            >
              {paused ? <Play size={17} fill="currentColor" /> : <Pause size={17} fill="currentColor" />}
            </button>
          )}
        </div>
        <div className="relative mt-3 h-11">
          <div aria-hidden="true" className="absolute inset-x-0 top-[18px] flex h-2 gap-[3px]">
            {replay.phases.map(p => (
              <span
                key={p.from}
                className="relative block h-full overflow-hidden rounded-full"
                style={{ flexGrow: p.to - p.from, flexBasis: 0, background: p.kind === 'lost' ? 'repeating-linear-gradient(90deg, rgba(244,241,234,.4) 0 4px, transparent 4px 8px)' : 'rgba(244,241,234,0.2)' }}
              >
                <span
                  className="absolute inset-0 origin-left"
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0, (shown - p.from) / (p.to - p.from)))})`, background: p.kind === 'drive' ? '#FF9B6A' : p.kind === 'lost' ? 'rgba(244,241,234,.35)' : '#F4F1EA' }}
                />
              </span>
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={replay.duration}
            step={10}
            value={Math.round(shown)}
            onChange={e => {
              time.current = Number(e.target.value)
              setShown(time.current)
              wake.current()
            }}
            aria-label="Time of day"
            aria-valuetext={`${clock(shown)}, ${title}`}
            className="scrub absolute inset-0 h-full w-full"
          />
        </div>
        <div className="flex justify-between text-[13px] text-[rgba(244,241,234,0.72)]">
          <span>{clock(shown)}</span>
          <span>Replay of a made-up day</span>
        </div>
      </Glass>
    </div>
  )
}

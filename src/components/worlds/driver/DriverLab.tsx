'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { FaceLandmarker } from '@mediapipe/tasks-vision'
import { LabButton, LiveStatus } from '@/components/worlds/ui'
import {
  classify,
  CONFIG,
  DriverMonitor,
  LEFT_EYE,
  measure,
  MOUTH,
  RIGHT_EYE,
  RISK,
  type DriverStateKey,
  type Point,
  type Reading,
} from '@/lib/driver/metrics'

const mono = { fontFamily: 'var(--font-ibm-plex-mono), monospace' } as const
const sans = { fontFamily: 'var(--font-space-grotesk), sans-serif' } as const
const INK = '#F4F1EA'
const DIM = 'rgba(244,241,234,0.72)'
const WARN = '#FFB454'

const UI_INTERVAL = 0.1 // s, number refresh
const CHART_POINTS = 100 // at 10 Hz: the last 10 s
const CHART_MAX = 0.5 // EAR at the top of the chart
const STALL_SEC = 1 // longer frame gaps restart the timers
const SETTLE_SEC = 0.4 // non-alert labels must hold this long before they are shown
const YAWN_LABEL_SEC = 2 // a yawn is true for one frame only, so its label is held

type Phase = 'idle' | 'loading' | 'running' | 'paused' | 'error'
type Failure = 'unsupported' | 'denied' | 'nocamera' | 'busy' | 'model' | 'ended' | 'runtime'
type Display = { key: DriverStateKey; danger: boolean }

const FAILURES: Record<Failure, string> = {
  unsupported: 'This browser cannot open a camera here. A secure (https) page and a current browser are needed.',
  denied: 'Camera permission was not given. Allow the camera for this site in your browser settings, then try again.',
  nocamera: 'No camera was found on this device.',
  busy: 'The camera could not be opened. Another app may be using it.',
  model: 'The face model could not be loaded. The camera has been turned off. Check your connection and try again.',
  ended: 'The camera stopped sending video. It may have been unplugged or its permission removed.',
  runtime: 'The face model stopped with an error. The camera has been turned off.',
}

const STATES: Record<DriverStateKey, { label: string; say: string; alert: boolean }> = {
  attentive: { label: 'ATTENTIVE', say: 'Attentive. No rule is triggered.', alert: false },
  calibrating: { label: 'CALIBRATING', say: 'Calibrating. Look at the camera with your eyes open.', alert: false },
  noface: { label: 'FACE LOST', say: 'No face in view.', alert: false },
  closed: { label: 'EYES CLOSED', say: 'Eyes closed.', alert: false },
  yawn: { label: 'YAWN', say: 'Yawn detected.', alert: true },
  distracted: { label: 'LOOKING AWAY', say: 'Looking away.', alert: true },
  drowsy: { label: 'DROWSY', say: 'Drowsy: eyes closed for most of the recent window.', alert: true },
  microsleep: { label: 'MICROSLEEP', say: 'Microsleep: eyes held closed.', alert: true },
  absent: { label: 'NO DRIVER', say: 'No driver: the face has been missing for several seconds.', alert: true },
}

function cameraFailure(e: unknown): Failure {
  const name = e instanceof Error ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'nocamera'
  return 'busy'
}

async function loadLandmarker(): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision')
  const files = await FilesetResolver.forVisionTasks('/mediapipe')
  return FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputFacialTransformationMatrixes: true,
  })
}

function drawOverlay(canvas: HTMLCanvasElement, lm: readonly Point[] | null, w: number, h: number, accent: string, closed: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  ctx.clearRect(0, 0, w, h)
  if (!lm) return
  const unit = Math.max(w, h) / 640
  ctx.lineWidth = 2 * unit
  ctx.strokeStyle = ctx.fillStyle = closed ? WARN : accent
  const dot = (i: number) => {
    ctx.beginPath()
    ctx.arc(lm[i].x * w, lm[i].y * h, 2.5 * unit, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const eye of [LEFT_EYE, RIGHT_EYE]) {
    ctx.beginPath()
    for (const i of eye) ctx.lineTo(lm[i].x * w, lm[i].y * h)
    ctx.closePath()
    ctx.stroke()
    eye.forEach(dot)
  }
  ctx.strokeStyle = ctx.fillStyle = INK
  for (const [a, b] of [[MOUTH.top, MOUTH.bottom], [MOUTH.left, MOUTH.right]]) {
    ctx.beginPath()
    ctx.moveTo(lm[a].x * w, lm[a].y * h)
    ctx.lineTo(lm[b].x * w, lm[b].y * h)
    ctx.stroke()
    dot(a)
    dot(b)
  }
}

type ChartPoint = { ear: number | null; threshold: number }

function drawChart(canvas: HTMLCanvasElement, points: readonly ChartPoint[], accent: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = window.devicePixelRatio || 1
  const w = Math.round(canvas.clientWidth * dpr)
  const h = Math.round(canvas.clientHeight * dpr)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  ctx.clearRect(0, 0, w, h)
  const x = (i: number) => ((i + CHART_POINTS - points.length) / (CHART_POINTS - 1)) * w
  const y = (v: number) => h - (Math.min(v, CHART_MAX) / CHART_MAX) * h
  const line = (value: (p: ChartPoint) => number | null) => {
    ctx.beginPath()
    let pen = false
    points.forEach((p, i) => {
      const v = value(p)
      if (v === null) pen = false
      else {
        if (pen) ctx.lineTo(x(i), y(v))
        else ctx.moveTo(x(i), y(v))
        pen = true
      }
    })
    ctx.stroke()
  }
  ctx.lineWidth = 1 * dpr
  ctx.strokeStyle = INK
  ctx.setLineDash([4 * dpr, 4 * dpr])
  line(p => p.threshold)
  ctx.setLineDash([])
  ctx.lineWidth = 2 * dpr
  ctx.strokeStyle = accent
  line(p => p.ear)
}

type Elements = { root: HTMLElement; stage: HTMLElement; video: HTMLVideoElement; overlay: HTMLCanvasElement; chart: HTMLCanvasElement }
type Events = { phase: (p: 'running' | 'paused') => void; fail: (f: Failure) => void; display: (d: Display) => void }

// Numbers are written straight to [data-m] nodes so React does not render at 10 Hz.
function setText(root: HTMLElement, key: string, text: string) {
  const el = root.querySelector(`[data-m="${key}"]`)
  if (el && el.textContent !== text) el.textContent = text
}

const NUMBERS = ['ear', 'threshold', 'perclos', 'mar', 'yaw', 'risk', 'yawns', 'fps', 'calibration']

function setCalibration(root: HTMLElement, ratio: number) {
  const bar = root.querySelector<HTMLElement>('[data-bar]')
  if (bar) bar.style.transform = `scaleX(${ratio})`
}

function writeNumbers(root: HTMLElement, r: Reading, fps: number) {
  const face = r.faceDetected
  const deg = Math.round(Math.abs(r.yaw))
  setText(root, 'ear', face ? r.ear.toFixed(3) : '—')
  setText(root, 'threshold', r.threshold.toFixed(3))
  setText(root, 'perclos', `${r.perclos.toFixed(1)}%`)
  setText(root, 'mar', face ? r.mar.toFixed(2) : '—')
  setText(root, 'yaw', face ? `${deg}°${deg === 0 ? '' : r.yaw > 0 ? ' right' : ' left'}` : '—')
  setText(root, 'risk', String(r.risk))
  setText(root, 'yawns', String(r.yawnCount))
  setText(root, 'fps', fps > 0 ? fps.toFixed(0) : '—')
  setText(root, 'calibration', r.calibrated ? 'DONE' : `${Math.floor(r.calibration * 100)}%`)
  setCalibration(root, r.calibration)
}

/** Owns the camera, the model and the frame loop. Aborting the signal releases all of them. */
async function runSession(els: Elements, on: Events, signal: AbortSignal) {
  const { root, stage, video, overlay, chart } = els
  let stream: MediaStream | null = null
  let landmarker: FaceLandmarker | null = null
  let raf = 0
  let released = false
  let onVisibility: (() => void) | null = null

  const release = () => {
    if (released) return
    released = true
    cancelAnimationFrame(raf)
    if (onVisibility) document.removeEventListener('visibilitychange', onVisibility)
    stream?.getTracks().forEach(t => {
      t.onended = null
      t.stop()
    })
    video.srcObject = null
    stage.style.aspectRatio = ''
    for (const c of [overlay, chart]) c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    for (const key of NUMBERS) setText(root, key, '—')
    setCalibration(root, 0)
    try {
      landmarker?.close()
    } catch {
      // Already torn down.
    }
  }
  const fail = (f: Failure) => {
    if (released) return
    release()
    on.fail(f)
  }
  signal.addEventListener('abort', release, { once: true })

  if (!navigator.mediaDevices?.getUserMedia) return fail('unsupported')

  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } },
    })
    if (released) {
      s.getTracks().forEach(t => t.stop())
      return
    }
    stream = s
  } catch (e) {
    return fail(cameraFailure(e))
  }
  const track = stream.getVideoTracks()[0]
  track.onended = () => fail('ended')

  video.srcObject = stream
  try {
    await video.play()
  } catch {
    return fail('busy')
  }
  if (released) return

  try {
    const loaded = await loadLandmarker()
    if (released) {
      loaded.close()
      return
    }
    landmarker = loaded
  } catch {
    return fail('model')
  }
  const model = landmarker

  const accent = getComputedStyle(root).getPropertyValue('--w-accent').trim() || INK
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const monitor = new DriverMonitor()
  const history: ChartPoint[] = []
  let lastVideoTime = -1
  let lastFrame = 0
  let lastUi = 0
  let lastChart = 0
  let frames = 0
  let lastYawn = -Infinity
  let shown: Display | null = null
  let pending: { key: DriverStateKey; since: number } | null = null

  const updateDisplay = (r: Reading, now: number) => {
    const key = classify(r, now - lastYawn < YAWN_LABEL_SEC)
    if (pending?.key !== key) pending = { key, since: now }
    const settled = !shown || STATES[key].alert || now - pending.since >= SETTLE_SEC
    const next: Display = { key: settled || !shown ? key : shown.key, danger: r.danger }
    if (shown?.key === next.key && shown.danger === next.danger) return
    shown = next
    on.display(next)
  }

  const tick = () => {
    raf = requestAnimationFrame(tick)
    if (video.readyState < 2 || video.currentTime === lastVideoTime) return
    lastVideoTime = video.currentTime
    const ms = performance.now()
    const now = ms / 1000
    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h) return

    let lm: readonly Point[] | null
    let matrix: number[] | undefined
    try {
      const result = model.detectForVideo(video, ms)
      lm = result.faceLandmarks[0] ?? null
      matrix = result.facialTransformationMatrixes[0]?.data
    } catch {
      return fail('runtime')
    }

    if (lastFrame && now - lastFrame > STALL_SEC) monitor.resume()
    lastFrame = now
    const r = monitor.step(lm && measure(lm, w, h, matrix), now)
    if (r.yawning) lastYawn = now
    frames++
    drawOverlay(overlay, lm, w, h, accent, r.eyesClosed)
    stage.style.aspectRatio = `${w} / ${h}`

    const elapsed = now - lastUi
    if (elapsed < UI_INTERVAL) return
    writeNumbers(root, r, lastUi && elapsed < STALL_SEC ? frames / elapsed : 0)
    updateDisplay(r, now)
    history.push({ ear: r.faceDetected ? r.ear : null, threshold: r.threshold })
    if (history.length > CHART_POINTS) history.shift()
    // The chart scrolls, so it steps once a second when reduced motion is requested.
    if (now - lastChart >= (reducedMotion.matches ? 1 : 0)) {
      drawChart(chart, history, accent)
      lastChart = now
    }
    lastUi = now
    frames = 0
  }

  const go = () => {
    on.phase('running')
    raf = requestAnimationFrame(tick)
  }
  const pause = () => {
    cancelAnimationFrame(raf)
    track.enabled = false
    on.phase('paused')
  }
  onVisibility = () => {
    if (document.hidden) return pause()
    track.enabled = true
    monitor.resume()
    video.play().catch(() => fail('busy'))
    go()
  }
  document.addEventListener('visibilitychange', onVisibility)
  if (document.hidden) pause()
  else go()
}

const label: CSSProperties = { ...mono, fontSize: 11, letterSpacing: '0.12em', color: DIM }

function Stat({ name, m, rule }: { name: string; m: string; rule: string }) {
  return (
    <div className="min-w-0 p-3" style={{ border: '1px solid var(--w-line)' }}>
      <dt style={label}>{name}</dt>
      <dd className="m-0 mt-2" data-m={m} style={{ ...mono, fontSize: 20, lineHeight: 1.2, color: INK, fontVariantNumeric: 'tabular-nums' }}>
        —
      </dd>
      <dd className="m-0 mt-2" style={{ ...mono, fontSize: 11, lineHeight: 1.5, color: DIM }}>
        {rule}
      </dd>
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 mt-3 max-w-[70ch]" style={{ ...sans, fontSize: 14, lineHeight: 1.5, color: DIM }}>
      {children}
    </p>
  )
}

export default function DriverLab() {
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const chartRef = useRef<HTMLCanvasElement>(null)
  const sessionRef = useRef<AbortController | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [failure, setFailure] = useState<Failure | null>(null)
  const [display, setDisplay] = useState<Display | null>(null)

  useEffect(() => () => sessionRef.current?.abort(), [])

  const start = () => {
    const root = rootRef.current
    const stage = stageRef.current
    const video = videoRef.current
    const overlay = overlayRef.current
    const chart = chartRef.current
    if (!root || !stage || !video || !overlay || !chart) return
    sessionRef.current?.abort()
    const session = new AbortController()
    sessionRef.current = session
    setFailure(null)
    setDisplay(null)
    setPhase('loading')
    void runSession(
      { root, stage, video, overlay, chart },
      {
        phase: setPhase,
        display: setDisplay,
        fail: f => {
          setFailure(f)
          setDisplay(null)
          setPhase('error')
        },
      },
      session.signal,
    )
  }

  const stop = () => {
    sessionRef.current?.abort()
    sessionRef.current = null
    setDisplay(null)
    setPhase('idle')
  }

  const on = phase === 'loading' || phase === 'running' || phase === 'paused'
  const state = phase === 'running' && display ? STATES[display.key] : null
  const danger = phase === 'running' && !!display?.danger
  const heading =
    state?.label ??
    { idle: 'CAMERA OFF', loading: 'STARTING', running: 'STARTING', paused: 'PAUSED', error: 'STOPPED' }[phase]
  const status =
    phase === 'error' && failure
      ? FAILURES[failure]
      : phase === 'loading'
        ? 'Opening the camera and loading the face model.'
        : phase === 'paused'
          ? 'Paused while this tab is hidden.'
          : phase === 'running'
            ? `${state?.say ?? 'Camera on.'}${danger ? ' Risk has stayed at the danger level.' : ''}`
            : 'Camera off. Press START CAMERA to begin.'

  return (
    <figure className="m-0 p-4 md:p-7" style={{ border: '1px solid var(--w-line)', background: 'rgba(5,5,5,0.55)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <figcaption style={{ ...mono, fontSize: 11, letterSpacing: '0.22em', color: INK }}>DRIVER MONITOR</figcaption>
        <span style={{ ...mono, fontSize: 11, letterSpacing: '0.14em', padding: '4px 8px', border: '1px solid var(--w-line)', color: INK, background: 'rgba(5,5,5,0.7)' }}>
          REAL MODEL · PROTOTYPE
        </span>
      </div>
      <Note>
        Runs entirely in your browser: no video leaves the device and nothing is recorded. It uses Google&rsquo;s pretrained MediaPipe face
        model with my decision logic, ported from the Python version.
      </Note>
      <Note>
        The MediaPipe library normally sends Google usage statistics. This site blocks that, so your browser may log a blocked request.
      </Note>
      <Note>This is a prototype, not a safety device. Its accuracy has not been measured. Do not use it while driving.</Note>

      <div ref={rootRef} className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="min-w-0">
          <div
            ref={stageRef}
            className="relative w-full overflow-hidden"
            style={{ aspectRatio: '4 / 3', maxHeight: '70svh', border: `1px solid ${danger ? WARN : 'var(--w-line)'}`, background: '#050505' }}
          >
            <video
              ref={videoRef}
              muted
              playsInline
              aria-label="Your camera, mirrored"
              className="absolute inset-0 h-full w-full object-contain"
              style={{ transform: 'scaleX(-1)', visibility: phase === 'loading' || phase === 'running' ? 'visible' : 'hidden' }}
            />
            <canvas
              ref={overlayRef}
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-contain"
              style={{ transform: 'scaleX(-1)', visibility: phase === 'running' ? 'visible' : 'hidden' }}
            />
            {phase !== 'running' && (
              <p
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 m-0 p-3 text-center"
                style={{ ...mono, fontSize: 11, letterSpacing: '0.16em', color: INK, background: 'rgba(5,5,5,0.7)' }}
              >
                {heading}
              </p>
            )}
          </div>
          <div className="mt-4">
            <LabButton onClick={on ? stop : start} tone={on ? 'default' : 'accent'}>
              {on ? 'STOP CAMERA' : phase === 'error' ? 'TRY AGAIN' : 'START CAMERA'}
            </LabButton>
          </div>
        </div>

        <div className="min-w-0">
          <div className="p-3" style={{ border: `1px solid ${state?.alert || danger ? WARN : 'var(--w-line)'}` }}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span style={label}>STATE</span>
              {danger && <span style={{ ...mono, fontSize: 11, letterSpacing: '0.12em', color: WARN }}>DANGER LEVEL</span>}
            </div>
            <p aria-hidden="true" className="m-0 mt-2" style={{ ...mono, fontSize: 22, lineHeight: 1.2, color: state?.alert ? WARN : INK }}>
              {heading}
            </p>
            <div className="mt-3" style={{ minHeight: 34 }}>
              <LiveStatus>{status}</LiveStatus>
            </div>
          </div>

          <div className="mt-3 p-3" style={{ border: '1px solid var(--w-line)' }}>
            <div className="flex items-baseline justify-between gap-3" style={label}>
              <span>EYE CALIBRATION</span>
              <span data-m="calibration">—</span>
            </div>
            <div aria-hidden="true" className="mt-2 h-1 w-full overflow-hidden" style={{ background: 'rgba(244,241,234,0.14)' }}>
              <div data-bar="" className="h-full w-full" style={{ background: 'var(--w-accent)', transform: 'scaleX(0)', transformOrigin: 'left' }} />
            </div>
            <p className="m-0 mt-2" style={{ ...mono, fontSize: 11, lineHeight: 1.5, color: DIM }}>
              First {CONFIG.calibrationFrames} frames with a face. Keep your eyes open.
            </p>
          </div>

          <div className="mt-3 p-3" style={{ border: '1px solid var(--w-line)' }}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1" style={label}>
              <span>
                EYE OPENNESS (EAR){' '}
                <span data-m="ear" style={{ color: 'var(--w-accent)', fontVariantNumeric: 'tabular-nums' }}>—</span>
              </span>
              <span>
                THRESHOLD{' '}
                <span data-m="threshold" style={{ color: INK, fontVariantNumeric: 'tabular-nums' }}>—</span>
              </span>
            </div>
            <canvas
              ref={chartRef}
              aria-hidden="true"
              className="mt-3 block h-20 w-full"
              style={{ borderBottom: '1px solid rgba(244,241,234,0.3)', borderTop: '1px solid rgba(244,241,234,0.12)' }}
            />
            <p className="m-0 mt-2" style={{ ...mono, fontSize: 11, lineHeight: 1.5, color: DIM }}>
              Last 10 s, scale 0 to {CHART_MAX.toFixed(1)}. Solid: EAR. Dashed: threshold.
            </p>
          </div>
        </div>

        <dl className="m-0 grid min-w-0 grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3">
          <Stat name="RISK SCORE" m="risk" rule={`Hand-set weights. Danger: ${RISK.danger}+ for ${CONFIG.dangerSustainSec} s.`} />
          <Stat name="PERCLOS" m="perclos" rule={`Eyes-closed share of ${CONFIG.perclosWindowSec} s. Drowsy at ${CONFIG.perclosDrowsyPct}%.`} />
          <Stat name="MOUTH (MAR)" m="mar" rule={`Yawn: over ${CONFIG.marThreshold.toFixed(2)} for ${CONFIG.yawnConfirmMs / 1000} s.`} />
          <Stat name="YAWNS" m="yawns" rule="Counted since start." />
          <Stat name="HEAD YAW" m="yaw" rule={`Away: over ${CONFIG.yawDeg}° for ${CONFIG.distractionSec} s.`} />
          <Stat name="FRAMES / S" m="fps" rule={`Eyes count as closed after ${CONFIG.closedFrames} frames.`} />
        </dl>
      </div>

      <Note>
        Differences from the Python version: head yaw comes from MediaPipe&rsquo;s facial transformation matrix instead of OpenCV solvePnP, and
        the model runs in video-tracking mode. Phone, seatbelt, GPS, blink-rate, head-nod and gaze checks are left out, so the risk score covers
        face signals only.
      </Note>
    </figure>
  )
}

// Port of the face logic in driver_monitoring_system/dms (detectors/face_detector.py,
// config.py and compute_risk in main.py). No DOM, no clock: callers pass time in seconds.
// Not ported: phone, seatbelt, GPS, blink rate, head nods, iris gaze, alert cooldowns.

export const CONFIG = {
  earThreshold: 0.18, // used until calibration finishes
  earSmoothing: 5, // frames
  calibrationFrames: 60, // frames with a face
  calibrationRatio: 0.75,
  closedFrames: 12, // consecutive frames below the threshold
  perclosWindowSec: 30,
  perclosDrowsyPct: 75,
  microsleepSec: 2,
  marThreshold: 0.5,
  yawnConfirmMs: 1500,
  yawDeg: 20,
  distractionSec: 2.5,
  noFaceSec: 3,
  dangerSustainSec: 3,
} as const

export const RISK = { drowsy: 30, microsleep: 50, yawn: 10, distracted: 20, absent: 100, danger: 80, cap: 200 } as const

export const LEFT_EYE = [33, 160, 158, 133, 153, 144] as const
export const RIGHT_EYE = [362, 385, 387, 263, 373, 380] as const
export const MOUTH = { top: 13, bottom: 14, left: 78, right: 308 } as const

export type Point = { x: number; y: number }

const dist = (a: Point, b: Point, w: number, h: number) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h)

/** Eye aspect ratio from normalised landmarks, measured in pixels. */
export function eyeAspectRatio(lm: readonly Point[], idx: readonly number[], w: number, h: number): number {
  const p = idx.map(i => lm[i])
  const horizontal = dist(p[0], p[3], w, h)
  return horizontal > 1e-6 ? (dist(p[1], p[5], w, h) + dist(p[2], p[4], w, h)) / (2 * horizontal) : 0
}

/** Mouth aspect ratio from normalised landmarks, measured in pixels. */
export function mouthAspectRatio(lm: readonly Point[], w: number, h: number): number {
  return dist(lm[MOUTH.top], lm[MOUTH.bottom], w, h) / (dist(lm[MOUTH.left], lm[MOUTH.right], w, h) + 1e-6)
}

/**
 * Horizontal head angle in degrees from MediaPipe's 4x4 facial transformation matrix
 * (column-major, y up, z towards the camera). Positive = the driver turns to their right,
 * given an unmirrored image. The Python version uses OpenCV solvePnP instead.
 */
export function yawFromMatrix(m: ArrayLike<number> | undefined): number {
  if (!m || m.length < 16) return 0
  const yaw = -Math.atan2(m[8], m[10]) * (180 / Math.PI)
  return Number.isFinite(yaw) ? yaw : 0
}

export type Sample = { rawEar: number; mar: number; yaw: number }

export function measure(lm: readonly Point[], w: number, h: number, matrix?: ArrayLike<number>): Sample {
  return {
    rawEar: (eyeAspectRatio(lm, LEFT_EYE, w, h) + eyeAspectRatio(lm, RIGHT_EYE, w, h)) / 2,
    mar: mouthAspectRatio(lm, w, h),
    yaw: yawFromMatrix(matrix),
  }
}

export type Reading = {
  faceDetected: boolean
  ear: number
  threshold: number
  calibrated: boolean
  calibration: number // 0..1
  mar: number
  yaw: number
  perclos: number // percent
  eyesClosed: boolean
  closedSec: number
  drowsy: boolean
  microsleep: boolean
  yawning: boolean // true for the single frame that confirms a yawn, as in the Python
  yawnCount: number
  distracted: boolean
  absent: boolean // no face for noFaceSec
  risk: number
  danger: boolean // risk held at or above the danger level for dangerSustainSec
}

type RiskInput = Pick<Reading, 'faceDetected' | 'perclos' | 'eyesClosed' | 'closedSec' | 'yawning' | 'distracted'>

/** compute_risk() from main.py, limited to the face signals. */
export function computeRisk(r: RiskInput): number {
  let score = 0
  if (r.perclos >= CONFIG.perclosDrowsyPct) score += RISK.drowsy
  else if (r.perclos >= CONFIG.perclosDrowsyPct * 0.85) score += Math.floor(RISK.drowsy / 2)

  if (r.eyesClosed && r.closedSec >= CONFIG.microsleepSec) score += RISK.microsleep
  else if (r.eyesClosed && r.closedSec >= CONFIG.microsleepSec * 0.6) score += Math.floor(RISK.microsleep / 3)

  if (r.yawning) score += RISK.yawn
  if (r.distracted) score += RISK.distracted
  // The Python also needs its YOLO model to see no person; there is no person detector here.
  if (!r.faceDetected) score += RISK.absent
  return Math.min(score, RISK.cap)
}

export class DriverMonitor {
  private earBuf: number[] = []
  private calSum = 0
  private calCount = 0
  private threshold: number = CONFIG.earThreshold
  private calibrated = false
  private belowStreak = 0
  private perclosBuf: { t: number; closed: boolean }[] = []
  private closedSince: number | null = null
  private closedSec = 0
  private yawnStart: number | null = null
  private yawnCount = 0
  private distractionStart: number | null = null
  private noFaceSince: number | null = null
  private dangerSince: number | null = null

  /** Advance by one camera frame. `sample` is null when no face was found. */
  step(sample: Sample | null, now: number): Reading {
    let ear = 0
    let eyesClosed = false
    let yawning = false
    let distracted = false
    let absent = false

    if (sample) {
      this.noFaceSince = null

      this.earBuf.push(sample.rawEar)
      if (this.earBuf.length > CONFIG.earSmoothing) this.earBuf.shift()
      ear = this.earBuf.reduce((a, b) => a + b, 0) / this.earBuf.length

      if (!this.calibrated) {
        this.calSum += ear
        this.calCount++
        if (this.calCount >= CONFIG.calibrationFrames) {
          this.threshold = (this.calSum / this.calCount) * CONFIG.calibrationRatio
          this.calibrated = true
        }
      }

      this.belowStreak = ear < this.threshold ? this.belowStreak + 1 : 0
      eyesClosed = this.belowStreak >= CONFIG.closedFrames

      if (eyesClosed) {
        this.closedSince ??= now
        this.closedSec = now - this.closedSince
      } else {
        this.closedSince = null
        this.closedSec = 0
      }

      if (sample.mar > CONFIG.marThreshold) {
        this.yawnStart ??= now
        if ((now - this.yawnStart) * 1000 >= CONFIG.yawnConfirmMs) {
          yawning = true
          this.yawnCount++
          this.yawnStart = null // re-arm for the next yawn
        }
      } else {
        this.yawnStart = null
      }

      if (Math.abs(sample.yaw) > CONFIG.yawDeg) {
        this.distractionStart ??= now
        distracted = now - this.distractionStart >= CONFIG.distractionSec
      } else {
        this.distractionStart = null
      }
    } else {
      // As in the Python, the eye, yawn and distraction timers are left alone here.
      this.noFaceSince ??= now
      absent = now - this.noFaceSince >= CONFIG.noFaceSec
    }

    const perclos = this.updatePerclos(eyesClosed, now)
    const faceDetected = sample !== null
    const closedSec = this.closedSec
    const risk = computeRisk({ faceDetected, perclos, eyesClosed, closedSec, yawning, distracted })

    if (risk >= RISK.danger) this.dangerSince ??= now
    else this.dangerSince = null

    return {
      faceDetected,
      ear,
      threshold: this.threshold,
      calibrated: this.calibrated,
      calibration: Math.min(this.calCount / CONFIG.calibrationFrames, 1),
      mar: sample?.mar ?? 0,
      yaw: sample?.yaw ?? 0,
      perclos,
      eyesClosed,
      closedSec,
      drowsy: faceDetected && perclos >= CONFIG.perclosDrowsyPct,
      microsleep: eyesClosed && closedSec >= CONFIG.microsleepSec,
      yawning,
      yawnCount: this.yawnCount,
      distracted,
      absent,
      risk,
      danger: this.dangerSince !== null && now - this.dangerSince >= CONFIG.dangerSustainSec,
    }
  }

  /**
   * Browser-only: call after frames stopped arriving (hidden tab, stall) so the gap is
   * not counted as closed eyes or a missing face. Calibration and yawn count are kept.
   */
  resume(): void {
    this.earBuf = []
    this.perclosBuf = []
    this.belowStreak = 0
    this.closedSince = null
    this.closedSec = 0
    this.yawnStart = null
    this.distractionStart = null
    this.noFaceSince = null
    this.dangerSince = null
  }

  private updatePerclos(closed: boolean, now: number): number {
    const buf = this.perclosBuf
    buf.push({ t: now, closed })
    const cutoff = now - CONFIG.perclosWindowSec
    while (buf[0].t < cutoff) buf.shift()
    return (buf.reduce((n, s) => n + (s.closed ? 1 : 0), 0) / buf.length) * 100
  }
}

export type DriverStateKey =
  | 'absent'
  | 'microsleep'
  | 'drowsy'
  | 'distracted'
  | 'yawn'
  | 'closed'
  | 'noface'
  | 'calibrating'
  | 'attentive'

/** One label for display, most serious first. The Python shows alerts separately instead. */
export function classify(r: Reading, recentYawn = false): DriverStateKey {
  if (r.absent) return 'absent'
  if (!r.faceDetected) return 'noface'
  if (r.microsleep) return 'microsleep'
  if (r.drowsy) return 'drowsy'
  if (r.distracted) return 'distracted'
  if (r.yawning || recentYawn) return 'yawn'
  if (r.eyesClosed) return 'closed'
  return r.calibrated ? 'attentive' : 'calibrating'
}

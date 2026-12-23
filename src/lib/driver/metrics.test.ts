import { describe, expect, it } from 'vitest'
import {
  classify,
  computeRisk,
  DriverMonitor,
  eyeAspectRatio,
  LEFT_EYE,
  mouthAspectRatio,
  yawFromMatrix,
  type Point,
  type Reading,
  type Sample,
} from './metrics'

const FPS = 16 // a power of two keeps the timestamps exact in floating point
const OPEN: Sample = { rawEar: 0.3, mar: 0.1, yaw: 0 }
const CLOSED: Sample = { ...OPEN, rawEar: 0.05 }
const YAWN: Sample = { ...OPEN, mar: 0.7 }

// Feeds synthetic frames at a fixed rate; time is frame / FPS so it does not drift.
function rig() {
  const monitor = new DriverMonitor()
  let frame = 0
  const run = (sample: Sample | null, frames: number): Reading[] =>
    Array.from({ length: frames }, () => monitor.step(sample, frame++ / FPS))
  const skip = (seconds: number) => {
    frame += seconds * FPS
  }
  return { monitor, run, skip }
}
const last = (r: Reading[]) => r[r.length - 1]

describe('geometry', () => {
  it('measures EAR in pixels, not normalised units', () => {
    const lm: Point[] = []
    const px = [[0, 50], [30, 40], [70, 40], [100, 50], [70, 60], [30, 60]]
    LEFT_EYE.forEach((id, i) => (lm[id] = { x: px[i][0] / 640, y: px[i][1] / 480 }))
    expect(eyeAspectRatio(lm, LEFT_EYE, 640, 480)).toBeCloseTo(0.2, 6)
  })

  it('returns 0 for a zero-width eye', () => {
    const lm: Point[] = []
    LEFT_EYE.forEach(id => (lm[id] = { x: 0.5, y: 0.5 }))
    expect(eyeAspectRatio(lm, LEFT_EYE, 640, 480)).toBe(0)
  })

  it('measures MAR as vertical over horizontal opening', () => {
    const lm: Point[] = []
    lm[13] = { x: 0.5, y: 0.4 }
    lm[14] = { x: 0.5, y: 0.7 }
    lm[78] = { x: 0.25, y: 0.5 }
    lm[308] = { x: 0.75, y: 0.5 }
    expect(mouthAspectRatio(lm, 100, 100)).toBeCloseTo(0.6, 6)
  })

  it('reads yaw from a column-major rotation about the vertical axis', () => {
    const rotY = (deg: number) => {
      const a = (deg * Math.PI) / 180
      return [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 3, 4, -40, 1]
    }
    expect(yawFromMatrix(rotY(0))).toBeCloseTo(0, 6)
    expect(yawFromMatrix(rotY(-25))).toBeCloseTo(25, 6)
    expect(yawFromMatrix(rotY(25))).toBeCloseTo(-25, 6)
    expect(yawFromMatrix(undefined)).toBe(0)
  })
})

describe('calibration', () => {
  it('uses 0.18 for 59 face frames, then 0.75 x the mean', () => {
    const { run } = rig()
    const r = run(OPEN, 60)
    expect(r[58]).toMatchObject({ threshold: 0.18, calibrated: false })
    expect(r[59].calibrated).toBe(true)
    expect(r[59].threshold).toBeCloseTo(0.225, 6)
  })

  it('counts only frames with a face and then stays fixed', () => {
    const { run } = rig()
    run(OPEN, 30)
    expect(last(run(null, 50)).calibration).toBe(0.5)
    const done = last(run(OPEN, 30))
    expect(done.calibrated).toBe(true)
    expect(last(run({ ...OPEN, rawEar: 0.4 }, 100)).threshold).toBe(done.threshold)
  })

  it('smooths EAR over five frames', () => {
    const { run } = rig()
    run({ ...OPEN, rawEar: 0.3 }, 5)
    expect(last(run({ ...OPEN, rawEar: 0.2 }, 1)).ear).toBeCloseTo(0.28, 6)
    expect(last(run({ ...OPEN, rawEar: 0.2 }, 4)).ear).toBeCloseTo(0.2, 6)
  })
})

describe('eye closure', () => {
  it('ignores a blink shorter than 12 frames', () => {
    const { run } = rig()
    run(OPEN, 60)
    const r = [...run(CLOSED, 6), ...run(OPEN, 20)]
    expect(r.some(x => x.eyesClosed)).toBe(false)
  })

  it('closes on the 12th frame below threshold and reports microsleep 2.0 s later', () => {
    const { run } = rig()
    run(OPEN, 60)
    const r = run(CLOSED, 80)
    const below = r.findIndex(x => x.ear < x.threshold)
    const closed = r.findIndex(x => x.eyesClosed)
    const micro = r.findIndex(x => x.microsleep)
    expect(closed - below).toBe(11)
    expect(micro - closed).toBe(2 * FPS)
    expect(classify(r[micro])).toBe('microsleep')
    expect(last(run(OPEN, 5))).toMatchObject({ microsleep: false, closedSec: 0 })
  })

  it('computes PERCLOS over 30 s and turns drowsy at 75%', () => {
    const { run } = rig()
    run(OPEN, 40 * FPS)
    const r = run(CLOSED, 40 * FPS)
    const drowsy = r.findIndex(x => x.drowsy)
    expect(r[drowsy].perclos).toBeGreaterThanOrEqual(75)
    expect(r[drowsy - 1].perclos).toBeLessThan(75)
    const closed = r.findIndex(x => x.eyesClosed)
    expect((drowsy - closed) / FPS).toBeCloseTo(22.5, 0)
    expect(last(r).perclos).toBe(100)
  })
})

describe('yawn', () => {
  it('fires for one frame after 1500 ms, then re-arms', () => {
    const { run } = rig()
    const r = run(YAWN, 70)
    const hits = r.flatMap((x, i) => (x.yawning ? [i] : []))
    // Second yawn: timer restarts on the next frame, then 1.5 s again.
    expect(hits).toEqual([24, 49])
    expect(last(r).yawnCount).toBe(2)
  })

  it('resets when the mouth closes early', () => {
    const { run } = rig()
    const r = [...run(YAWN, 24), ...run(OPEN, 1), ...run(YAWN, 24)]
    expect(r.some(x => x.yawning)).toBe(false)
  })

  it('needs MAR above, not equal to, 0.50', () => {
    const { run } = rig()
    expect(last(run({ ...OPEN, mar: 0.5 }, 100)).yawnCount).toBe(0)
  })
})

describe('distraction', () => {
  it.each([25, -25])('fires after 2.5 s at %i degrees and clears at once', yaw => {
    const { run } = rig()
    const r = run({ ...OPEN, yaw }, 60)
    expect(r.findIndex(x => x.distracted)).toBe(2.5 * FPS)
    expect(last(run(OPEN, 1)).distracted).toBe(false)
  })

  it('ignores exactly 20 degrees and restarts after a glance back', () => {
    const { run } = rig()
    const r = [...run({ ...OPEN, yaw: 20 }, 100), ...run({ ...OPEN, yaw: 30 }, 40), ...run(OPEN, 1), ...run({ ...OPEN, yaw: 30 }, 40)]
    expect(r.some(x => x.distracted)).toBe(false)
  })
})

describe('no face', () => {
  it('scores 100 at once, reports absent and danger after 3 s, and recovers', () => {
    const { run } = rig()
    run(OPEN, 60)
    const r = run(null, 70)
    expect(r[0]).toMatchObject({ risk: 100, absent: false, danger: false })
    expect(classify(r[0])).toBe('noface')
    expect(r.findIndex(x => x.absent)).toBe(3 * FPS)
    expect(r.findIndex(x => x.danger)).toBe(3 * FPS)
    expect(last(run(OPEN, 1))).toMatchObject({ risk: 0, absent: false, danger: false })
  })
})

describe('risk', () => {
  const base = { faceDetected: true, perclos: 0, eyesClosed: false, closedSec: 0, yawning: false, distracted: false }
  it('adds full and partial weights', () => {
    expect(computeRisk(base)).toBe(0)
    expect(computeRisk({ ...base, perclos: 64 })).toBe(15)
    expect(computeRisk({ ...base, perclos: 75 })).toBe(30)
    expect(computeRisk({ ...base, eyesClosed: true, closedSec: 1.2 })).toBe(16)
    expect(computeRisk({ ...base, eyesClosed: true, closedSec: 2 })).toBe(50)
    expect(computeRisk({ ...base, perclos: 80, eyesClosed: true, closedSec: 3, yawning: true, distracted: true })).toBe(110)
  })
})

describe('resume', () => {
  it('does not count a hidden-tab gap as closed eyes, and keeps calibration', () => {
    const { monitor, run, skip } = rig()
    run(OPEN, 60)
    run(CLOSED, 20)
    skip(60)
    monitor.resume()
    const r = last(run(CLOSED, 12))
    expect(r).toMatchObject({ eyesClosed: true, closedSec: 0, microsleep: false, calibrated: true })
  })
})

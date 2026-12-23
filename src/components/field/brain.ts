// The sphere of notes: one spiral line from pole to pole. The text sphere writes every sentence along it, and the
// particle field gathers onto the same curve, so both must agree on its shape and its rotation.

export const LINE_GAP = 0.105
const POLE = 0.24
const CAP = Math.cos(POLE)
/** Length of the spiral on a sphere of radius 1. */
export const SPIRAL = (4 * Math.PI * CAP) / LINE_GAP

/** Polar angle and heading at a share (0-1) of the way along the spiral. Equal steps are equal lengths. */
export const spiral = (u: number) => {
  const theta = Math.acos(CAP * (1 - 2 * u))
  return { theta, turn: (-(theta - POLE) / LINE_GAP) * 2 * Math.PI }
}

export const brain = { yaw: 0, pitch: -0.22 }

/** Where the sphere sits in the hero: right of the answer, or half off the edge beside the name on phones. */
export const brainPlace = (w: number, vh: number) =>
  w >= 768 ? { x: w * 0.755, y: vh * 0.45, s: Math.min(w * 0.172, vh * 0.31) } : { x: w * 0.97, y: 150, s: 88 }

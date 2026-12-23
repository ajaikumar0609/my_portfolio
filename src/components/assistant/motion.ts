// Timings from the design brief, in seconds.
export const launcher = { initial: { opacity: 0, scale: 0.86 }, animate: { opacity: 1, scale: 1 }, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } as const
export const panel = {
  initial: { opacity: 1 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.35, ease: 'easeIn' } },
} as const
export const message = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22 } } as const
export const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.18 } } as const

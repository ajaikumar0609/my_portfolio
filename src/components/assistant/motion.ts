// Timings from the design brief, in seconds.
export const launcher = { initial: { opacity: 0, scale: 0.86 }, animate: { opacity: 1, scale: 1 }, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } as const
export const panel = {
  initial: { opacity: 0, scale: 0.96, y: 16 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', duration: 0.35, bounce: 0.18 } },
  exit: { opacity: 0, scale: 0.96, y: 16, transition: { duration: 0.22, ease: 'easeIn' } },
} as const
export const message = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22 } } as const
export const card = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } } as const
export const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.18 } } as const

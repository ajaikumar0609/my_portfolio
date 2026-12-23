export const cursorLabel = {
  default: '',
  project: 'OPEN',
  architecture: 'TRACE',
  media: 'INSPECT',
  github: 'CODE',
  resume: 'RESUME',
  email: 'CONNECT',
} as const

export type CursorLabel = keyof typeof cursorLabel

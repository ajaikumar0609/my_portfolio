import { projects, type ProjectId } from '@/data/content'
import { passages, type Group } from '@/data/knowledge'
import { colorOfGroup } from './groups'

/** `notes` are what the assistant quotes if no model can be reached. */
export type Prompt = { label: string; notes: string[] }

export const WELCOME: Prompt[] = [
  { label: 'Give me a quick introduction to Ajai', notes: ['me-now', 'me-edu', 'me-seeking'] },
  { label: 'Take me through his engineering projects', notes: ['uz-what', 'mri-what', 'dms-what', 'ya-what', 'ka-what'] },
  { label: 'What makes his technical work interesting?', notes: ['uz-guard', 'mri-leak', 'ya-segment'] },
  { label: 'Challenge his engineering decisions', notes: ['uz-leaf', 'mri-control', 'dms-limits', 'uz-limits'] },
]

export const INTERVIEW: Prompt[] = [
  { label: 'How does Ajai stop a language model making things up?', notes: ['uz-guard', 'uz-rag'] },
  { label: 'Tell me about an experiment that proved him wrong', notes: ['mri-control', 'mri-leak'] },
  { label: 'What was his hardest bug, and how did he find it?', notes: ['ya-bug'] },
  { label: 'What exactly did he do on the client and team projects?', notes: ['ya-role', 'ka-role'] },
  { label: 'How does he decide a model is ready to release?', notes: ['uz-gate', 'uz-leaf'] },
  { label: 'What is he looking for, and when does he graduate?', notes: ['me-seeking', 'me-edu'] },
]

/** What to ask next about each part of his work. */
const NEXT: Record<Group, Prompt[]> = {
  uzhavan: [
    { label: 'How does the pesticide guard work?', notes: ['uz-guard'] },
    { label: 'Why did a perfect leaf model fail?', notes: ['uz-leaf', 'uz-gate'] },
    { label: 'What does not work yet in Uzhavan?', notes: ['uz-limits'] },
  ],
  neuro: [
    { label: 'How did he find the data leak?', notes: ['mri-leak'] },
    { label: 'Why did the GAN images not help?', notes: ['mri-control'] },
  ],
  driver: [
    { label: 'How is drowsiness measured?', notes: ['dms-calib'] },
    { label: 'What does the driver monitor still lack?', notes: ['dms-limits'] },
  ],
  yamini: [
    { label: 'What was the bug that hid itself?', notes: ['ya-bug'] },
    { label: 'How does GPS tracking survive no signal?', notes: ['ya-queue'] },
    { label: 'What exactly did he do on the Yamini ERP?', notes: ['ya-role'] },
  ],
  kavya: [
    { label: 'What exactly did he do on Kavya?', notes: ['ka-role'] },
    { label: 'How is the Kavya backend designed?', notes: ['ka-stack'] },
  ],
  about: [
    { label: 'Tell me about an experiment that proved him wrong', notes: ['mri-control', 'mri-leak'] },
    { label: 'What is he looking for, and when does he graduate?', notes: ['me-seeking', 'me-edu'] },
    { label: 'What was his hardest bug?', notes: ['ya-bug'] },
  ],
}

/** Two questions that follow from the notes just cited and were not asked yet. */
export function followUps(cited: string[], asked: string[]): Prompt[] {
  const groups = [...new Set([...cited.map(id => noteById(id).group), 'about' as const])]
  const seen = new Set(cited)
  const all = groups.flatMap(g => NEXT[g]).filter(p => !asked.includes(p.label))
  // Prefer what the answer has not covered.
  return [...all.filter(p => !p.notes.every(n => seen.has(n))), ...all.filter(p => p.notes.every(n => seen.has(n)))].slice(0, 2)
}

export const topicPrompt = (group: Group): Prompt => {
  const own = passages.filter(x => x.group === group).map(x => x.id)
  const name = projects.find(p => p.id === group)?.name.replace(/:.*/, '')
  return name ? { label: `Tell me about ${name}`, notes: own.slice(0, 3) } : { ...WELCOME[0] }
}

export function promptsFor(path: string): Prompt[] {
  const p = projects.find(x => path === `/work/${x.id}`)
  if (!p) return WELCOME
  const own = passages.filter(x => x.group === p.id).map(x => x.id)
  return [
    { label: `Explain ${p.name.replace(/:.*/, '')} simply`, notes: own.slice(0, 3) },
    { label: `What was hard about it?`, notes: own.slice(-3) },
    WELCOME[0],
    WELCOME[3],
  ]
}

const byId = new Map(passages.map(p => [p.id, p]))
export const noteById = (id: string) => byId.get(id)!
export const colorOf = (id: string) => colorOfGroup(noteById(id).group)
export const projectOf = (id: string) => projects.find(p => p.id === (noteById(id).group as ProjectId))
export const quote = (ids: string[]) => ids.map(id => `- ${noteById(id).text} [${id}]`).join('\n')

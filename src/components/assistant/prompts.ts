import { projects, type ProjectId } from '@/data/content'
import { passages } from '@/data/knowledge'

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

export const TOPICS: Prompt[] = [
  { label: 'Projects', notes: WELCOME[1].notes },
  { label: 'Architecture', notes: ['uz-rag', 'uz-guard', 'ya-queue', 'ka-stack'] },
  { label: 'Experience', notes: ['me-icanio', 'me-lci', 'ya-role', 'ka-role'] },
]
export const TOPIC_QUESTIONS: Record<string, string> = {
  Projects: 'Walk me through his projects',
  Architecture: 'Compare the architecture of his main systems',
  Experience: 'What work experience does he have?',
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
export const projectOf = (id: string) => projects.find(p => p.id === (noteById(id).group as ProjectId))
export const quote = (ids: string[]) => ids.map(id => `- ${noteById(id).text} [${id}]`).join('\n')

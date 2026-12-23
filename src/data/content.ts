// Single source of truth for every factual claim on the site.
// Sources: Resume.pdf (resume), project notes (doc), owner statement (owner), or read in the project's own
// source and saved experiment files (code). Where the resume and the code disagree, the code wins.
// Anything not backed by one of these must not be rendered.

export type Source = 'resume' | 'doc' | 'owner' | 'code'

export const person = {
  name: 'Ajai Kumar N',
  short: 'AJAI KUMAR',
  headline: 'AI ENGINEER',
  focus: 'GROUNDED LLM SYSTEMS · COMPUTER VISION · PRODUCTION BACKENDS',
  statement: 'I build AI, then try to prove it wrong.',
  philosophy: 'I like building things that have to work outside the demo.',
  meta: 'INDIA · 2026 · AI ENGINEERING',
  location: 'Tirunelveli, India',
  email: 'ajaikumar0609@gmail.com',
  github: 'https://github.com/ajaikumar0609',
  linkedin: 'https://www.linkedin.com/in/ajaikumar06',
  resume: '/Ajai-Kumar-N-Resume.pdf',
  photo: '/portrait/ajai-kumar.png',
} as const

export const education = {
  degree: 'B.Tech Computer Science & Engineering (AI)',
  school: 'Karunya Institute of Technology and Sciences',
  started: 'June 2023',
  expected: 'May 2027',
  source: 'resume' as Source,
}

export type ProjectId = 'uzhavan' | 'neuro' | 'driver' | 'yamini' | 'kavya'

export interface Metric {
  value: string
  label: string
  note?: string
  source: Source
}

export interface Project {
  id: ProjectId
  index: string
  name: string
  title: [string, string]
  tagline: string
  category: string
  status: string
  period: string
  stack: string[]
  tiles: string[]
  summary: string
  metrics: Metric[]
  source: Source[]
}

export const projects: Project[] = [
  {
    id: 'uzhavan',
    index: '01',
    name: 'Uzhavan AI',
    title: ['UZHAVAN', 'AI'],
    tagline: 'Farm advice that has to show its evidence before it speaks',
    category: 'GROUNDED LLM SYSTEM',
    status: 'IN DEVELOPMENT',
    period: '',
    stack: ['Python', 'FastAPI', 'LangGraph', 'Ollama · Qwen2.5 7B', 'bge-m3', 'Chroma', 'PyTorch', 'PostgreSQL', 'Redis', 'Flutter'],
    tiles: ['RAG', 'LLM SAFETY', 'LEAF VISION', 'SATELLITE'],
    summary:
      'Agricultural decision support built on a local LLM: retrieval over agricultural-university pages, a guard that blocks invented pesticide doses, and leaf-disease models tested on images from a different region.',
    metrics: [
      { value: '0.48', label: 'V1 MACRO-F1 ON ANOTHER REGION', note: 'Groundnut, 3 seeds. Same-source score was 1.00', source: 'code' },
      { value: '0.83', label: 'V2.2 MACRO-F1 ON THAT SAME SET', note: '± 0.12 across 3 seeds. Still fails the release gate', source: 'code' },
    ],
    source: ['resume', 'code'],
  },
  {
    id: 'neuro',
    index: '02',
    name: 'Brain MRI: does synthetic data help?',
    title: ['BRAIN MRI', 'GAN STUDY'],
    tagline: 'I tested whether GAN images improve a classifier. A fair control said no.',
    category: 'GENERATIVE VISION RESEARCH',
    status: 'COLLEGE PROJECT · COMPLETE',
    period: '',
    stack: ['Python', 'PyTorch', 'Conditional WGAN-GP', 'DCGAN', 'CNN', 'FID / KID'],
    tiles: ['GAN', 'DATA LEAKAGE', 'CONTROLS', 'FID / KID'],
    summary:
      'A conditional WGAN-GP study on four classes of brain MRI. An audit found near-copies between the public training and test sets, so the data was re-split and every experiment re-run against a size-matched real-only control.',
    metrics: [
      { value: '67%', label: 'OF TEST IMAGES HAD A NEAR-COPY IN TRAINING', note: '1,076 of 1,600 original test images', source: 'code' },
      { value: '0.869', label: 'ACCURACY OF THE REAL-ONLY CONTROL', note: 'vs 0.839 with synthetic images. 3 seeds, 492 test images', source: 'code' },
    ],
    source: ['code', 'owner'],
  },
  {
    id: 'driver',
    index: '03',
    name: 'Driver Monitoring',
    title: ['DRIVER', 'MONITORING'],
    tagline: 'Reads eyes, yawns and head turn, and warns the driver in Tamil',
    category: 'REAL-TIME COMPUTER VISION',
    status: 'PROTOTYPE · ONGOING',
    period: '',
    stack: ['Python', 'MediaPipe', 'YOLOv8', 'OpenCV', 'SQLite', 'Tkinter'],
    tiles: ['EYES', 'YAWNING', 'HEAD POSE', 'PHONE'],
    summary:
      'A webcam prototype that turns face landmarks into drowsiness, yawning and distraction signals, combines them into a risk score, and speaks warnings in Tamil. The core logic also runs live on this site.',
    metrics: [],
    source: ['code', 'owner'],
  },
  {
    id: 'yamini',
    index: '04',
    name: 'Yamini Infotech ERP',
    title: ['YAMINI', 'INFOTECH ERP'],
    tagline: 'Service, sales and field tracking for a copier business',
    category: 'PRODUCTION BACKEND',
    status: 'DEPLOYED',
    period: 'Dec 2025 – Jan 2026',
    stack: ['Python', 'FastAPI', 'SQLAlchemy', 'PostgreSQL', 'React', 'Flutter', 'WebSockets'],
    tiles: ['GPS', 'ERP', 'ATTENDANCE', 'OFFLINE QUEUE'],
    summary:
      'ERP for a business client covering enquiries, service, stock, attendance and field tracking, with an offline GPS queue on the phone and accuracy-aware route segmentation on the server.',
    metrics: [
      { value: '239', label: 'BACKEND TEST FUNCTIONS', note: 'Counted in the repository', source: 'code' },
      { value: '48', label: 'DATABASE TABLES', note: 'Counted in the data model', source: 'code' },
    ],
    source: ['resume', 'code'],
  },
  {
    id: 'kavya',
    index: '05',
    name: 'Kavya Transports',
    title: ['KAVYA', 'TRANSPORTS'],
    tagline: 'One platform for trips, vehicles, documents and billing',
    category: 'FLEET PLATFORM',
    status: 'BUILT · 2026',
    period: 'Jan 2026 – May 2026',
    stack: [
      'Python', 'FastAPI', 'SQLAlchemy', 'PostgreSQL', 'MongoDB', 'Redis', 'Celery', 'APScheduler',
      'WebSockets', 'JWT / RBAC', 'AWS S3', 'Tesseract OCR', 'React', 'TypeScript', 'Flutter',
    ],
    tiles: ['FLEET', 'TRIPS', 'OCR', 'BILLING'],
    summary:
      'Fleet management platform covering vehicle tracking, trips, billing and transport documents. Async FastAPI backend, GPS provider pollers, background jobs, OCR for transport documents and role-based access control.',
    metrics: [],
    source: ['resume', 'code'],
  },
]

export interface Experience {
  id: string
  year: string
  period: string
  org: string
  role: string
  kind: 'EDUCATION' | 'INTERNSHIP' | 'INDEPENDENT'
  bullets: string[]
  source: Source
}

export const experience: Experience[] = [
  {
    id: 'karunya',
    year: '2023',
    period: 'Jun 2023 – May 2027 (expected)',
    org: 'Karunya Institute of Technology and Sciences',
    role: 'B.Tech Computer Science & Engineering (AI)',
    kind: 'EDUCATION',
    bullets: ['Specialising in artificial intelligence', 'Expected graduation May 2027'],
    source: 'resume',
  },
  {
    id: 'lifechangers',
    year: '2024',
    period: 'Jun – Jul 2024',
    org: 'LifeChangersInd',
    role: 'Web Development Intern',
    kind: 'INTERNSHIP',
    bullets: [
      'Built attendance tracking and academic record modules for a School ERP system',
      'Implemented role-based access control for three roles: administrators, teachers, students',
    ],
    source: 'resume',
  },
  {
    id: 'icanio',
    year: '2025',
    period: 'May – Jun 2025',
    org: 'Icanio Tech School',
    role: 'Spring Boot Backend Intern',
    kind: 'INTERNSHIP',
    bullets: [
      'Built backend modules for a College ERP using Java and Spring Boot',
      'Developed RESTful APIs for academic management on PostgreSQL',
      'Implemented database modules and CRUD operations for academic records',
    ],
    source: 'resume',
  },
  {
    id: 'independent',
    year: 'Now',
    period: 'Jan 2024 – Present',
    org: 'Selected engineering projects',
    role: 'Independent Software Developer',
    kind: 'INDEPENDENT',
    bullets: [
      'Uzhavan AI, agricultural decision support',
      'Yamini Infotech ERP, Dec 2025 – Jan 2026',
      'Kavya Transports ERP, Jan 2026 – May 2026',
    ],
    source: 'resume',
  },
]

export type StackCategory = 'AI / ML' | 'BACKEND' | 'DATA' | 'MOBILE & WEB' | 'LANGUAGES & TOOLS'

export interface Tech {
  name: string
  category: StackCategory
  /** What it was actually used for. */
  use: string
  usedIn: (ProjectId | 'icanio' | 'lifechangers')[]
}

// Only technologies found in a project's code or on the resume. No proficiency levels.
export const stack: Tech[] = [
  { name: 'LangGraph', category: 'AI / ML', use: 'Question pipeline: plan, retrieve, answer, validate', usedIn: ['uzhavan'] },
  { name: 'Ollama · Qwen2.5', category: 'AI / ML', use: 'Local LLM, no cloud dependency', usedIn: ['uzhavan'] },
  { name: 'bge-m3 · Chroma', category: 'AI / ML', use: 'Embeddings and vector search', usedIn: ['uzhavan'] },
  { name: 'PyTorch', category: 'AI / ML', use: 'Leaf-disease models, GANs and CNNs', usedIn: ['uzhavan', 'neuro'] },
  { name: 'MediaPipe', category: 'AI / ML', use: 'Face landmarks for drowsiness signals', usedIn: ['driver'] },
  { name: 'YOLOv8', category: 'AI / ML', use: 'Pretrained phone and person detection', usedIn: ['driver'] },
  { name: 'Tesseract OCR', category: 'AI / ML', use: 'Reading transport documents', usedIn: ['kavya'] },
  { name: 'FastAPI', category: 'BACKEND', use: 'Main API framework', usedIn: ['uzhavan', 'yamini', 'kavya'] },
  { name: 'Spring Boot', category: 'BACKEND', use: 'College ERP modules', usedIn: ['icanio'] },
  { name: 'SQLAlchemy', category: 'BACKEND', use: 'Data models and queries', usedIn: ['yamini', 'kavya'] },
  { name: 'WebSockets', category: 'BACKEND', use: 'Live updates', usedIn: ['yamini', 'kavya'] },
  { name: 'Celery · APScheduler', category: 'BACKEND', use: 'Background and scheduled jobs', usedIn: ['kavya'] },
  { name: 'JWT / RBAC', category: 'BACKEND', use: 'Sessions and role-based permissions', usedIn: ['yamini', 'kavya'] },
  { name: 'PostgreSQL', category: 'DATA', use: 'Primary database', usedIn: ['uzhavan', 'yamini', 'kavya', 'icanio'] },
  { name: 'MongoDB', category: 'DATA', use: 'GPS telemetry and logs', usedIn: ['kavya'] },
  { name: 'Redis', category: 'DATA', use: 'Caching and queues', usedIn: ['uzhavan', 'kavya'] },
  { name: 'Flutter', category: 'MOBILE & WEB', use: 'Field and farmer apps', usedIn: ['uzhavan', 'yamini', 'kavya'] },
  { name: 'React', category: 'MOBILE & WEB', use: 'Admin web apps', usedIn: ['yamini', 'kavya'] },
  { name: 'TypeScript', category: 'MOBILE & WEB', use: 'Kavya web client and this site', usedIn: ['kavya'] },
  { name: 'Python', category: 'LANGUAGES & TOOLS', use: 'Main language', usedIn: ['uzhavan', 'neuro', 'driver', 'yamini', 'kavya'] },
  { name: 'Java', category: 'LANGUAGES & TOOLS', use: 'Internship backend work', usedIn: ['icanio'] },
  { name: 'pytest', category: 'LANGUAGES & TOOLS', use: 'Automated backend tests', usedIn: ['uzhavan', 'yamini', 'kavya'] },
]

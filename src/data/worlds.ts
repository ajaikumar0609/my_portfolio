// Story content for the three project worlds.
// Evidence rule: every claim is tagged. Source meanings:
//   code    = read in the project's own source or saved experiment files
//   resume  = Resume.pdf
//   owner   = stated by Ajai in the project brief
//   concept = explanatory definition of a named concept; describes the mechanism,
//             not a claim about implementation details. Always shown next to a SIMULATION label.
// NOT usable: text from the earlier localhost case-study PDFs (they are exports of this
// site's own previous pages, not independent documentation).

import type { ProjectId } from '@/data/content'

export type ClaimSource = 'resume' | 'owner' | 'concept' | 'code'

export interface Claim {
  id: string
  label: string
  text: string
  source: ClaimSource
}

export interface Beat {
  key: 'PROBLEM' | 'SYSTEM' | 'CHALLENGE' | 'SOLUTION' | 'RESULT'
  text: string
  source: ClaimSource
}

export const yamini = {
  beats: [
    {
      key: 'PROBLEM',
      text: 'A business client needed workforce management, service operations and CRM in one system, with GPS live tracking and attendance for people working in the field.',
      source: 'resume',
    },
    {
      key: 'SYSTEM',
      text: 'A Python / FastAPI backend on PostgreSQL, a Flutter mobile app and a React web client.',
      source: 'code',
    },
    {
      key: 'CHALLENGE',
      text: 'Field GPS is messy: apps get backgrounded, connectivity drops, and a continuous stream has to become meaningful routes and attendance.',
      source: 'concept',
    },
    {
      key: 'SOLUTION',
      text: 'The phone stores every point before uploading it, so a lost connection does not lose the route. The server ignores movement smaller than the GPS error, so a parked phone stops looking like a moving one.',
      source: 'code',
    },
    {
      key: 'RESULT',
      text: 'The web ERP is deployed for the client. The repository holds 239 backend test functions. The newest GPS work still needs a full field trial.',
      source: 'code',
    },
  ] as Beat[],
  engineering: [
    { id: 'background-gps', label: 'BACKGROUND GPS', text: 'Location capture that has to keep working when the app is not in the foreground.', source: 'owner' },
    { id: 'auth-lifecycle', label: 'AUTHENTICATION LIFECYCLE', text: 'Refresh tokens are rotated on use and stored only as hashes. One hard bug: the background tracker read tokens from a different Android store than login wrote to, so uploads failed silently.', source: 'code' },
    { id: 'offline-queue', label: 'OFFLINE GPS QUEUE', text: 'Each point is saved on the phone first, then sent oldest-first. Points carry a unique ID so a retry is not stored twice, and points older than 2 hours are dropped.', source: 'code' },
    { id: 'route-segmentation', label: 'ROUTE SEGMENTATION', text: 'Splits a GPS stream into moving, stationary and customer visits. The stop radius grows from 50 to 150 m as GPS accuracy gets worse.', source: 'code' },
    { id: 'high-frequency-writes', label: 'HIGH-FREQUENCY WRITES', text: 'Storing frequent GPS writes from the field workforce.', source: 'owner' },
    { id: 'geofence-attendance', label: 'GEOFENCE ATTENDANCE', text: 'Attendance driven by entering and leaving defined zones.', source: 'owner' },
  ] as Claim[],
  architecture: {
    nodes: [
      { id: 'flutter', label: 'FLUTTER APP', group: 'client' },
      { id: 'react', label: 'REACT WEB', group: 'client' },
      { id: 'api', label: 'FASTAPI', group: 'core' },
      { id: 'auth', label: 'AUTH', group: 'module' },
      { id: 'attendance', label: 'ATTENDANCE', group: 'module' },
      { id: 'gps', label: 'GPS', group: 'module' },
      { id: 'ops', label: 'OPERATIONS', group: 'module' },
      { id: 'pg', label: 'POSTGRESQL', group: 'store' },
          ],
    edges: [
      ['flutter', 'api'], ['react', 'api'],
      ['api', 'auth'], ['api', 'attendance'], ['api', 'gps'], ['api', 'ops'],
      ['api', 'pg'],
    ] as [string, string][],
    note: 'PostgreSQL holds both the ERP and the GPS points.',
  },
}

export const kavya = {
  beats: [
    {
      key: 'PROBLEM',
      text: 'A transport business needed vehicle tracking, trip monitoring, billing and day-to-day transport operations on one platform.',
      source: 'resume',
    },
    {
      key: 'SYSTEM',
      text: 'A Python / FastAPI backend with async SQLAlchemy, a React / TypeScript web client and a Flutter app. PostgreSQL holds fleet data, MongoDB holds GPS and log data, Redis handles caching, and Celery and APScheduler run background jobs. WebSockets carry real-time updates, access uses JWT with role-based permissions, documents go to AWS S3, and a pytest suite covers the backend.',
      source: 'owner',
    },
    {
      key: 'SOLUTION',
      text: 'REST endpoints and a relational schema for fleet operations, with real-time updates pushed over WebSockets.',
      source: 'resume',
    },
    {
      key: 'RESULT',
      text: 'Built January to May 2026. No usage metrics are published for this project.',
      source: 'resume',
    },
  ] as Beat[],
  capabilities: [
    { id: 'gps', label: 'REAL-TIME GPS', text: 'Vehicle positions flowing from GPS devices to the platform, with real-time updates over WebSockets.', source: 'resume' },
    { id: 'trips', label: 'TRIP MANAGEMENT', text: 'Trip monitoring for the fleet.', source: 'resume' },
    { id: 'routes', label: 'ROUTE INTELLIGENCE', text: 'Route information derived from recorded GPS data.', source: 'owner' },
    { id: 'dashboard', label: 'FLEET DASHBOARD', text: 'One operations view over vehicles and trips.', source: 'owner' },
    { id: 'drivers', label: 'DRIVER OPERATIONS', text: 'Driver-side operations in the transport workflow.', source: 'owner' },
    { id: 'logistics', label: 'LOGISTICS DATA', text: 'Billing and transport-operations records.', source: 'resume' },
  ] as Claim[],
  flow: [
    { id: 'device', label: 'GPS DEVICE' },
    { id: 'api', label: 'BACKEND API' },
    { id: 'modules', label: 'VEHICLES · TRIPS · ROUTES · DASHBOARD' },
    { id: 'db', label: 'POSTGRESQL · MONGODB' },
  ],
}

export const uzhavan = {
  status: 'IN DEVELOPMENT',
  beats: [
    {
      key: 'PROBLEM',
      text: 'A language model that sounds confident about pesticide is dangerous. In testing, a small local model invented a dose for a real chemical.',
      source: 'code',
    },
    {
      key: 'SYSTEM',
      text: 'A question runs through a LangGraph pipeline: work out the intent, fetch weather, soil or scheme data, search 520 passages from 317 source pages, answer with a local Qwen2.5 7B model, then validate before anything is shown.',
      source: 'code',
    },
    {
      key: 'CHALLENGE',
      text: 'My first leaf-disease model scored a perfect 1.00 macro-F1 for groundnut. On images from another region it dropped to 0.48 and called almost every healthy leaf sick.',
      source: 'code',
    },
    {
      key: 'SOLUTION',
      text: 'Later versions reached 0.83 on that external set, but with too much variation between runs. It failed the release checks I had set, so the feature stays switched off in production mode.',
      source: 'code',
    },
    {
      key: 'RESULT',
      text: 'English chat, weather, soil and scheme search work on a phone. Tamil chat and voice are not reliable yet, and retrieval quality has not been scored. Those are next.',
      source: 'code',
    },
  ] as Beat[],
  satellite:
    'I also re-ran published satellite models from the SICKLE research team on Cauvery Delta data. The logs reported 0.839 macro-F1 for paddy versus non-paddy; I measured 0.833. These are their models, not mine. Checking them was the work.',
}

export const neuro = {
  beats: [
    { key: 'PROBLEM', text: 'Medical images are scarce. GAN papers often claim that synthetic scans improve classifiers. I wanted to know if that held up on a four-class brain MRI dataset.', source: 'code' },
    { key: 'CHALLENGE', text: 'The first results looked good, for the wrong reason. 1,076 of the 1,600 public test images had a near-copy in the training folder.', source: 'code' },
    { key: 'SYSTEM', text: 'I grouped near-duplicates, kept one image per group, built new train, validation and test sets, and trained three GANs only on the training part: DCGAN, WGAN-GP and a conditional WGAN-GP.', source: 'code' },
    { key: 'SOLUTION', text: 'A fairer control: real images resampled to the same size and class mix as the synthetic set. This control was suggested during AI-assisted review.', source: 'code' },
    { key: 'RESULT', text: 'Synthetic images beat the plain baseline, but not the control. The gain came from class balance, not from the GAN. The simpler DCGAN also made better images than my conditional model.', source: 'code' },
  ] as Beat[],
  conditions: [
    { id: 'A', label: 'Real images only', acc: 0.817, sd: 0.027, f1: 0.786 },
    { id: 'B', label: 'Real + GAN images', acc: 0.839, sd: 0.02, f1: 0.821 },
    { id: 'C', label: 'Real images, same size and mix', acc: 0.869, sd: 0.021, f1: 0.853 },
  ],
  fid: [
    { label: 'Real images (reference)', value: 34.2 },
    { label: 'DCGAN', value: 154.7 },
    { label: 'Conditional WGAN-GP (mine)', value: 177.8 },
    { label: 'WGAN-GP', value: 182.1 },
  ],
  limits: [
    'The dataset has no patient IDs, so scans from one patient could still appear in two sets.',
    'Each GAN was trained once, and classifiers used three seeds. I ran no significance test.',
    'Images are 64 × 64 greyscale. This is a study, not a medical tool.',
  ],
}

export const driver = {
  beats: [
    { key: 'PROBLEM', text: 'Tired and distracted drivers give small warning signs first: longer blinks, yawns, eyes off the road.', source: 'concept' },
    { key: 'SYSTEM', text: 'A webcam feeds a pretrained face model. My code turns its landmarks into eye openness, yawning, head turn and gaze, adds phone detection from pretrained YOLOv8, and combines them into one risk score.', source: 'code' },
    { key: 'SOLUTION', text: 'Eye openness differs between people, so the first 60 frames set a personal threshold. Every signal must last a set time before it counts, and warnings are spoken in Tamil with cooldowns.', source: 'code' },
    { key: 'RESULT', text: 'The desktop prototype runs. It has no accuracy tests yet, seatbelt detection is a rough heuristic, and fleet sync is not connected.', source: 'code' },
  ] as Beat[],
}

export type WorldId = ProjectId

export const worldTheme: Record<WorldId, { bg: string; accent: string; line: string; label: string }> = {
  uzhavan: { bg: '#0a0803', accent: '#D8B35A', line: 'rgba(216,179,90,0.2)', label: 'FIELD' },
  neuro: { bg: '#08060d', accent: '#C3A6FF', line: 'rgba(195,166,255,0.2)', label: 'RESEARCH' },
  driver: { bg: '#0b0606', accent: '#FF8A8A', line: 'rgba(255,138,138,0.2)', label: 'VISION' },
  yamini: { bg: '#0a0705', accent: '#FF9B6A', line: 'rgba(255,155,106,0.2)', label: 'OPERATIONS' },
  kavya: { bg: '#04070d', accent: '#4DE8FF', line: 'rgba(77,232,255,0.18)', label: 'FLEET' },
}

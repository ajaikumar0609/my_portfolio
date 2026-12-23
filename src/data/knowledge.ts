// The passages the "Ask my work" search can quote. Short, first person, and limited to claims backed by
// project code, saved experiment files, or the resume. If it is not written here, the site says it does not know.
import { education, person, type ProjectId } from '@/data/content'

export type Group = ProjectId | 'about'

export interface Passage {
  id: string
  group: Group
  title: string
  text: string
  /** Words a visitor might use that the text itself does not contain. */
  terms: string
  source: 'PROJECT CODE' | 'EXPERIMENT FILES' | 'RESUME' | 'OWNER'
  href: string
}

export const passages: Passage[] = [
  // Uzhavan
  { id: 'uz-what', group: 'uzhavan', title: 'What Uzhavan AI is', text: 'Uzhavan AI is agricultural decision support for farmers. It combines a local language model with retrieval, weather, soil and government scheme data.', terms: 'agriculture farming crop overview project', source: 'PROJECT CODE', href: '/work/uzhavan' },
  { id: 'uz-rag', group: 'uzhavan', title: 'How retrieval works in Uzhavan', text: 'The RAG system searches 520 passages from 317 source pages, using bge-m3 embeddings in a Chroma vector store, and passes the top six to the model.', terms: 'retrieval augmented generation knowledge base semantic search corpus chunking documents', source: 'PROJECT CODE', href: '/work/uzhavan' },
  { id: 'uz-guard', group: 'uzhavan', title: 'The pesticide dose guard', text: 'A small model once invented a pesticide dose. I added a guard that blocks any dose whose number and unit do not appear in the retrieved evidence.', terms: 'llm stop prevent hallucination safety guardrail grounding made up wrong answer validation chemical trust', source: 'PROJECT CODE', href: '/work/uzhavan#guard' },
  { id: 'uz-llm', group: 'uzhavan', title: 'The language model in Uzhavan', text: 'Uzhavan runs Qwen2.5 7B locally through Ollama, inside a LangGraph pipeline that plans, retrieves, answers and validates. There is one model call per question.', terms: 'llm agent agents orchestration local offline inference prompt cost', source: 'PROJECT CODE', href: '/work/uzhavan' },
  { id: 'uz-leaf', group: 'uzhavan', title: 'Why a perfect leaf model failed', text: 'My first leaf-disease model scored 1.00 macro-F1 on groundnut photos from the same source, then 0.48 on photos from another region. It called most healthy leaves sick.', terms: 'plant disease classification overfitting domain shift generalisation generalization computer vision failure mistake accuracy efficientnet', source: 'EXPERIMENT FILES', href: '/work/uzhavan#leaf' },
  { id: 'uz-gate', group: 'uzhavan', title: 'The release gate that stayed shut', text: 'A later leaf model reached 0.83 macro-F1 on the external set, but varied too much between seeds. It failed my release checks, so it stays off in production mode.', terms: 'evaluation evals quality deploy decision threshold variance ship responsible', source: 'EXPERIMENT FILES', href: '/work/uzhavan#leaf' },
  { id: 'uz-sat', group: 'uzhavan', title: 'Checking published satellite models', text: 'I re-ran satellite crop models published by the SICKLE research team. Their log reported 0.839 macro-F1 for paddy; I measured 0.833. The models are theirs, not mine.', terms: 'remote sensing sentinel reproduce reproducibility research paper rice yield', source: 'EXPERIMENT FILES', href: '/work/uzhavan' },
  { id: 'uz-limits', group: 'uzhavan', title: 'What does not work yet in Uzhavan', text: 'Tamil chat and voice are not reliable yet, and retrieval quality has not been scored. English chat, weather, soil and scheme search work on a phone.', terms: 'limitation weakness speech language status unfinished next', source: 'PROJECT CODE', href: '/work/uzhavan' },
  { id: 'uz-scan', group: 'uzhavan', title: 'The disease scan is switched off', text: 'The app is a Tamil and English Flutter app. Its disease-scan endpoint refuses requests on purpose until a leaf model passes testing on photos from another source.', terms: 'mobile frontend research prototype disabled', source: 'RESUME', href: '/work/uzhavan#leaf' },
  // Neuro
  { id: 'mri-what', group: 'neuro', title: 'The brain MRI study', text: 'A college study that trained DCGAN, WGAN-GP and a conditional WGAN-GP to generate brain MRI images, then tested whether those images improve a tumour classifier.', terms: 'medical healthcare gan generative deep learning tumor cancer image generation', source: 'EXPERIMENT FILES', href: '/work/neuro' },
  { id: 'mri-leak', group: 'neuro', title: 'The data leak I found', text: '1,076 of 1,600 public test images, 67 percent, had a near-copy in the training folder. I rebuilt the split without near-duplicates and re-ran every experiment.', terms: 'leakage contamination duplicate deduplication dataset audit split overfitting mistake', source: 'EXPERIMENT FILES', href: '/work/neuro#leak' },
  { id: 'mri-control', group: 'neuro', title: 'Synthetic data did not win', text: 'Adding GAN images raised accuracy from 0.817 to 0.839. Real images resampled to the same size and class mix reached 0.869, so the gain was class balance, not the GAN.', terms: 'control experiment baseline ablation negative result augmentation compare', source: 'EXPERIMENT FILES', href: '/work/neuro#control' },
  { id: 'mri-gan', group: 'neuro', title: 'Which GAN was best', text: 'The simpler DCGAN had a better FID, 154.7, than my conditional WGAN-GP at 177.8. Real images score 34.2, so none of the GANs came close.', terms: 'image quality kid wasserstein gradient penalty comparison', source: 'EXPERIMENT FILES', href: '/work/neuro' },
  // Driver
  { id: 'dms-what', group: 'driver', title: 'The driver monitoring prototype', text: 'A webcam prototype that spots drowsiness, yawning, distraction and phone use, combines them into a risk score, and speaks warnings in Tamil.', terms: 'driving fatigue sleepy camera real-time realtime safety vision detection', source: 'PROJECT CODE', href: '/work/driver' },
  { id: 'dms-live', group: 'driver', title: 'Try the vision model live', text: 'The driver monitoring demo runs on this site, in your browser. It uses a pretrained MediaPipe face model with my own decision logic, and no video leaves your device.', terms: 'demo webcam privacy test edge on-device interactive', source: 'PROJECT CODE', href: '/work/driver#live' },
  { id: 'dms-calib', group: 'driver', title: 'How drowsiness is measured', text: 'The first 60 frames set a personal eye-openness threshold. Eyes closed for two seconds counts as a microsleep, and a 30-second window tracks how often they are shut.', terms: 'ear perclos calibration blink algorithm landmarks eye aspect ratio', source: 'PROJECT CODE', href: '/work/driver#live' },
  { id: 'dms-limits', group: 'driver', title: 'What the driver monitor lacks', text: 'The driver monitor has no accuracy tests yet, seatbelt detection is a rough heuristic, and fleet sync is not connected. The models are pretrained.', terms: 'limitation weakness unfinished status', source: 'PROJECT CODE', href: '/work/driver' },
  // Yamini
  { id: 'ya-what', group: 'yamini', title: 'The Yamini Infotech ERP', text: 'A production ERP for a copier sales and service business: enquiries, service requests, stock, attendance and field tracking, built with FastAPI, PostgreSQL, React and Flutter.', terms: 'client business enterprise deployed backend overview crm', source: 'PROJECT CODE', href: '/work/yamini' },
  { id: 'ya-queue', group: 'yamini', title: 'GPS that survives no signal', text: 'The phone saves each GPS point locally before sending it. Every point has a unique ID, so retries are not stored twice, and points older than two hours are dropped.', terms: 'offline queue connectivity sync idempotent reliability network mobile', source: 'PROJECT CODE', href: '/work/yamini' },
  { id: 'ya-segment', group: 'yamini', title: 'Finding real stops in noisy GPS', text: 'Route segmentation uses a stop radius that grows from 50 to 150 metres as GPS accuracy gets worse, so a parked phone is not drawn as travel.', terms: 'location tracking algorithm noise map stationary geofence', source: 'PROJECT CODE', href: '/work/yamini#segmentation' },
  { id: 'ya-bug', group: 'yamini', title: 'The bug that hid itself', text: 'GPS uploads failed silently because the background tracker read login tokens from a different Android store than the one login wrote to. Tracing that was the hardest bug in the project.', terms: 'debugging hard problem difficult challenge android authentication', source: 'PROJECT CODE', href: '/work/yamini' },
  { id: 'ya-tests', group: 'yamini', title: 'Testing the ERP', text: 'The Yamini backend repository holds 239 test functions and 48 database tables.', terms: 'tests pytest quality scale size coverage', source: 'PROJECT CODE', href: '/work/yamini' },
  { id: 'ya-role', group: 'yamini', title: 'What I did on the Yamini ERP', text: 'I developed and maintained it as a client project, using AI-assisted development. I built the GPS staff tracking and attendance features and debugged them end to end.', terms: 'role contribution responsibility ownership personally part', source: 'RESUME', href: '/work/yamini' },
  // Kavya
  { id: 'ka-what', group: 'kavya', title: 'The Kavya Transports platform', text: 'A fleet management platform covering vehicles, trips, GPS, fuel, documents and billing, with a FastAPI backend, a React web app and a Flutter app.', terms: 'logistics transport truck erp overview client business', source: 'PROJECT CODE', href: '/work/kavya' },
  { id: 'ka-stack', group: 'kavya', title: 'Kavya backend design', text: 'Kavya uses async SQLAlchemy on PostgreSQL, MongoDB for GPS telemetry, Redis, and Celery with APScheduler for background jobs such as polling GPS providers.', terms: 'architecture queue workers database system design scale cache', source: 'PROJECT CODE', href: '/work/kavya' },
  { id: 'ka-ocr', group: 'kavya', title: 'Reading transport documents', text: 'Transport documents are read with Tesseract OCR and rule-based parsing. It is not a trained model.', terms: 'ocr extraction pdf invoice text recognition document', source: 'PROJECT CODE', href: '/work/kavya' },
  { id: 'ka-access', group: 'kavya', title: 'Permissions in Kavya', text: 'Access uses JWT sessions with role-based permissions: 11 roles and branch-level scoping.', terms: 'security rbac auth authentication authorization login', source: 'PROJECT CODE', href: '/work/kavya' },
  { id: 'ka-role', group: 'kavya', title: 'What I did on Kavya', text: 'Kavya was a team project and I was a core contributor. I connected live vehicle GPS data to the backend and built the Flutter map with fleet markers, trails and trip replay.', terms: 'role contribution responsibility ownership personally part', source: 'RESUME', href: '/work/kavya' },
  // About
  { id: 'me-now', group: 'about', title: 'Who Ajai is', text: `I am ${person.name}, an AI engineer from ${person.location}. I build AI, then try to prove it wrong.`, terms: 'who about introduction yourself based location live india', source: 'OWNER', href: '/about' },
  { id: 'me-edu', group: 'about', title: 'Education', text: `I am studying ${education.degree} at ${education.school}, expected to finish in ${education.expected}.`, terms: 'college university degree graduate graduation student study when available start', source: 'RESUME', href: '/about' },
  { id: 'me-icanio', group: 'about', title: 'Spring Boot internship', text: 'In May and June 2025 I was a backend intern at Icanio Tech School, building college ERP modules and REST APIs with Java, Spring Boot and PostgreSQL.', terms: 'experience job company employment intern', source: 'RESUME', href: '/about#experience' },
  { id: 'me-lci', group: 'about', title: 'Web development internship', text: 'In June and July 2024 I interned at LifeChangersInd, building attendance and academic record modules with role-based access for a school ERP.', terms: 'experience job company employment intern', source: 'RESUME', href: '/about#experience' },
  { id: 'me-seeking', group: 'about', title: 'What I am looking for', text: 'I am looking for a paid, on-site AI/ML internship in Bengaluru, Chennai, Hyderabad or Pune.', terms: 'availability available hiring opportunity role position relocate remote seeking open recruiter', source: 'RESUME', href: '/contact' },
  { id: 'me-skills', group: 'about', title: 'My main skills', text: 'I work mostly with Python, PyTorch, FastAPI and PostgreSQL. I have also used Java with Spring Boot, TypeScript with React and Next.js, and Flutter.', terms: 'skill technology technologies stack programming languages tools', source: 'RESUME', href: '/#stack' },
  { id: 'me-resume', group: 'about', title: 'My resume', text: 'My resume is a one-page PDF you can open or download from this site.', terms: 'resume cv curriculum vitae download', source: 'RESUME', href: person.resume },
  { id: 'me-contact', group: 'about', title: 'How to reach me', text: `Email me at ${person.email}. You can also find me on LinkedIn and GitHub, or download my resume from the contact section.`, terms: 'contact hire hiring recruit message talk interview cv phone', source: 'OWNER', href: '/contact' },
  { id: 'me-approach', group: 'about', title: 'How I work', text: 'I test on data the model has never seen, compare against a fair control, and keep a feature switched off if it fails its checks. Then I write down what went wrong.', terms: 'approach method process philosophy principles strengths why different evaluation evals', source: 'OWNER', href: '/evals' },
]

export const SUGGESTIONS = [
  'How do you stop an LLM making things up?',
  'What did you get wrong?',
  'Have you shipped anything to a real client?',
  'Can I try one of your models?',
]

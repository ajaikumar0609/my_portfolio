// Self-hosts the MediaPipe runtime. The library also tries to send usage metrics to Google;
// the Content-Security-Policy in next.config.ts blocks that.
import { cp } from 'node:fs/promises'

// Only the vision runtime: the package also ships a mask tracker (37 MB) that the demo never loads.
await cp('node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe', {
  recursive: true,
  filter: src => !src.includes('mask_tracker'),
})

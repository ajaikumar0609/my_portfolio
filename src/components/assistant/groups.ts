import type { Group } from '@/data/knowledge'
import { worldTheme } from '@/data/worlds'

/** The six parts of Ajai's notes, and where each one sits around the light (y down, as on screen). */
export const GROUPS: { id: Group; name: string; color: string; x: number; y: number }[] = [
  { id: 'uzhavan', name: 'Uzhavan AI', color: worldTheme.uzhavan.accent, x: -0.72, y: -0.62 },
  { id: 'neuro', name: 'Brain MRI', color: worldTheme.neuro.accent, x: 0.72, y: -0.62 },
  { id: 'driver', name: 'Driver Monitoring', color: worldTheme.driver.accent, x: 1, y: 0.05 },
  { id: 'yamini', name: 'Yamini ERP', color: worldTheme.yamini.accent, x: 0.72, y: 0.68 },
  { id: 'kavya', name: 'Kavya Transports', color: worldTheme.kavya.accent, x: -0.72, y: 0.68 },
  { id: 'about', name: 'About Ajai', color: '#F4F1EA', x: -1, y: 0.05 },
]
export const colorOfGroup = (g: Group) => GROUPS.find(x => x.id === g)!.color

// Port of check_chemical_dosage_grounding from Uzhavan's backend/cognitive/graph/nodes/safety_validator.py.
// A dose may only be shown if its number AND unit appear in the retrieved evidence.
const UNIT = '(?:ml|grams?|gms|gm|g|kg|cc|மில்லி|மிலி|கிராம்|கிலோ)'
const PER = '(?:litres?|liters?|lit|l|ha|hectares?|acres?|plants?|tanks?|pumps?|vines?|trees?|லிட்டர்|லி|ஹெக்டேர்|ஏக்கர்|செடி)'
const DOSE = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${UNIT})(?![A-Za-z])[^.\\n]{0,40}?(?<![A-Za-z])${PER}(?![A-Za-z])`, 'gi')

const ML = ['மில்லி', 'மிலி', 'ml', 'cc']
const KG = ['கிலோ', 'kg']
const G = ['கிராம்', 'grams', 'gram', 'gms', 'gm', 'g']
const family = (unit: string) => {
  const u = unit.toLowerCase()
  return ML.includes(u) ? ML : KG.includes(u) ? KG : G
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function doseInEvidence(value: number, unit: string, evidence: string): boolean {
  const forms = [...new Set([String(value), value.toFixed(1), value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')])]
  return new RegExp(`(?<![\\d.])(?:${forms.map(esc).join('|')})\\s*(?:${family(unit).map(esc).join('|')})(?![A-Za-z])`, 'i').test(evidence)
}

export interface DoseCheck {
  text: string
  supported: boolean
}

// The Python version also accepts kg totals derived from a stated kg/ha rate and farm area; that branch is not ported.
export function checkDoses(answer: string, evidence: string): DoseCheck[] {
  const ev = evidence.replace(/,/g, '')
  return [...answer.matchAll(DOSE)].map(m => ({
    text: m[0].trim(),
    supported: doseInEvidence(parseFloat(m[1].replace(/,/g, '')), m[2], ev),
  }))
}

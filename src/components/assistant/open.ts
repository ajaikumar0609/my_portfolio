export const ASK = 'ajai:ask'
export interface AskDetail { question?: string; from?: DOMRect }
/** Opens Ajai's AI from anywhere on the site, with a question already asked if there is one. */
export const openAssistant = (detail: AskDetail = {}) => window.dispatchEvent(new CustomEvent(ASK, { detail }))

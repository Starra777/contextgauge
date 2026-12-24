/**
 * Carries a prompt from the landing page to the tool in this tab's memory.
 * It never goes in the URL or browser storage, and a reload drops it.
 */
export interface Handoff { text: string; model: string }
let pending: Handoff | null = null;
export const setHandoff = (h: Handoff) => { pending = h; };
export const peekHandoff = () => pending;
export const clearHandoff = () => { pending = null; };

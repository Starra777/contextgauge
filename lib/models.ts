/**
 * Gemini models, context windows and saved list prices.
 *
 * lib/server/prices.ts refreshes the prices from Google's pricing page every
 * day. The ones here are the fallback, read by hand on PRICING_AS_OF: USD per
 * million text tokens, paid standard tier. If you edit a row, update that date.
 */
export const PRICING_AS_OF = "2026-12-24";
export const PRICING_URL = "https://aistudio.google.com/docs/pricing";

export interface Rates {
  input: number;
  cachedInput: number;
  output: number;
}

export interface Model {
  id: string;
  name: string;
  /** Google lists input and output as free of charge on the free plan. */
  freePlan: boolean;
  contextWindow: number;
  maxOutput: number;
  /** True when output has its own limit instead of sharing the context window. */
  separateOutput?: true;
  rates: Rates;
  /** Rates for the WHOLE request once input exceeds `above` tokens. */
  longContext?: { above: number; rates: Rates };
  /** A published price change; `from` is an ISO date (UTC). */
  scheduled?: { from: string; rates: Rates };
}

const r = (input: number, cachedInput: number, output: number): Rates => ({ input, cachedInput, output });
const limits = { contextWindow: 1_048_576, maxOutput: 65_536 };
const separate = { ...limits, separateOutput: true } as const;
const flash2027 = { from: "2027-01-01", rates: r(1.5, 0.15, 7.5) };

export const MODELS: readonly Model[] = [
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", freePlan: true, ...separate, rates: r(0.75, 0.075, 3.75), scheduled: flash2027 },
  { id: "gemini-helium", name: "Gemini Helium", freePlan: true, ...limits, rates: r(1.5, 0.075, 7.5) },
  { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", freePlan: true, ...limits, rates: r(1.5, 0.075, 7.5) },
  { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash", freePlan: true, ...separate, rates: r(0.75, 0.075, 3.75), scheduled: flash2027 },
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", freePlan: true, ...separate, rates: r(0.3, 0.03, 2.5) },
  { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite", freePlan: true, ...separate, rates: r(0.25, 0.025, 1.5) },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", freePlan: false, ...limits, rates: r(4, 0.2, 20) },
  { id: "gemini-4-neon", name: "Gemini 4 Neon", freePlan: false, ...limits, rates: r(3, 0.15, 15) },
  { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro (preview)", freePlan: false, ...separate, rates: r(2, 0.2, 12), longContext: { above: 200_000, rates: r(4, 0.4, 18) } },
];

export const DEFAULT_MODEL = "gemini-3.8-flash";

const byId = new Map(MODELS.map((m) => [m.id, m]));
export const findModel = (id: string): Model | undefined => byId.get(id);

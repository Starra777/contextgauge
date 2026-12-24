import type { Model, Rates } from "./models";

export interface CostInput {
  inputTokens: number;
  outputTokens: number;
  /** Share of input tokens served from Gemini's prompt cache, 0 to 1. */
  cachedShare: number;
  requests: number;
}

export interface Cost {
  rates: Rates;
  /** Which price applied, so the UI can explain a jump. */
  tier: "standard" | "long";
  freshInput: number;
  cachedInput: number;
  output: number;
  perRequest: number;
  total: number;
}

export function ratesFor(model: Model, inputTokens: number, on = new Date()) {
  if (model.longContext && inputTokens > model.longContext.above) {
    return { rates: model.longContext.rates, tier: "long" as const };
  }
  if (model.scheduled && on >= new Date(`${model.scheduled.from}T00:00:00Z`)) {
    return { rates: model.scheduled.rates, tier: "standard" as const };
  }
  return { rates: model.rates, tier: "standard" as const };
}

/** Cache reads only: cache-write surcharges are not modelled (the UI says so). */
export function projectCost(model: Model, c: CostInput, on?: Date): Cost {
  const { rates, tier } = ratesFor(model, c.inputTokens, on);
  const cachedTokens = c.inputTokens * c.cachedShare;
  const freshInput = ((c.inputTokens - cachedTokens) * rates.input) / 1e6;
  const cachedInput = (cachedTokens * rates.cachedInput) / 1e6;
  const output = (c.outputTokens * rates.output) / 1e6;
  const perRequest = freshInput + cachedInput + output;
  return { rates, tier, freshInput, cachedInput, output, perRequest, total: perRequest * c.requests };
}

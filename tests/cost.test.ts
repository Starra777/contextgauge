import { describe, expect, it } from "vitest";
import { projectCost, ratesFor } from "@/lib/cost";
import { DEFAULT_MODEL, findModel, MODELS } from "@/lib/models";

const m = (id: string) => findModel(id)!;
const base = { outputTokens: 0, cachedShare: 0, requests: 1 };

describe("cost", () => {
  it("adds fresh input, cached input and output", () => {
    // 50k in + 15k out on Helium: 0.075 + 0.1125. With 40k cached: 0.015 + 0.003 + 0.1125.
    const plain = projectCost(m("gemini-helium"), { ...base, inputTokens: 50_000, outputTokens: 15_000 });
    expect(plain.perRequest).toBeCloseTo(0.1875, 10);
    const cached = projectCost(m("gemini-helium"), { ...base, inputTokens: 50_000, outputTokens: 15_000, cachedShare: 0.8 });
    expect(cached.perRequest).toBeCloseTo(0.1305, 10);
  });
  it("applies long-context rates strictly above the threshold, to the whole request", () => {
    const pro = m("gemini-3.1-pro-preview");
    expect(ratesFor(pro, 200_000).tier).toBe("standard");
    const over = projectCost(pro, { ...base, inputTokens: 200_001, outputTokens: 1_000_000 });
    expect(over.tier).toBe("long");
    expect(over.freshInput).toBeCloseTo(0.800004, 10);
    expect(over.output).toBe(18);
  });
  it("switches to scheduled prices on their start date", () => {
    const flash = m("gemini-3.8-flash");
    expect(ratesFor(flash, 1, new Date("2026-12-31T23:59:59Z")).rates.input).toBe(0.75);
    expect(ratesFor(flash, 1, new Date("2027-01-01T00:00:00Z")).rates.input).toBe(1.5);
  });
  it("scales by request volume", () => {
    const c = projectCost(m("gemini-4-carbon"), { ...base, inputTokens: 1000, requests: 10_000 });
    expect(c.total).toBeCloseTo(40, 10);
  });
});

describe("model table", () => {
  it("starts on a model that the free plan includes", () => {
    expect(m(DEFAULT_MODEL).freePlan).toBe(true);
  });
  it("has unique ids and sane numbers", () => {
    expect(new Set(MODELS.map((x) => x.id)).size).toBe(MODELS.length);
    for (const x of MODELS) {
      expect(x.rates.cachedInput).toBeLessThan(x.rates.input);
      expect(x.rates.output).toBeGreaterThan(x.rates.input);
      if (x.longContext) expect(x.longContext.above).toBeLessThan(x.contextWindow);
    }
  });
});

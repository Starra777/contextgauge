import { describe, expect, it } from "vitest";
import { findModel, MODELS } from "@/lib/models";
import { readPricingPage } from "@/lib/pricing";

const section = (id: string, free: string, input: string, output: string, cached: string) => `
## Model {#${id}}

*[\`${id}\`](/docs/models/${id})*

Standard

<table>
<tr><th>

Feature

</th><th>

Free Tier

</th><th>

Paid Tier, per 1M tokens in USD

</th></tr>
<tr><th>Input price</th><th>${free}</th><th>${input}</th></tr>
<tr><td>Output price (including thinking tokens)</td><td>${free}</td><td>${output}</td></tr>
<tr><td>Context caching price</td><td>${free}</td><td>${cached}</td></tr>
</table>

Batch

<table><tr><th>Feature</th></tr></table>
`;
const read = (page: string) => readPricingPage(page, "2027-02-01T00:00:00.000Z");
const get = (page: string, id: string) => read(page).models.find((m) => m.id === id)!;

describe("reading Google's pricing page", () => {
  it("picks up a changed price and free-plan status", () => {
    const m = get(section("gemini-helium", "Not available", "$2.00", "$9.00", "$0.10   \nImplicit caching only."), "gemini-helium");
    expect(m).toMatchObject({ freePlan: false, rates: { input: 2, cachedInput: 0.1, output: 9 } });
  });
  it("reads scheduled changes and ignores storage fees", () => {
    const m = get(section("gemini-3.8-flash", "Free of charge",
      "$0.75 through December 31, 2026.   \n$1.50 starting January 1, 2027.",
      "$3.75 through December 31, 2026.   \n$7.50 starting January 1, 2027.",
      "$0.075 through December 31, 2026.   \n$0.15 starting January 1, 2027.   \n$0.50 / 1,000,000 tokens per hour (storage price) through December 31, 2026."), "gemini-3.8-flash");
    expect(m).toEqual(findModel("gemini-3.8-flash"));
  });
  it("drops a scheduled change once Google does", () => {
    const m = get(section("gemini-3.8-flash", "Free of charge", "$1.50", "$7.50", "$0.15"), "gemini-3.8-flash");
    expect(m.rates.input).toBe(1.5);
    expect(m.scheduled).toBeUndefined();
  });
  it("reads long-prompt rates", () => {
    const m = get(section("gemini-3.1-pro-preview", "Not available",
      "$2.00, prompts <= 200k tokens    \n$4.00, prompts > 200k tokens", "$12.00, prompts <= 200k tokens\n$18.00, prompts > 200k",
      "$0.20, prompts <= 200k tokens\n$0.40, prompts > 200k\n$4.50 / 1,000,000 tokens per hour (storage price)"), "gemini-3.1-pro-preview");
    expect(m).toEqual(findModel("gemini-3.1-pro-preview"));
  });
  it("uses the text price, not the audio price", () => {
    const m = get(section("gemini-3.1-flash-lite", "Free of charge", "$0.30 (text / image / video)    \n$0.50 (audio)", "$1.60", "$0.03 (text / image / video)\n$0.05 (audio)"), "gemini-3.1-flash-lite");
    expect(m.rates).toEqual({ input: 0.3, cachedInput: 0.03, output: 1.6 });
  });
  it.each([
    ["unknown wording", "$1.50 on weekdays"],
    ["an implausible jump", "$1500"],
    ["a missing price", "Contact sales"],
  ])("keeps the saved price for %s", (_, input) => {
    const good = section("gemini-4-neon", "Not available", "$3.50", "$16.00", "$0.20");
    const p = read(good + section("gemini-helium", "Free of charge", input, "$7.50", "$0.075"));
    expect(p.live).toEqual(["gemini-4-neon"]);
    expect(p.models.find((m) => m.id === "gemini-helium")).toEqual(findModel("gemini-helium"));
  });
  it("falls back to the saved table when nothing can be read", () => {
    expect(read("<html>Sign in</html>")).toEqual({ models: MODELS, live: [], checkedAt: null });
  });
});

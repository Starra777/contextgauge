import { MODELS, type Model, type Rates } from "./models";

export interface Pricing {
  models: Model[];
  /** Models whose prices came from Google's page just now, not the saved table. */
  live: string[];
  /** When Google's page was last read, or null if it couldn't be. */
  checkedAt: string | null;
}

export const savedPricing = (): Pricing => ({ models: [...MODELS], live: [], checkedAt: null });

interface Tiers {
  now: number;
  /** Price above a prompt-size threshold. */
  over?: { above: number; price: number };
  /** Price from a published future date (ISO, UTC). */
  next?: { from: string; price: number };
}

const PRICE = String.raw`^\$(\d+(?:\.\d+)?)`;
const PATTERNS = {
  flat: new RegExp(`${PRICE}(?: \\(text[^)]*\\))?$`),
  until: new RegExp(`${PRICE} through ([A-Z][a-z]+ \\d{1,2}, \\d{4})\\.?$`),
  from: new RegExp(`${PRICE} starting ([A-Z][a-z]+ \\d{1,2}, \\d{4})\\.?$`),
  under: new RegExp(`${PRICE}, prompts <= (\\d+)k(?: tokens)?$`),
  over: new RegExp(`${PRICE}, prompts > (\\d+)k(?: tokens)?$`),
};

/** Reads one price cell. Throws on wording it doesn't recognise: no price beats a wrong one. */
function readCell(cell: string): Tiers {
  const lines = cell
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("$") && !l.includes("storage price") && !/\(audio\)$/.test(l));
  const found: Partial<Record<keyof typeof PATTERNS, RegExpMatchArray>> = {};
  for (const line of lines) {
    const kind = (Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).find((k) => PATTERNS[k].test(line));
    if (!kind || found[kind]) throw new Error("unrecognised price");
    found[kind] = line.match(PATTERNS[kind])!;
  }
  const { flat, until, from, under, over } = found;
  if (lines.length === 1 && flat) return { now: Number(flat[1]) };
  if (lines.length === 2 && until && from) {
    const iso = new Date(`${from[2]} UTC`).toISOString().slice(0, 10);
    return { now: Number(until[1]), next: { from: iso, price: Number(from[1]) } };
  }
  if (lines.length === 2 && under && over && under[2] === over[2])
    return { now: Number(under[1]), over: { above: Number(over[2]) * 1000, price: Number(over[1]) } };
  throw new Error("unrecognised price");
}

function sane(r: Rates, saved: Rates) {
  const near = (a: number, b: number) => a > 0 && a / b < 10 && b / a < 10;
  return r.cachedInput < r.input && r.input < r.output && near(r.input, saved.input) && near(r.cachedInput, saved.cachedInput) && near(r.output, saved.output);
}

function readModel(page: string, saved: Model): Model {
  const start = page.indexOf(`{#${saved.id}}`);
  if (start < 0) throw new Error("no section");
  const end = page.indexOf("\n## ", start);
  const section = page.slice(start, end < 0 ? undefined : end);
  // The first table is the standard tier; batch, flex and priority follow it.
  const [intro = "", rest = ""] = section.split("<table>", 2);
  if (!section.includes(`[\`${saved.id}\`]`) || !/\nStandard\s*$/.test(intro)) throw new Error("unexpected layout");

  const rows = rest.split("</table>")[0]!.split("</tr>").map((row) => [...row.matchAll(/<t[hd]>([\s\S]*?)<\/t[hd]>/g)].map((c) => c[1]!.trim()));
  if (rows[0]?.[1] !== "Free Tier" || !rows[0][2]?.includes("per 1M tokens in USD")) throw new Error("unexpected columns");
  const row = (label: string) => {
    const hit = rows.find((r) => r[0]?.startsWith(label));
    if (!hit || hit.length !== 3) throw new Error("missing row");
    return { free: hit[1] === "Free of charge", tiers: readCell(hit[2]!) };
  };
  const input = row("Input price"), output = row("Output price"), cached = row("Context caching price");

  const pick = (get: (t: Tiers) => number | undefined): Rates | undefined => {
    const [i, c, o] = [get(input.tiers), get(cached.tiers), get(output.tiers)];
    if (i === undefined && c === undefined && o === undefined) return undefined;
    if (i === undefined || o === undefined) throw new Error("mismatched tiers");
    return { input: i, cachedInput: c ?? cached.tiers.now, output: o };
  };
  const rates = pick((t) => t.now)!;
  const over = pick((t) => t.over?.price);
  const next = pick((t) => t.next?.price);
  if (![rates, over, next].every((r) => !r || sane(r, saved.rates))) throw new Error("implausible price");

  const { longContext: _l, scheduled: _s, ...rest_ } = saved;
  return {
    ...rest_,
    freePlan: input.free && output.free,
    rates,
    ...(over && { longContext: { above: input.tiers.over!.above, rates: over } }),
    ...(next && { scheduled: { from: input.tiers.next!.from, rates: next } }),
  };
}

/** Reads Google's pricing page. A model that can't be read with confidence keeps its saved price. */
export function readPricingPage(page: string, checkedAt: string): Pricing {
  const live: string[] = [];
  const models = MODELS.map((saved) => {
    try {
      const model = readModel(page, saved);
      live.push(saved.id);
      return model;
    } catch {
      return saved;
    }
  });
  return live.length > 0 ? { models, live, checkedAt } : savedPricing();
}

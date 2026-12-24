import "server-only";
import { readPricingPage, savedPricing, type Pricing } from "@/lib/pricing";

// Google serves its pricing page as Markdown at this address. No key is sent.
const SOURCE = "https://aistudio.google.com/docs/pricing.md";
const DAY = 24 * 60 * 60 * 1000;
const RETRY = 10 * 60 * 1000;

let cached: Pricing | null = null;
let refreshAfter = 0;
let pending: Promise<Pricing> | null = null;

async function load(): Promise<Pricing> {
  let fresh = savedPricing();
  try {
    const res = await fetch(SOURCE, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (res.ok) fresh = readPricingPage(await res.text(), new Date().toISOString());
  } catch {
    // Offline or slow: use the last prices read, or the saved table.
  }
  refreshAfter = Date.now() + (fresh.checkedAt ? DAY : RETRY);
  if (fresh.checkedAt || !cached) cached = fresh;
  return cached;
}

/** Prices from Google's page, read at most once a day. Never throws. */
export async function getPricing(): Promise<Pricing> {
  if (cached && Date.now() < refreshAfter) return cached;
  pending ??= load().finally(() => { pending = null; });
  // After the first read, answer from memory while the refresh runs.
  return cached ?? pending;
}

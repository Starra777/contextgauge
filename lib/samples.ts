/** Real counts from Gemini's countTokens, measured on 2026-12-24 with Gemini 3.8 Flash. */
export const SAMPLES = [
  { label: "One sentence", detail: "\u201cThe quick brown fox jumps over the lazy dog.\u201d", tokens: 11 },
  { label: "A support chat", detail: "Three short messages, the assistant\u2019s instructions and one tool", tokens: 144 },
  { label: "A whole novel", detail: "Pride and Prejudice, the full Project Gutenberg text", tokens: 188_841 },
] as const;
export const SAMPLE_MODEL = "gemini-3.8-flash";

/** The app's built-in support chat example, counted for each model on the same day. */
export const EXAMPLE_COUNTS: Record<string, number> = {
  "gemini-3.8-flash": 144,
  "gemini-helium": 194,
  "gemini-4-hydrogen": 194,
  "gemini-3.6-flash": 144,
  "gemini-3.5-flash-lite": 144,
  "gemini-3.1-flash-lite": 144,
  "gemini-4-carbon": 194,
  "gemini-4-neon": 194,
  "gemini-3.1-pro-preview": 144,
};

/** Short prompts for the landing page demo, counted the same way. */
export const DEMO_PROMPTS = [
  { text: "Write a friendly reply to a customer whose order is nine days late. Offer to check the tracking, and keep it under four sentences.", tokens: 28 },
  { text: "Find the bug in this function. It gets the total right for one item but doubles it when the cart has two, and I can't see why.", tokens: 33 },
  { text: "Write a bedtime story about a lighthouse keeper who befriends a whale. Keep it gentle, and end with everyone asleep.", tokens: 25 },
] as const;

import "server-only";
import { CountError } from "./errors";

/** Treats the untouched .env.example placeholder as "not set". */
function read(): string | undefined {
  const value = process.env.GEMINI_API_KEY?.trim();
  return value && value !== "your-gemini-api-key" ? value : undefined;
}

export const isConfigured = () => read() !== undefined;

export function requireKey(): string {
  const key = read();
  if (!key) throw new CountError("not_configured", "Counting is unavailable right now. Please try again later.");
  return key;
}

import "server-only";
import type { CountRequest } from "@/lib/contract";
import { findModel } from "@/lib/models";
import { requireKey } from "./env";
import { CountError, fromStatus } from "./errors";

const TIMEOUT_MS = 20_000;

/** Counts with Gemini's own countTokens API. This never generates a reply. */
export async function countTokens(req: CountRequest, clientSignal?: AbortSignal): Promise<number> {
  if (!findModel(req.model)) throw new CountError("unknown_model", "That model isn't in ContextGauge's model table.");
  const key = requireKey();
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    return await call(req, key, clientSignal ? AbortSignal.any([timeout, clientSignal]) : timeout);
  } catch (err) {
    if (timeout.aborted) throw new CountError("timeout", "Gemini took too long to count this prompt. Try again.");
    if (err instanceof CountError || clientSignal?.aborted) throw err;
    throw new CountError("provider_error", "Couldn't reach Gemini from the server.");
  }
}

async function call(req: CountRequest, key: string, signal: AbortSignal): Promise<number> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(req.model)}:countTokens`, {
    method: "POST",
    // The key goes in a header, never the URL, so it can't end up in proxy logs.
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    // `contents` alone would leave out the system instructions and tools;
    // `generateContentRequest` counts the full request.
    body: JSON.stringify({
      generateContentRequest: {
        model: `models/${req.model}`,
        contents: req.messages.map((m) => ({ role: m.role, parts: [{ text: m.content }] })),
        ...(req.system && { systemInstruction: { parts: [{ text: req.system }] } }),
        ...(req.tools.length > 0 && { tools: [{ functionDeclarations: req.tools }] }),
      },
    }),
    signal,
    cache: "no-store",
    redirect: "error",
  });
  const data = (await res.json().catch(() => null)) as { totalTokens?: unknown } | null;
  if (!res.ok) {
    // Google reports a bad key as a 400. Look for that one marker and discard
    // the rest of the body, which can quote the prompt.
    const badKey = res.status === 400 && JSON.stringify(data).includes("API_KEY_INVALID");
    throw fromStatus(badKey ? 401 : res.status, req.model, Number(res.headers.get("retry-after")) || undefined);
  }
  const count = data?.totalTokens;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0)
    throw new CountError("provider_error", "Gemini returned a response without a token count.");
  return count;
}

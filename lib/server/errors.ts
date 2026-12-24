import type { ErrorCode } from "@/lib/contract";

const STATUS: Record<ErrorCode, number> = {
  invalid_request: 400,
  forbidden_origin: 403,
  unknown_model: 404,
  payload_too_large: 413,
  unsupported_model: 422,
  rejected: 422,
  rate_limited: 429,
  auth_failed: 502,
  provider_error: 502,
  not_configured: 503,
  timeout: 504,
};

/**
 * The only error type whose message reaches the browser. Messages are written
 * by us: raw Gemini errors can quote the prompt or part of a key.
 */
export class CountError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.status = STATUS[code];
  }
}

export function fromStatus(status: number, model: string, retryAfter?: number) {
  // Visitors can't fix the owner's key, so they only learn that counting is down. The route logs why.
  if (status === 401 || status === 402 || status === 403)
    return new CountError("auth_failed", "Counting is unavailable right now. Please try again later.");
  if (status === 404) return new CountError("unsupported_model", `Gemini doesn't offer token counting for ${model} right now.`);
  if (status === 429) return new CountError("rate_limited", "Gemini is rate limiting token counts. Try again shortly.", retryAfter);
  if (status === 413) return new CountError("payload_too_large", "This prompt is larger than Gemini accepts in one request.");
  if (status >= 400 && status < 500)
    return new CountError("rejected", `Gemini couldn't count this request for ${model}. A message or tool definition may not be valid for it.`);
  return new CountError("provider_error", "Gemini is having trouble right now. Try again shortly.");
}

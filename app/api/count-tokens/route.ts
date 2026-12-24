import { CountRequest, LIMITS, type CountResponse } from "@/lib/contract";
import { CountError } from "@/lib/server/errors";
import { countTokens } from "@/lib/server/gemini";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Per visitor: one edit is up to three counts, or eleven with Compare open.
const limiter = createRateLimiter(240, 60_000);
// Everyone together, so a crowd can't use up the key's own limit.
const total = createRateLimiter(1500, 60_000);

function reply(body: CountResponse, status = 200, retryAfter?: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store", ...(retryAfter && { "retry-after": String(retryAfter) }) },
  });
}

/** Stops other websites from using this server's key through a visitor's browser. */
function assertSameOrigin(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none")
    throw new CountError("forbidden_origin", "Cross-site requests aren't allowed.");
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    throw new CountError("invalid_request", "Send the request as application/json.");
}

/** Reads at most LIMITS.bodyBytes; Content-Length alone can be missing or wrong. */
async function readBody(req: Request): Promise<unknown> {
  const tooLarge = () =>
    new CountError("payload_too_large", `Requests are limited to ${LIMITS.bodyBytes / 1024 / 1024} MB.`);
  if (Number(req.headers.get("content-length")) > LIMITS.bodyBytes) throw tooLarge();
  if (!req.body) throw new CountError("invalid_request", "The request body is empty.");

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > LIMITS.bodyBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new CountError("invalid_request", "The request body isn't valid JSON.");
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);

    const client = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const allowed = limiter(client);
    if (!allowed.ok) throw new CountError("rate_limited", "Too many counts in a minute. Pausing briefly.", allowed.retryAfter);
    const room = total("all");
    if (!room.ok) throw new CountError("rate_limited", "ContextGauge is busy. Try again in a minute.", room.retryAfter);

    const parsed = CountRequest.safeParse(await readBody(req));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      // Path and rule only: never the offending value, which may be prompt text.
      const where = issue?.path.join(".");
      throw new CountError("invalid_request", `${where ? `${where}: ` : ""}${issue?.message ?? "Invalid request."}`);
    }

    const inputTokens = await countTokens(parsed.data, req.signal);
    return reply({ ok: true, model: parsed.data.model, inputTokens });
  } catch (err) {
    if (err instanceof CountError) {
      const { code, message, retryAfter } = err;
      if (code === "auth_failed" || code === "not_configured") console.error(`count-tokens: ${code}. Check GEMINI_API_KEY and its Google project.`);
      return reply({ ok: false, error: { code, message, ...(retryAfter && { retryAfter }) } }, err.status, retryAfter);
    }
    if (req.signal.aborted) return new Response(null, { status: 499 });
    // Log the kind of failure only. Error objects can carry the request body.
    console.error("count-tokens failed:", err instanceof Error ? err.name : "unknown error");
    return reply({ ok: false, error: { code: "provider_error", message: "Something went wrong while counting." } }, 500);
  }
}

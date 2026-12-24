import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/count-tokens/route";
import { LIMITS } from "@/lib/contract";

const SECRET = "PROMPT-SECRET-7731";
const ID = "gemini-3.8-flash";
const tool = { name: "get_weather", description: "Weather", parameters: { type: "object", properties: { city: { type: "string" } } } };
const full = (model = ID) => ({
  model,
  system: "Be brief.",
  messages: [
    { role: "user", content: SECRET },
    { role: "model", content: "Hi" },
    { role: "user", content: "Bye" },
  ],
  tools: [tool],
});

let ip = 0;
const send = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/count-tokens", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${ip++}`, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const fetchMock = vi.fn<typeof fetch>();
const upstream = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
const sent = () => {
  const [url, init] = fetchMock.mock.calls[0]!;
  return { url: String(url), headers: new Headers(init?.headers as HeadersInit), body: JSON.parse(String(init?.body)) };
};
const logs = ["log", "info", "warn", "error", "debug"] as const;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "test-KEY");
  for (const l of logs) vi.spyOn(console, l).mockImplementation(() => {});
});
afterEach(() => {
  // Holds for every test in this file, including the failure paths.
  for (const l of logs) expect(JSON.stringify(vi.mocked(console[l]).mock.calls)).not.toContain(SECRET);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("counting", () => {
  it("sends the whole request, including system instructions and tools, to countTokens", async () => {
    upstream({ totalTokens: 43 });
    const res = await send(full());
    expect(await res.json()).toEqual({ ok: true, model: ID, inputTokens: 43 });
    const s = sent();
    expect(s.url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${ID}:countTokens`);
    expect(s.headers.get("x-goog-api-key")).toBe("test-KEY");
    const g = s.body.generateContentRequest;
    expect(g.model).toBe(`models/${ID}`);
    expect(g.contents.map((c: { role: string }) => c.role)).toEqual(["user", "model", "user"]);
    expect(g.systemInstruction.parts[0].text).toBe("Be brief.");
    expect(g.tools).toEqual([{ functionDeclarations: [tool] }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("failures", () => {
  it.each([[400, "rejected"], [401, "auth_failed"], [402, "auth_failed"], [403, "auth_failed"], [404, "unsupported_model"], [429, "rate_limited"], [500, "provider_error"]])(
    "maps upstream %i to %s without echoing it",
    async (status, code) => {
      upstream({ error: { message: `bad: ${SECRET} test-KEY` } }, status);
      const text = await (await send(full())).text();
      expect(JSON.parse(text).error.code).toBe(code);
      expect(text).not.toContain(SECRET);
      expect(text).not.toContain("test-KEY");
    },
  );
  it("recognises Google's 400 for a bad key", async () => {
    upstream({ error: { code: 400, message: "API key not valid", details: [{ reason: "API_KEY_INVALID" }] } }, 400);
    expect((await (await send(full())).json()).error.code).toBe("auth_failed");
  });
  it("reports a network failure without leaking details", async () => {
    fetchMock.mockRejectedValue(new TypeError(`fetch failed ${SECRET}`));
    const text = await (await send(full())).text();
    expect(JSON.parse(text).error.code).toBe("provider_error");
    expect(text).not.toContain(SECRET);
  });
  it.each([undefined, "", "your-gemini-api-key"])("reports a missing or placeholder key (%s)", async (v) => {
    vi.stubEnv("GEMINI_API_KEY", v);
    const res = await send(full());
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("not_configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects a 200 without a count instead of inventing one", async () => {
    upstream({ nope: 1 });
    expect((await (await send(full())).json()).error.code).toBe("provider_error");
  });
});

describe("validation, before any call to Gemini", () => {
  afterEach(() => expect(fetchMock).not.toHaveBeenCalled());
  const code = async (r: Response) => [r.status, (await r.json()).error.code];

  it("rejects malformed payloads", async () => {
    const ok = full();
    for (const bad of ["{", "null", { ...ok, messages: [] }, { ...ok, messages: [{ role: "system", content: "x" }] }, { ...ok, extra: 1 }, { ...ok, tools: [{ name: "bad name", description: "x" }] }, { ...ok, messages: "x" }])
      expect(await code(await send(bad))).toEqual([400, "invalid_request"]);
  });
  it("rejects unknown models, including path tricks", async () => {
    expect(await code(await send(full("gemini-../../x")))).toEqual([404, "unknown_model"]);
    expect(await code(await send(full("claude-opus-5-6")))).toEqual([404, "unknown_model"]);
  });
  it("rejects oversized bodies", async () => {
    expect(await code(await send("x".repeat(LIMITS.bodyBytes + 1)))).toEqual([413, "payload_too_large"]);
  });
  it("rejects cross-site and non-JSON requests", async () => {
    expect(await code(await send(full(), { "sec-fetch-site": "cross-site" }))).toEqual([403, "forbidden_origin"]);
    expect(await code(await send(full(), { "content-type": "text/plain" }))).toEqual([400, "invalid_request"]);
  });
  it("rate limits per client", async () => {
    let last!: Response;
    for (let i = 0; i <= 240; i++) last = await send("{", { "x-forwarded-for": "9.9.9.9" });
    expect(await code(last)).toEqual([429, "rate_limited"]);
    expect(Number(last.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

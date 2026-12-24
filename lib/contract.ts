import { z } from "zod";

/** Shared by the browser and the API route. Contains no secrets. */
export const LIMITS = {
  // Vercel rejects bodies over 4.5 MB before they reach us.
  bodyBytes: 4 * 1024 * 1024,
  messages: 200,
  tools: 128,
} as const;

const Message = z.strictObject({
  role: z.enum(["user", "model"]),
  content: z.string().min(1, "Message content can't be empty."),
});

const Schema = z.looseObject({ type: z.string().regex(/^object$/i, 'Must be "object".') });

/** A Gemini function declaration, sent to the API exactly as written. */
export const Tool = z.strictObject({
  name: z.string().regex(/^[a-zA-Z0-9_:.-]{1,128}$/, "Tool names use letters, digits, _ : . and - (128 max)."),
  description: z.string().min(1, "Gemini requires a description."),
  parameters: Schema.optional(),
  parametersJsonSchema: Schema.optional(),
});

export const CountRequest = z.strictObject({
  model: z.string().min(1).max(100),
  system: z.string().default(""),
  messages: z.array(Message).min(1, "Add at least one message.").max(LIMITS.messages),
  tools: z.array(Tool).max(LIMITS.tools).default([]),
});

export type CountRequest = z.infer<typeof CountRequest>;
export type ToolDef = z.infer<typeof Tool>;
export type ChatMessage = CountRequest["messages"][number];

export type ErrorCode =
  | "invalid_request"
  | "payload_too_large"
  | "forbidden_origin"
  | "unknown_model"
  | "not_configured"
  | "unsupported_model"
  | "auth_failed"
  | "rate_limited"
  | "rejected"
  | "timeout"
  | "provider_error";

export type CountResponse =
  | { ok: true; model: string; inputTokens: number }
  | { ok: false; error: { code: ErrorCode; message: string; retryAfter?: number } };

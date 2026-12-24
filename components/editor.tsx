"use client";
import { useId, useState } from "react";
import type { ChatMessage } from "@/lib/contract";

export interface Draft {
  system: string;
  turns: (ChatMessage & { id: number })[];
  tools: string;
}

let nextId = 1;
export const turn = (role: ChatMessage["role"], content = "") => ({ id: nextId++, role, content });
export const emptyDraft = (): Draft => ({ system: "", turns: [turn("user")], tools: "" });

const EXAMPLE_TOOLS = JSON.stringify(
  [
    {
      name: "search_orders",
      description: "Find a customer's orders by email address.",
      parameters: {
        type: "object",
        properties: { email: { type: "string" }, limit: { type: "integer" } },
        required: ["email"],
      },
    },
  ],
  null,
  2,
);

const exampleDraft = (): Draft => ({
  system:
    "You are a support agent for an online bookshop. Answer in two sentences or fewer. Look up the order before you answer any question about delivery, and never promise a refund.",
  turns: [
    turn("user", "Hi, my order hasn't arrived and it's been nine days."),
    turn("model", "I'm sorry about the wait. Which email address did you order with?"),
    turn("user", "It's reader@example.com. The order had three paperbacks in it."),
  ],
  tools: EXAMPLE_TOOLS,
});

export function Editor({ draft, onChange, toolsError }: { draft: Draft; onChange: (d: Draft) => void; toolsError: string | null }) {
  const id = useId();
  const [toolsOpen, setToolsOpen] = useState(false);
  const blank = !draft.system && !draft.tools && draft.turns.every((t) => !t.content);
  const setTurn = (tid: number, patch: Partial<ChatMessage>) =>
    onChange({ ...draft, turns: draft.turns.map((t) => (t.id === tid ? { ...t, ...patch } : t)) });

  return (
    <section aria-labelledby={`${id}-h`} className="panel">
      <header className="flex min-h-14 items-center justify-between gap-3 px-5 pt-4 sm:px-6">
        <h2 id={`${id}-h`} className="text-xl font-semibold tracking-tight">Add your prompt</h2>
        {blank ? (
          <button type="button" className="btn" onClick={() => { onChange(exampleDraft()); setToolsOpen(true); }}>Load an example</button>
        ) : (
          <button type="button" className="btn" onClick={() => onChange(emptyDraft())}>Clear</button>
        )}
      </header>

      <div className="space-y-6 p-5 sm:p-6">
        <div>
          <label htmlFor={`${id}-sys`} className="block font-medium">System instructions <span className="font-normal text-quiet">(optional)</span></label>
          <p id={`${id}-sysh`} className="mb-1.5 text-quiet">Rules the model follows in every reply, such as its role or tone.</p>
          <textarea
            id={`${id}-sys`}
            className="field editor min-h-20"
            spellCheck={false}
            aria-describedby={`${id}-sysh`}
            placeholder="You are a friendly assistant who answers in plain English."
            value={draft.system}
            onChange={(e) => onChange({ ...draft, system: e.target.value })}
          />
        </div>

        <div className="space-y-3">
          <div>
            <h3 className="font-medium">Messages</h3>
            <p className="text-quiet">What you&apos;re asking. For a single question, one &ldquo;You&rdquo; message is enough. To measure a longer chat, add Gemini&apos;s replies too.</p>
          </div>
          {draft.turns.map((t, i) => (
            <div key={t.id} className="overflow-hidden rounded-[12px] border border-edge focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
              <div className="flex items-center justify-between border-b border-line bg-canvas pl-1 pr-1">
                <select
                  aria-label={`Who sent message ${i + 1}`}
                  className="min-h-8 rounded bg-transparent px-2 font-medium"
                  value={t.role}
                  onChange={(e) => setTurn(t.id, { role: e.target.value as ChatMessage["role"] })}
                >
                  <option value="user">You</option>
                  <option value="model">Gemini</option>
                </select>
                {draft.turns.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove message ${i + 1}`}
                    className="min-h-8 rounded px-2 text-quiet hover:text-ink"
                    onClick={() => onChange({ ...draft, turns: draft.turns.filter((x) => x.id !== t.id) })}
                  >
                    Remove
                  </button>
                )}
              </div>
              <textarea
                aria-label={`Message ${i + 1}, from ${t.role === "user" ? "you" : "Gemini"}`}
                className={`editor bg-white outline-none ${draft.turns.length === 1 ? "min-h-56" : "min-h-16"}`}
                spellCheck={false}
                placeholder={i === 0 ? "Paste or type your prompt here" : ""}
                value={t.content}
                onChange={(e) => setTurn(t.id, { content: e.target.value })}
              />
            </div>
          ))}
          <button
            type="button"
            className="btn"
            onClick={() => onChange({ ...draft, turns: [...draft.turns, turn(draft.turns.at(-1)?.role === "user" ? "model" : "user")] })}
          >
            Add message
          </button>
        </div>

        <details open={toolsOpen} onToggle={(e) => setToolsOpen(e.currentTarget.open)}>
          <summary className="font-medium">Tools <span className="font-normal text-quiet">(optional, for developers)</span></summary>
          <p id={`${id}-toolsh`} className="mb-1.5 mt-1 text-quiet">Functions your app lets Gemini call, written as a JSON list. If you don&apos;t know what these are, skip them.</p>
          <textarea
            id={`${id}-tools`}
            aria-label="Tools"
            className="field editor max-h-64 min-h-16"
            spellCheck={false}
            placeholder='[{ "name": "...", "description": "...", "parameters": { ... } }]'
            value={draft.tools}
            aria-invalid={toolsError !== null}
            aria-describedby={`${id}-toolsh ${id}-terr`}
            onChange={(e) => onChange({ ...draft, tools: e.target.value })}
          />
        </details>
        {/* Outside the disclosure, so it shows even when that is closed. */}
        <p id={`${id}-terr`} role="status" className="text-bad empty:hidden">{toolsError}</p>
      </div>
    </section>
  );
}

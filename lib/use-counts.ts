"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CountRequest, CountResponse, ErrorCode } from "./contract";

export type Payload = Omit<CountRequest, "model">;
export type Result =
  | { status: "ok"; tokens: number }
  | { status: "error"; code: ErrorCode | "network"; message: string };
type Entry = { key: string; result: Result };

export interface Parts {
  system: number;
  tools: number;
  messages: number;
}

const SELECTED_DELAY = 350;
const COMPARE_DELAY = 1000;
const CONCURRENCY = 4;

async function requestCount(model: string, payload: Payload, signal: AbortSignal): Promise<Result> {
  try {
    const res = await fetch("/api/count-tokens", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model, ...payload }),
      signal,
    });
    const data = (await res.json()) as CountResponse;
    // The host's firewall can answer before our route does, in its own format.
    if (res.status === 429 && !("ok" in data))
      return { status: "error", code: "rate_limited", message: "Too many counts in a minute. Wait a moment, then try again." };
    return data.ok ? { status: "ok", tokens: data.inputTokens } : { status: "error", ...data.error };
  } catch (err) {
    if (signal.aborted) throw err;
    return { status: "error", code: "network", message: "Can't reach ContextGauge. Check your connection and try again." };
  }
}

/**
 * Counts the selected model soon after typing stops, then the other connected
 * models, then the per-part split. Any edit cancels whatever is in flight.
 */
export function useCounts(payload: Payload | null, selected: string, comparable: readonly string[]) {
  const key = payload ? JSON.stringify(payload) : "";
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [parts, setParts] = useState<{ key: string; model: string; parts: Parts } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(entries);
  latest.current = entries;

  const store = useCallback((model: string, entry: Entry) => {
    setEntries((prev) => ({ ...prev, [model]: entry }));
  }, []);

  const selectable = comparable.includes(selected);
  const compareKey = comparable.join();

  useEffect(() => {
    if (!key || !selectable || latest.current[selected]?.key === key) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      requestCount(selected, JSON.parse(key), ctrl.signal)
        .then((result) => store(selected, { key, result }))
        .catch(() => {});
    }, SELECTED_DELAY);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key, selected, selectable, attempt, store]);

  useEffect(() => {
    if (!key || !compareKey) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const queue = compareKey.split(",").filter((id) => id !== selected && latest.current[id]?.key !== key);
      const payload = JSON.parse(key) as Payload;
      const worker = async () => {
        for (let id = queue.shift(); id; id = queue.shift())
          store(id, { key, result: await requestCount(id, payload, ctrl.signal) });
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker)).catch(() => {});
    }, COMPARE_DELAY);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key, selected, compareKey, attempt, store]);

  // Split by subtraction: count again without the system prompt, then without tools.
  const entry = entries[selected];
  const total = entry?.key === key && entry.result.status === "ok" ? entry.result.tokens : null;
  useEffect(() => {
    if (!key || total === null) return;
    const full = JSON.parse(key) as Payload;
    if (!full.system && full.tools.length === 0) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const without = async (change: Partial<Payload>, needed: boolean) => {
        if (!needed) return 0;
        const r = await requestCount(selected, { ...full, ...change }, ctrl.signal);
        if (r.status !== "ok") throw new Error("split unavailable");
        return total - r.tokens;
      };
      try {
        const [system, tools] = await Promise.all([
          without({ system: "" }, full.system !== ""),
          without({ tools: [] }, full.tools.length > 0),
        ]);
        setParts({ key, model: selected, parts: { system, tools, messages: total - system - tools } });
      } catch {
        // The split is an extra: the total stays correct without it.
      }
    }, COMPARE_DELAY);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key, selected, total]);

  const retry = useCallback(() => {
    latest.current = {};
    setEntries({});
    setAttempt((n) => n + 1);
  }, []);

  return {
    /** The last known result; `stale` means it belongs to an earlier version of the prompt. */
    get: (id: string): { result: Result; stale: boolean } | null => {
      const e = entries[id];
      return key && e ? { result: e.result, stale: e.key !== key } : null;
    },
    parts: parts && parts.key === key && parts.model === selected ? parts.parts : null,
    retry,
  };
}

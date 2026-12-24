"use client";
import { useState } from "react";
import type { Cost } from "@/lib/cost";
import { compact, percent, tokens, usd } from "@/lib/format";
import type { Model } from "@/lib/models";
import type { Result } from "@/lib/use-counts";

type SortKey = "model" | "tokens" | "window" | "cost";
const ERROR_LABEL: Partial<Record<string, string>> = {
  unsupported_model: "Counting not supported",
  rejected: "Request not accepted",
  auth_failed: "Unavailable right now",
  rate_limited: "Rate limited",
  timeout: "Timed out",
  network: "Server unreachable",
};

export function Compare(props: {
  models: Model[];
  connected: boolean;
  selected: string;
  onSelect: (id: string) => void;
  get: (id: string) => { result: Result; stale: boolean } | null;
  costOf: (m: Model, count: number) => Cost;
  hasPrompt: boolean;
}) {
  const [sort, setSort] = useState<SortKey>("model");

  const rows = props.models.map((model) => {
    const entry = props.get(model.id);
    const count = entry?.result.status === "ok" ? entry.result.tokens : null;
    return { model, entry, count, cost: count === null ? null : props.costOf(model, count) };
  });
  if (sort !== "model") {
    const value = (r: (typeof rows)[number]) =>
      r.count === null ? Infinity : sort === "tokens" ? r.count : sort === "window" ? r.count / r.model.contextWindow : r.cost!.total;
    rows.sort((a, b) => { const x = value(a), y = value(b); return x === y ? 0 : x - y; });
  }

  // The arrow sits outside the text edge, so labels line up with their column.
  const arrow = (on: boolean) => <span aria-hidden className={on ? "" : "invisible"}>↑</span>;
  const header = (key: SortKey, label: string, cls = "") => (
    <th scope="col" aria-sort={sort === key ? "ascending" : "none"} className={`px-3 py-2 font-normal ${cls}`}>
      <button type="button" onClick={() => setSort(key)} className={`min-h-6 whitespace-nowrap hover:text-ink ${sort === key ? "font-medium text-ink" : ""}`}>
        {cls.includes("text-right") ? <>{arrow(sort === key)} {label}</> : <>{label} {arrow(sort === key)}</>}
      </button>
    </th>
  );

  return (
    <section aria-labelledby="compare-h" className="panel">
      <div className="px-5 pb-3 pt-5 sm:px-7 sm:pt-7">
        <h2 id="compare-h" className="text-xl font-semibold tracking-tight">Compare models</h2>
        <p className="mt-1 max-w-[68ch] text-quiet">Your prompt on every model, using the numbers from the Cost tab. Select a model to use it in every tab, or a column heading to sort.</p>
      </div>
      <div className="overflow-x-auto pb-2">
        <table className="num w-full sm:min-w-[640px]">
          <thead>
            <tr className="border-b border-line text-left text-xs text-quiet">
              {header("model", "Model", "pl-5 sm:pl-7")}
              {header("tokens", "Tokens", "text-right")}
              {header("window", "Space used", "w-[34%] max-sm:hidden")}
              {header("cost", "Cost per month", "pr-5 text-right sm:pr-7")}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ model, entry, count, cost }) => {
              const active = model.id === props.selected;
              const on = props.connected;
              const share = count === null ? 0 : count / model.contextWindow;
              const failed = entry?.result.status === "error" ? entry.result : null;
              const note = !on ? "Unavailable right now" : failed ? (ERROR_LABEL[failed.code] ?? "Couldn't count") : props.hasPrompt ? "Counting…" : "";
              return (
                <tr key={model.id} className={`border-b border-line last:border-0 ${active ? "bg-track" : "hover:bg-canvas"}`}>
                  <th scope="row" className="py-0 pl-2 pr-3 text-left font-normal sm:pl-4">
                    <button type="button" aria-pressed={active} onClick={() => props.onSelect(model.id)} className="flex min-h-11 w-full flex-col justify-center rounded px-3 text-left">
                      <span className={active ? "font-semibold" : "font-medium"}>{model.name}</span>
                      <span className="text-xs text-quiet">{model.freePlan ? "Free plan available" : "Paid plan only"}, {compact(model.contextWindow)} token limit</span>
                    </button>
                  </th>
                  {count === null ? (
                    <td colSpan={3} className={`px-3 ${failed && on ? "text-bad" : "text-quiet"}`} title={failed?.message}>{note}</td>
                  ) : (
                    <>
                      <td className={`px-3 text-right font-medium ${entry?.stale ? "opacity-40" : ""}`}>{tokens(count)}</td>
                      <td className={`px-3 max-sm:hidden ${entry?.stale ? "opacity-40" : ""}`} title={`${tokens(count)} of ${tokens(model.contextWindow)} tokens`}>
                        <div className="flex items-center gap-3">
                          <div className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-track" aria-hidden>
                            <div className={`h-full min-w-0.5 rounded-r-full transition-[width] duration-300 ${share > 1 ? "bg-bad" : "bg-accent"}`} style={{ width: `${Math.min(share, 1) * 100}%` }} />
                          </div>
                          <span className={`w-16 text-right ${share > 1 ? "font-medium text-bad" : "text-body"}`}>{share > 1 ? "Too big" : percent(share)}</span>
                        </div>
                      </td>
                      <td className={`px-3 pr-5 text-right font-medium sm:pr-7 ${entry?.stale ? "opacity-40" : ""}`} title={`${usd(cost!.perRequest)} per request`}>{usd(cost!.total)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

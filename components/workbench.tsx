"use client";
import { CoinsIcon, GaugeIcon, RankingIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { LIMITS, Tool, type ToolDef } from "@/lib/contract";
import { projectCost } from "@/lib/cost";
import { tokens, usd } from "@/lib/format";
import { clearHandoff, peekHandoff } from "@/lib/handoff";
import { DEFAULT_MODEL, type Model } from "@/lib/models";
import type { Pricing } from "@/lib/pricing";
import { useCounts, type Payload } from "@/lib/use-counts";
import { Compare } from "./compare";
import { CostPanel, type Plan } from "./cost-panel";
import { Editor, emptyDraft, turn, type Draft } from "./editor";
import { Readout } from "./readout";
import { Bar, Footer } from "./site";
import { LiquidGlassTabBar } from "./ui/liquid-glass-tab-bar";

function parseTools(text: string): { tools: ToolDef[]; error: string | null } {
  if (!text.trim()) return { tools: [], error: null };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { tools: [], error: "This isn't valid JSON yet. Counting is paused until it is." };
  }
  const parsed = z.array(Tool).max(LIMITS.tools).safeParse(json);
  if (parsed.success) return { tools: parsed.data, error: null };
  const issue = parsed.error.issues[0];
  const [index, ...path] = issue?.path ?? [];
  const where = index === undefined ? "" : `Tool ${Number(index) + 1}${path.length ? `, ${path.join(".")}` : ""}: `;
  return { tools: [], error: where ? `${where}${issue?.message}` : "Tools must be a JSON array of tool definitions." };
}

export function Workbench({ connected, pricing, now: nowIso }: { connected: boolean; pricing: Pricing; now: string }) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [draft, setDraft] = useState<Draft>(() => {
    const text = peekHandoff()?.text;
    return text ? { ...emptyDraft(), turns: [turn("user", text)] } : emptyDraft();
  });
  const [view, setView] = useState(0);
  const [plan, setPlan] = useState<Plan>({ outputTokens: 1000, requests: 10_000, cachedPercent: 0 });
  const [selected, setSelected] = useState(() => peekHandoff()?.model ?? DEFAULT_MODEL);
  useEffect(clearHandoff, []);
  const { models } = pricing;
  const model = models.find((m) => m.id === selected)!;

  const { tools, error: toolsError } = useMemo(() => parseTools(draft.tools), [draft.tools]);
  const payload = useMemo<Payload | null>(() => {
    // Empty turns are skipped: Gemini rejects messages without content.
    const messages = draft.turns.filter((t) => t.content.trim()).map(({ role, content }) => ({ role, content }));
    if (messages.length === 0 || toolsError) return null;
    return { system: draft.system.trim() ? draft.system : "", messages, tools };
  }, [draft.system, draft.turns, tools, toolsError]);

  // The other models are only counted while Compare is open, which keeps a shared key within its limits.
  const comparable = useMemo(() => (!connected ? [] : view === 2 ? models.map((m) => m.id) : [selected]), [connected, models, view, selected]);
  const { get, parts, retry } = useCounts(payload, selected, comparable);
  const current = get(selected);
  const waiting = payload !== null && comparable.includes(selected) && (!current || current.stale);

  const costOf = useCallback(
    (m: Model, inputTokens: number) =>
      projectCost(m, { inputTokens, outputTokens: plan.outputTokens, cachedShare: plan.cachedPercent / 100, requests: plan.requests }, now),
    [plan, now],
  );

  const cost = current?.result.status === "ok" ? costOf(model, current.result.tokens) : null;

  return (
    <div className="min-h-dvh bg-canvas pt-3">
      <Bar />

      <main className="mx-auto max-w-[1320px] px-3 pb-12 sm:px-0 sm:w-[calc(100%-1.5rem)]">
        <div className="px-2 pb-8 pt-12">
          <h1 className="display text-[clamp(2.5rem,5vw,4rem)]">Check a prompt</h1>
          <p className="mt-4 max-w-[60ch] text-lg text-body">
            Paste the text you plan to send to Gemini. New here? Choose <strong className="font-semibold text-ink">Load an example</strong> to see how it works.
          </p>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <Editor draft={draft} onChange={setDraft} toolsError={toolsError} />
            <p className="px-2 pt-3 text-sm text-quiet">
              Your prompt goes to this server and on to Gemini to be counted. ContextGauge doesn&apos;t save or log it, but on the free plan Google may use it to improve its products, so leave out anything confidential.
            </p>
          </div>
          <div className="min-w-0 lg:sticky lg:top-24">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-2 pb-5">
              <LiquidGlassTabBar className="max-w-[360px] shrink-0 sm:w-[360px]" surface="#f3f4f3" showLabels label="Results" labels={["Size", "Cost", "Compare"]} onChange={setView}
                icons={[<GaugeIcon key="s" weight="fill" size={76} />, <CoinsIcon key="c" weight="fill" size={76} />, <RankingIcon key="r" weight="fill" size={76} />]} />
              {/* Stays put while the panels change, so the answer is always in view. */}
              <dl className={`num flex gap-8 transition-opacity ${waiting ? "opacity-40" : ""}`}>
                <div className="flex flex-col-reverse"><dt className="text-body">tokens</dt><dd className="text-3xl font-semibold tracking-[-0.04em]">{current?.result.status === "ok" ? tokens(current.result.tokens) : "0"}</dd></div>
                <div className="flex flex-col-reverse"><dt className="text-body">a month</dt><dd className="text-3xl font-semibold tracking-[-0.04em]">{usd(cost?.total ?? 0)}</dd></div>
              </dl>
            </div>
            {view === 0 && <Readout models={models} model={model} connected={connected} onSelect={setSelected} current={current} waiting={waiting} reserve={plan.outputTokens} parts={parts} onRetry={retry} />}
            {view === 1 && <CostPanel pricing={pricing} model={model} cost={cost} plan={plan} onPlan={setPlan} stale={waiting} now={now} />}
            {view === 2 && <Compare models={models} connected={connected} selected={selected} onSelect={setSelected} get={get} costOf={costOf} hasPrompt={payload !== null} />}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

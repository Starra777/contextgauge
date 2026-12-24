import { Gauge } from "./gauge";
import { percent, tokens } from "@/lib/format";
import type { Model } from "@/lib/models";
import type { Parts, Result } from "@/lib/use-counts";

const PARTS = [
  ["system", "System instructions", "bg-part-system"],
  ["tools", "Tools", "bg-part-tools"],
  ["messages", "Messages", "bg-part-messages"],
] as const;

export function Readout(props: {
  models: Model[];
  model: Model;
  connected: boolean;
  onSelect: (id: string) => void;
  current: { result: Result; stale: boolean } | null;
  waiting: boolean;
  reserve: number;
  parts: Parts | null;
  onRetry: () => void;
}) {
  const { model, connected, current, waiting, reserve, parts } = props;
  const count = current?.result.status === "ok" ? current.result.tokens : null;
  const error = !waiting && current?.result.status === "error" ? current.result : null;
  const room = count === null ? null : model.contextWindow - count - (model.separateOutput ? 0 : reserve);

  return (
    <section aria-labelledby="readout-h" className="panel p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="readout-h" className="text-xl font-semibold tracking-tight">See how big it is</h2>
        <label className="flex min-w-0 items-center gap-2">
          <span className="text-quiet">Model</span>
          <select className="field min-h-9 min-w-0 px-2 font-medium" value={model.id} onChange={(e) => props.onSelect(e.target.value)}>
            {[true, false].map((free) => (
              <optgroup key={String(free)} label={free ? "Available on the free plan" : "Paid plan only"}>
                {props.models.filter((m) => m.freePlan === free).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-1 max-w-[68ch] text-quiet">
        Gemini reads text in small pieces called tokens, about four characters of English each. The context window is the most a model can handle at once.
      </p>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className={`num text-6xl font-semibold tracking-tight transition-opacity ${waiting && count !== null ? "opacity-40" : ""} ${count === null ? "text-edge" : ""}`}>
          {count === null ? "0" : tokens(count)}
          <span className="ml-2 text-base font-normal tracking-normal text-body">{count === 1 ? "token" : "tokens"}</span>
        </p>
        <p className="num min-h-[2lh] text-body sm:text-right">
          {room === null ? (
            <>{model.name} can read up to<br />{tokens(model.contextWindow)} tokens</>
          ) : room >= 0 ? (
            <>
              <strong className="font-semibold text-ink">{percent(count! / model.contextWindow)}</strong> of the context window used
              <br />
              {tokens(room)} left{!model.separateOutput && " after output"}
            </>
          ) : (
            <strong className="font-semibold text-bad">
              Over by {tokens(-room)}
              {count! <= model.contextWindow && " with output reserved"}
            </strong>
          )}
        </p>
      </div>

      <p role="status" className="sr-only">
        {waiting ? "" : count !== null ? `${tokens(count)} input tokens for ${model.name}` : ""}
      </p>

      <div className="mt-5">
        <Gauge model={model} count={count} reserve={reserve} stale={waiting} />
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-quiet">
          <span>Each labeled mark is 10 times the one before it</span>
          {/* Below about 1% of the window the shaded band is too thin to see. */}
          {!model.separateOutput && reserve / model.contextWindow > 0.01 && (
            <span className="flex items-center gap-1.5"><i className="h-3 w-3 border border-edge bg-line" />Reserved for output</span>
          )}
          {model.longContext && (
            <span className="flex items-center gap-1.5">
              <i className="h-3 border-l-[1.5px] border-dashed border-warn" />Higher prices above {tokens(model.longContext.above)}
            </span>
          )}
        </div>
      </div>

      {parts && count !== null && (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="mb-2 font-medium">What&apos;s using the space</h3>
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {PARTS.map(([k, , color]) => parts[k] > 0 && <div key={k} className={color} style={{ flexGrow: parts[k], minWidth: 2 }} />)}
          </div>
          <dl className="num mt-2.5 flex flex-wrap gap-x-6 gap-y-1">
            {PARTS.map(([k, label, color]) => parts[k] > 0 && (
              <div key={k} className="flex items-center gap-1.5">
                <i className={`size-2.5 rounded-sm ${color}`} aria-hidden />
                <dt className="text-body">{label}</dt>
                <dd className="font-medium">{tokens(parts[k])} <span className="font-normal text-quiet">{percent(parts[k] / count)}</span></dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {!connected && (
        <div className="mt-5 rounded-[12px] bg-warn-wash p-3 text-warn">
          <p className="font-semibold">Counting is unavailable right now</p>
          <p className="mt-0.5">Please try again later.</p>
        </div>
      )}
      {connected && error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-bad-wash p-3 text-bad">
          <p className="min-w-0 flex-1">{error.message}</p>
          <button type="button" className="btn text-ink" onClick={props.onRetry}>Try again</button>
        </div>
      )}
    </section>
  );
}

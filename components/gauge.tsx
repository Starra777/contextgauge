import { compact, percent, tokens } from "@/lib/format";
import type { Model } from "@/lib/models";

const MIN = 10;
const VIEW = 1000;

/**
 * Log-scale ruler from 10 tokens to the model's window. Most prompts use well
 * under 1% of a 1M window, which a linear bar can't show. The needle marks a
 * position, not a filled share, so the log scale doesn't exaggerate usage.
 */
export function Gauge({ model, count, reserve, stale }: { model: Model; count: number | null; reserve: number; stale: boolean }) {
  const max = model.contextWindow;
  // Rounded because Math.log can differ in the last digit between Node and the
  // browser, which would make the server and client markup disagree.
  const x = (n: number) =>
    Math.round((Math.log(Math.min(Math.max(n, MIN), max) / MIN) / Math.log(max / MIN)) * VIEW * 100) / 100;

  const minor: number[] = [];
  const major: number[] = [];
  for (let d = MIN; d < max; d *= 10)
    for (let i = 1; i < 10 && d * i < max; i++) (i === 1 ? major : minor).push(d * i);

  const inputLimit = model.separateOutput ? max : Math.max(max - reserve, 0);
  const price = model.longContext;
  const over = count !== null && count > inputLimit;

  const label =
    count === null
      ? `Context window of ${model.name}: ${tokens(max)} tokens. No count yet.`
      : `${tokens(count)} of ${tokens(max)} tokens, ${percent(count / max)} of the ${model.name} context window.`;

  return (
    <div role="img" aria-label={label} className="select-none">
      <div className="relative h-16">
        <svg viewBox={`0 0 ${VIEW} 64`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {!model.separateOutput && reserve > 0 && (
            <rect x={x(inputLimit)} y={20} width={VIEW - x(inputLimit)} height={44} className="fill-line" />
          )}
          <g className="stroke-edge" strokeWidth={1}>
            {minor.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={50} y2={64} vectorEffect="non-scaling-stroke" />)}
          </g>
          <g className="stroke-ink" strokeWidth={1.5}>
            {[...major.filter((t) => x(t) < VIEW * 0.99), max].map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={36} y2={64} vectorEffect="non-scaling-stroke" />)}
            <line x1={0} x2={VIEW} y1={64} y2={64} vectorEffect="non-scaling-stroke" />
          </g>
          {price && (
            <line x1={x(price.above)} x2={x(price.above)} y1={20} y2={64} className="stroke-warn" strokeWidth={1.5} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        {count !== null && (
          <div
            className={`absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full transition-[left,opacity] duration-300 ease-out ${over ? "bg-bad" : "bg-accent"} ${stale ? "opacity-40" : ""}`}
            style={{ left: `${x(count) / 10}%` }}
          >
            <span className={`absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full ${over ? "bg-bad" : "bg-accent"}`} />
          </div>
        )}
      </div>
      <div className="num relative mt-1 h-4 text-xs text-quiet">
        {major.map((t, i) =>
          // Drop the last decade label when it would touch the window's own label.
          x(t) < VIEW * 0.88 ? (
            <span key={t} className={`absolute ${i === 0 ? "" : "-translate-x-1/2"}`} style={{ left: `${x(t) / 10}%` }}>{compact(t)}</span>
          ) : null,
        )}
        <span className="absolute right-0 font-medium text-ink">{compact(max)}</span>
      </div>
    </div>
  );
}

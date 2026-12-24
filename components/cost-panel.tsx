import type { Cost } from "@/lib/cost";
import { longDate, rate, tokens, usd } from "@/lib/format";
import { PRICING_AS_OF, PRICING_URL, type Model } from "@/lib/models";
import type { Pricing } from "@/lib/pricing";

export interface Plan {
  outputTokens: number;
  requests: number;
  cachedPercent: number;
}

function NumberField({ label, hint, value, max, onChange }: { label: string; hint: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="block min-w-0">
      <span className="block font-medium">{label}</span>
      <input
        className="field num min-h-9 px-2.5"
        inputMode="numeric"
        value={tokens(value)}
        onChange={(e) => onChange(Math.min(Number(e.target.value.replace(/\D/g, "")), max))}
      />
      <span className="mt-1.5 block text-xs text-quiet">{hint}</span>
    </label>
  );
}

export function CostPanel({ pricing, model, cost, plan, onPlan, stale, now }: { pricing: Pricing; model: Model; cost: Cost | null; plan: Plan; onPlan: (p: Plan) => void; stale: boolean; now: Date }) {
  const rows = cost && [
    ["Your prompt", cost.freshInput, cost.rates.input],
    ...(plan.cachedPercent > 0 ? [["Repeated text", cost.cachedInput, cost.rates.cachedInput] as const] : []),
    ["Gemini's reply", cost.output, cost.rates.output],
  ] as const;
  const upcoming = model.scheduled && now < new Date(`${model.scheduled.from}T00:00:00Z`) ? model.scheduled : null;

  return (
    <section aria-labelledby="cost-h" className="panel p-5 sm:p-7">
      <h2 id="cost-h" className="text-xl font-semibold tracking-tight">Estimate the cost</h2>
      <p className="mt-1 max-w-[68ch] text-quiet">
        What you&apos;d pay to send this prompt on Gemini&apos;s paid plan. Change the numbers to match how you&apos;ll use it.{" "}
        {model.freePlan
          ? `On the free plan, ${model.name} costs nothing within Google's usage limits.`
          : `${model.name} isn't available on the free plan.`}
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <NumberField label="Reply length, in tokens" hint="1,000 tokens is roughly 700 words" value={plan.outputTokens} max={model.maxOutput} onChange={(outputTokens) => onPlan({ ...plan, outputTokens })} />
        <NumberField label="Requests per month" hint="How many times you&apos;ll send it" value={plan.requests} max={1e10} onChange={(requests) => onPlan({ ...plan, requests })} />
        <label className="block min-w-0">
          <span className="flex justify-between font-medium">Repeated text <span className="num">{plan.cachedPercent}%</span></span>
          <input type="range" min={0} max={100} step={5} className="block h-9 w-full accent-ink" value={plan.cachedPercent} onChange={(e) => onPlan({ ...plan, cachedPercent: Number(e.target.value) })} />
          <span className="mt-1.5 block text-xs text-quiet">Share of the prompt Gemini has read recently and bills at a lower rate</span>
        </label>
      </div>

      <div className={`num mt-5 grid gap-5 border-t border-line pt-4 transition-opacity sm:grid-cols-[auto_1fr] sm:gap-10 ${stale ? "opacity-40" : ""}`}>
        <dl className="flex gap-8 sm:block sm:space-y-3">
          <div>
            <dt className="text-body">Per month</dt>
            <dd className="text-3xl font-semibold tracking-tight">{cost ? usd(cost.total) : <span className="text-edge">–</span>}</dd>
          </div>
          <div>
            <dt className="text-body">Per request</dt>
            <dd className="text-lg font-semibold">{cost ? usd(cost.perRequest) : <span className="text-edge">–</span>}</dd>
          </div>
        </dl>
        {rows ? (
          <table className="w-full self-start">
            <thead>
              <tr className="text-left text-xs text-quiet">
                <th className="pb-1.5 font-normal">For each request</th>
                <th className="pb-1.5 text-right font-normal">Price per 1M tokens</th>
                <th className="pb-1.5 text-right font-normal">Cost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value, perMillion]) => (
                <tr key={label} className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-normal text-body">{label}</th>
                  <td className="py-1.5 text-right text-body">{rate(perMillion)}</td>
                  <td className="py-1.5 text-right font-medium">{usd(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="self-center text-quiet">Add a prompt to see its cost.</p>
        )}
      </div>

      {cost?.tier === "long" && (
        <p className="mt-4 rounded-[12px] bg-warn-wash p-3 text-warn">
          This prompt is over {tokens(model.longContext!.above)} tokens, so {model.name} charges its higher rate for the whole request.
        </p>
      )}
      {upcoming && (
        <p className="mt-4 rounded-[12px] bg-warn-wash p-3 text-warn">
          {model.name} prices change on {longDate(upcoming.from)}: your prompt goes from {rate(model.rates.input)} to {rate(upcoming.rates.input)} and the reply from {rate(model.rates.output)} to {rate(upcoming.rates.output)} per 1M tokens.
        </p>
      )}
      <p className="mt-4 text-xs text-quiet">
        Using ContextGauge is free. Prices are from <a className="underline underline-offset-2 hover:text-ink" href={PRICING_URL} target="_blank" rel="noreferrer">Google&apos;s pricing page</a>,{" "}
        {pricing.checkedAt && pricing.live.includes(model.id)
          ? `checked automatically on ${longDate(pricing.checkedAt)}.`
          : `saved on ${longDate(PRICING_AS_OF)} because today\u2019s price couldn\u2019t be read.`}{" "}
        If the model thinks before it answers, that thinking counts as part of the reply. Fees for storing repeated text aren&apos;t included.
      </p>
    </section>
  );
}

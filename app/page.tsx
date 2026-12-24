import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr";
import { Device } from "@/components/landing/device";
import { ModelWheel } from "@/components/landing/model-wheel";
import { PromptPlay } from "@/components/landing/prompt-play";
import { Bar, Footer } from "@/components/site";
import measure from "@/public/measure.webp";
import { projectCost } from "@/lib/cost";
import { longDate } from "@/lib/format";
import { PRICING_AS_OF, PRICING_URL } from "@/lib/models";
import { EXAMPLE_COUNTS, SAMPLE_MODEL, SAMPLES } from "@/lib/samples";
import { getPricing } from "@/lib/server/prices";

export const metadata: Metadata = { title: "ContextGauge: see what your prompt will cost" };
// Prices come from the server's daily check, so render on request.
export const dynamic = "force-dynamic";

const STEPS = [
  ["Paste your prompt", "Add the text you plan to send, or load the built-in example."],
  ["Read the count", "See the number of tokens and which part of your prompt uses the most."],
  ["Estimate the bill", "Enter the reply length and how often you\u2019ll send it each month."],
  ["Compare the models", "See the same prompt priced on every Gemini model in the app."],
] as const;

/** Cheapest first, so turning the wheel clockwise raises the bill. */
const WHEEL = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-helium", "gemini-4-carbon"];

const Cta = ({ className = "min-h-14 px-7 text-lg" }: { className?: string }) => (
  <Link href="/app" className={`cta ${className}`}>Check a prompt</Link>
);

export default async function Landing() {
  const pricing = await getPricing();
  const now = new Date();
  const sampleModel = pricing.models.find((m) => m.id === SAMPLE_MODEL)!;
  const costs = SAMPLES.map((s) => projectCost(sampleModel, { inputTokens: s.tokens, outputTokens: 0, cachedShare: 0, requests: 1 }, now).total);
  const wheel = WHEEL.map((id) => {
    const model = pricing.models.find((m) => m.id === id)!;
    const count = EXAMPLE_COUNTS[id]!;
    return { id, name: model.name, count, monthly: projectCost(model, { inputTokens: count, outputTokens: 1000, cachedShare: 0, requests: 10_000 }, now).total };
  });

  const faq = [
    ["Does it cost anything to use?", "No. Google doesn\u2019t charge for counting tokens, and counting is all ContextGauge does. The dollar amounts show what you\u2019d pay if you sent the prompt to Gemini on its paid plan."],
    ["Is the count an estimate?", "No. Each total comes from Gemini\u2019s own token counter for the model you pick."],
    ["What happens to my prompt?", "It goes to Gemini to be counted, and ContextGauge doesn\u2019t save it. On Gemini\u2019s free plan, Google may use what you send to improve its products, so leave out anything confidential."],
    ["How current are the prices?", pricing.checkedAt
      ? `ContextGauge reads Google\u2019s pricing page about once a day. The last check was on ${longDate(pricing.checkedAt)}.`
      : `ContextGauge reads Google\u2019s pricing page about once a day. It can\u2019t be read right now, so you\u2019re seeing prices saved on ${longDate(PRICING_AS_OF)}.`],
  ] as const;

  return (
    <div className="bg-white text-base">
      <Bar>
        <nav aria-label="Main" className="flex items-center gap-7 font-medium">
          <a href="#models" className="hover:text-body max-md:hidden">Models</a>
          <a href="#how" className="hover:text-body max-md:hidden">How it works</a>
          <a href="#questions" className="hover:text-body max-md:hidden">Questions</a>
          <Cta className="min-h-11 px-4" />
        </nav>
      </Bar>

      <main>
        <section className="sky relative -mt-[72px] overflow-hidden pt-24 lg:pt-28">
          <div aria-hidden>
            <i className="cloud left-[4%] top-[13%] h-16 w-[24vw]" />
            <i className="cloud left-[44%] top-[9%] h-20 w-[32vw] [animation-duration:34s]" />
            <i className="cloud right-[-6%] top-[27%] h-24 w-[26vw] [animation-duration:22s]" />
            <i className="hill top-[62%] lg:top-[47%]" />
          </div>
          <div className="relative mx-auto grid max-w-[1560px] justify-items-center px-5 lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-x-[2.2vw] lg:px-8">
            <h1 className="display contents text-[clamp(2.7rem,13vw,4.5rem)] lg:text-[clamp(3rem,5.15vw,5.6rem)]">
              <span className="lg:mt-20 lg:-rotate-[2.5deg] lg:justify-self-end">Know the cost </span>
              <span className="mb-8 lg:order-3 lg:mb-0 lg:mt-20 lg:rotate-[2.5deg] lg:justify-self-start">before you send</span>
            </h1>
            <div className="float order-2 w-[min(56vw,250px)] lg:w-[clamp(200px,min(18.5vw,36dvh),290px)]">
              <Device costs={costs} limit={sampleModel.contextWindow} />
            </div>
          </div>
          <div className="relative mx-auto max-w-[30rem] px-5 pb-20 pt-9 text-center lg:pb-14">
            <p className="text-balance text-lg text-body">Paste a Gemini prompt to see its tokens, whether it fits, and what you&apos;d pay.</p>
            <Cta className="mt-6 min-h-14 px-7 text-lg" />
          </div>
        </section>

        <section className="px-5 py-20 lg:py-28">
          <div className="rise mx-auto max-w-3xl text-center">
            <h2 className="display text-[clamp(2.4rem,5.2vw,4.4rem)]">Gemini reads your words in pieces</h2>
            <p className="mx-auto mb-12 mt-5 max-w-[46ch] text-balance text-lg text-body">Each piece is a token, about four characters of English. Pick a prompt and watch it get counted.</p>
          </div>
          <PromptPlay price={sampleModel.rates.input} modelName={sampleModel.name} />
        </section>

        <section id="models" className="px-3">
          <div className="mx-auto grid max-w-[1400px] items-center gap-12 rounded-[36px] bg-canvas px-4 py-16 sm:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10 lg:px-16 lg:py-20">
            <div className="rise">
              <h2 className="display text-[clamp(2.4rem,4.7vw,4.2rem)]">Same chat, very different bill</h2>
              <p className="mt-6 max-w-[42ch] text-lg text-body">Turn the wheel to change the model. The price is for one short support chat, sent 10,000 times a month with 1,000‑token replies.</p>
              <p className="mt-4 max-w-[42ch] text-lg text-body">Then paste your own prompt and count it.</p>
              <p className="mt-8 text-sm text-quiet">Paid plan prices from <a className="underline underline-offset-2 hover:text-ink" href={PRICING_URL} target="_blank" rel="noreferrer">Google&apos;s pricing page</a>.</p>
            </div>
            <ModelWheel models={wheel} />
          </div>
        </section>

        <section className="px-3 pt-24 lg:pt-32">
          <h2 className="display rise mx-auto max-w-[15ch] text-center text-[clamp(2.4rem,5.2vw,4.4rem)]">Measure it first, then send it</h2>
          <Image src={measure} alt="Illustration of two people carrying a giant tape measure that counts tokens across green hills" sizes="(min-width: 1400px) 1400px, 100vw" className="rise mx-auto mt-12 aspect-[4/3] w-full max-w-[1400px] rounded-[36px] object-cover object-[50%_70%] sm:aspect-[2/1]" />
          <div className="mx-auto mt-10 grid max-w-[1080px] gap-8 px-3 md:grid-cols-2 md:gap-16">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">Tokens set the price</h3>
              <p className="mt-2 text-lg text-body">On the paid plan, you&apos;re charged for each token you send and each one Gemini writes back.</p>
            </div>
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">Tokens set the limit</h3>
              <p className="mt-2 text-lg text-body">Each model can only read so much at once, called its context window. A prompt over the limit won&apos;t go through.</p>
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-[1400px] px-5 pt-24 lg:px-8 lg:pt-32">
          <h2 className="display rise text-[clamp(2.4rem,5.2vw,4.4rem)]">How it works</h2>
          <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], n) => (
              <li key={title} className="rise">
                <span aria-hidden className="num grid size-12 place-items-center rounded-[14px] bg-canvas text-xl font-semibold">{n + 1}</span>
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 max-w-[34ch] text-body">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="questions" className="mx-auto grid max-w-[1400px] gap-10 px-5 py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-8 lg:py-32">
          <h2 className="display text-[clamp(2.4rem,5.2vw,4.4rem)]">Questions</h2>
          <div className="space-y-3">
            {faq.map(([q, a], n) => (
              <details key={q} open={n === 0} className="faq rounded-[20px] bg-canvas px-5 sm:px-6">
                <summary className="flex min-h-16 items-center justify-between gap-4 text-lg font-semibold tracking-tight">
                  {q}<PlusIcon size={20} weight="bold" aria-hidden className="faq-mark shrink-0 transition-[rotate] duration-200" />
                </summary>
                <p className="max-w-[60ch] pb-6 text-body">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="px-3">
          <div className="sky relative mx-auto max-w-[1400px] overflow-hidden rounded-[36px] px-5 pb-20 pt-24 text-center lg:pb-24 lg:pt-28">
            <i aria-hidden className="cloud left-[6%] top-[14%] h-14 w-[26%]" />
            <i aria-hidden className="cloud right-[4%] top-[30%] h-16 w-[30%] [animation-duration:34s]" />
            <i aria-hidden className="hill top-[58%]" />
            <h2 className="display relative text-[clamp(2.6rem,6.4vw,5.6rem)]">What will yours cost?</h2>
            <Cta className="relative mt-10 min-h-14 px-7 text-lg" />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

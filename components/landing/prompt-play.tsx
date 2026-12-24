"use client";
import { BracketsCurlyIcon, EnvelopeSimpleIcon, MoonStarsIcon, PlayIcon } from "@phosphor-icons/react";
import { useState } from "react";
import GlyphMoundVoiceInput, { T, type Phase } from "@/components/ui/glyph-mound-voice-input";
import { LiquidGlassTabBar } from "@/components/ui/liquid-glass-tab-bar";
import { tokens, usd } from "@/lib/format";
import { DEMO_PROMPTS } from "@/lib/samples";
import { useTween } from "@/lib/use-tween";

/** Three real prompts, broken into pieces and counted. `price` is USD per million input tokens. */
export function PromptPlay({ price, modelName }: { price: number; modelName: string }) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const demo = DEMO_PROMPTS[i]!;
  // The reading climbs at the pace the words land, and holds until the card clears.
  const reading = phase !== "idle";
  const readTime = (T.firstWord + demo.text.split(" ").length * T.perWord) * 1000;
  const count = Math.round(useTween(reading ? demo.tokens : 0, reading ? readTime : 300, reading));

  return (
    <div className="mx-auto max-w-[560px]">
      <GlyphMoundVoiceInput
        phrase={demo.text} height="auto" maxWidth={560} onPhase={setPhase}
        placeholder="Your prompt goes here" listeningLabel="Reading your prompt" busyLabel="counting"
        actionLabels={{ start: "Play the demo", stop: "Finish reading", busy: "Counting tokens" }}
        startIcon={<PlayIcon weight="fill" size={15} />}
      />
      <dl className="num mt-7 flex justify-center gap-8 text-center sm:gap-14">
        <div className="flex flex-col-reverse"><dt className="mt-1 text-body">tokens</dt><dd className="text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">{tokens(count)}</dd></div>
        <div className="flex flex-col-reverse"><dt className="mt-1 text-body">to send once</dt><dd className="min-w-[5.4em] text-center text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">{usd((count * price) / 1e6)}</dd></div>
      </dl>
      <LiquidGlassTabBar
        className="mx-auto mt-8 max-w-[440px]" surface="#ffffff" label="Example prompt"
        labels={["Email", "Code", "Story"]} onChange={setI}
        icons={[<EnvelopeSimpleIcon key="e" weight="fill" size={74} />, <BracketsCurlyIcon key="c" weight="bold" size={74} />, <MoonStarsIcon key="s" weight="fill" size={74} />]}
      />
      <p className="mt-5 text-center text-sm text-quiet">Counted by Gemini for {modelName}, before any reply.</p>
    </div>
  );
}

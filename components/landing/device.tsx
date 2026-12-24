"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { compact, percent, tokens, usd } from "@/lib/format";
import { SAMPLES } from "@/lib/samples";
import { useTween } from "@/lib/use-tween";
import art from "@/public/device.webp";

const TICKS = 41, LOW = Math.log(10);
/** Buttons on the picture, as percentages of it: centre x, centre y, width, height. */
const KEYS = [
  ["Previous example", -1, 14.5, 69, 11, 9, "12px"],
  ["Next example", 1, 34.5, 69, 11, 9, "12px"],
  ["Next example", 1, 69, 70.4, 13.4, 9, "999px"],
  ["Next example", 1, 84.2, 64.3, 13.4, 9, "999px"],
] as const;
const box = (x: number, y: number, w: number, h: number, borderRadius: string) =>
  ({ left: `${x - w / 2}%`, top: `${y - h / 2}%`, width: `${w}%`, height: `${h}%`, borderRadius });

/** The handheld from the artwork, with a working screen and working buttons. */
export function Device({ costs, limit, className = "" }: { costs: number[]; limit: number; className?: string }) {
  const [i, setI] = useState(1);
  const [playing, setPlaying] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const sample = SAMPLES[i]!;
  const count = useTween(sample.tokens, 900);
  // Log scale, because a chat and a novel are a thousand times apart.
  const lit = (Math.log(Math.max(10, count)) - LOW) / (Math.log(limit) - LOW);

  useEffect(() => {
    if (!playing) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setPlaying(false);
    let seen = true;
    const io = new IntersectionObserver(([e]) => { seen = e?.isIntersecting ?? true; });
    io.observe(root.current!);
    const timer = setInterval(() => { if (seen && !document.hidden) setI((n) => (n + 1) % SAMPLES.length); }, 3600);
    return () => { clearInterval(timer); io.disconnect(); };
  }, [playing]);

  const press = "absolute transition-[background-color,box-shadow] duration-100 hover:bg-white/15 active:bg-black/20 active:shadow-[inset_0_3px_8px_rgb(0_0_0/.45)]";
  return (
    <div ref={root} className={`relative [container-type:inline-size] ${className}`}>
      <Image src={art} alt="" preload sizes="(min-width: 1024px) 300px, 70vw" className="block h-auto w-full drop-shadow-[0_30px_36px_rgb(20_40_60/.35)]" />
      <div className="absolute overflow-hidden bg-[#070707] text-white" style={{ left: "12.4%", top: "8.1%", width: "75.4%", height: "40.7%", borderRadius: "4cqi" }}>
        <div role="img" aria-label={`${sample.label}: ${tokens(sample.tokens)} tokens, ${percent(sample.tokens / limit)} of the limit, ${usd(costs[i]!)} to send once`} className="absolute inset-0">
          <svg viewBox="0 0 300 236" className="absolute inset-0 size-full" aria-hidden>
            {Array.from({ length: TICKS }, (_, n) => (
              <line key={n} x1="150" x2="150" y1="34" y2={n % 8 === 0 ? 52 : 47} strokeWidth="3" strokeLinecap="round" stroke={n / (TICKS - 1) <= lit ? "#fff" : "#3b3b3b"} transform={`rotate(${-90 + (n * 180) / (TICKS - 1)} 150 146)`} />
            ))}
            <line x1="150" x2="150" y1="30" y2="60" stroke="#ff6a13" strokeWidth="4.5" strokeLinecap="round" transform={`rotate(${Math.round((-90 + lit * 180) * 100) / 100} 150 146)`} />
            <g className="fill-white text-center" textAnchor="middle">
              <text x="150" y="128" className="num text-[44px] font-semibold tracking-tight">{tokens(count)}</text>
              <text x="150" y="151" className="text-[17px]">tokens</text>
              <text x="44" y="170" className="fill-[#a8a8a8] text-[13px]">10</text>
              <text x="256" y="170" className="fill-[#a8a8a8] text-[13px]">{compact(limit).replace(/\.\d+/, "")}</text>
              <text x="24" y="214" textAnchor="start" className="text-[16px] font-medium">{sample.label}</text>
              <text x="276" y="214" textAnchor="end" className="num text-[16px] font-medium">{usd(costs[i]!)}</text>
            </g>
          </svg>
          <div className="absolute inset-0 bg-[linear-gradient(125deg,rgb(255_255_255/.22),rgb(255_255_255/.05)_24%,transparent_24.5%)]" />
        </div>
      </div>
      {KEYS.map(([name, d, x, y, w, h, r], n) => (
        <button key={n} type="button" aria-label={name} tabIndex={n > 1 ? -1 : 0} aria-hidden={n > 1} className={press} style={box(x, y, w, h, r)}
          onClick={() => { setPlaying(false); setI((i + d + SAMPLES.length) % SAMPLES.length); }} />
      ))}
      <button type="button" aria-label={playing ? "Pause examples" : "Play examples"} className={press} style={box(38.3, 84.4, 14.5, 6.2, "999px")} onClick={() => setPlaying(!playing)} />
    </div>
  );
}

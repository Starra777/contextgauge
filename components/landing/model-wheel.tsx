"use client";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { setHandoff } from "@/lib/handoff";
import { tokens, usd } from "@/lib/format";
import { useTween } from "@/lib/use-tween";

export interface WheelModel { id: string; name: string; count: number; monthly: number }

const N = 5, STEP = 360 / N, C = 300, OUT = 238, IN = 126;
// Grays deepen with price. The chosen slice turns black.
const INK = "#161616";
const LOOK = [
  { fill: "#ffffff", edge: "#d6d6d6", tick: "#c4c4c4", stars: 1, size: 0.72 },
  { fill: "#f7f7f7", edge: "#cfcfcf", tick: "#b4b4b4", stars: 1, size: 0.86 },
  { fill: "#ebebeb", edge: "#c6c6c6", tick: "#a4a4a4", stars: 1, size: 1 },
  { fill: "#dedede", edge: "#bababa", tick: "#929292", stars: 2, size: 0.96 },
  { fill: "#d0d0d0", edge: "#adadad", tick: "#808080", stars: 3, size: 0.96 },
];
const r2 = (n: number) => Math.round(n * 100) / 100;
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${r2(Math.sin(a) * r)} ${r2(-Math.cos(a) * r)}`;
};

/** A ring slice centred on 12 o'clock, with rounded corners and an even gap between slices. */
const SLICE = (() => {
  const gap = 5, c = 17, half = STEP / 2;
  const angle = (r: number) => half - (Math.asin((gap + c) / r) * 180) / Math.PI;
  // Where a corner meets the straight side, as a polar point.
  const side = (r: number) => {
    const along = Math.sqrt(r * r - (gap + c) ** 2);
    return [Math.hypot(along, gap), half - (Math.atan2(gap, along) * 180) / Math.PI] as const;
  };
  const oa = angle(OUT - c), ia = angle(IN + c);
  const [or, os] = side(OUT - c), [ir, is] = side(IN + c);
  return `M${pt(OUT, -oa)}A${OUT} ${OUT} 0 0 1 ${pt(OUT, oa)}A${c} ${c} 0 0 1 ${pt(or, os)}L${pt(ir, is)}A${c} ${c} 0 0 1 ${pt(IN, ia)}A${IN} ${IN} 0 0 0 ${pt(IN, -ia)}A${c} ${c} 0 0 1 ${pt(ir, -is)}L${pt(or, -os)}A${c} ${c} 0 0 1 ${pt(OUT, -oa)}Z`;
})();
const TICKS = Array.from({ length: 90 }, (_, i) => i * 4);
const STAR = "M0-27C3-9 9-3 27 0 9 3 3 9 0 27-3 9-9 3-27 0-9-3-3-9 0-27Z";

export function ModelWheel({ models }: { models: WheelModel[] }) {
  const id = useId();
  const router = useRouter();
  const svg = useRef<SVGSVGElement>(null);
  // Which slice is on top. Unbounded, so the wheel always turns the short way.
  const [pos, setPos] = useState(2);
  const [drag, setDrag] = useState<number | null>(null);
  const [text, setText] = useState("");
  const grab = useRef<{ start: number; last: number; total: number } | null>(null);
  const moved = useRef(false);

  const active = ((pos % N) + N) % N;
  const model = models[active]!;
  const price = useTween(model.monthly);
  const turn = -pos * STEP + (drag ?? 0);
  const motion = { transition: drag === null ? "transform 800ms cubic-bezier(.3,1.35,.5,1)" : "none" };

  const choose = (i: number) => {
    let d = (((i - active) % N) + N) % N;
    if (d > N / 2) d -= N;
    setPos(pos + d);
  };
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setPos(pos + d);
    svg.current?.querySelector<SVGGElement>(`[data-slice="${(active + d + N) % N}"]`)?.focus({ preventScroll: true });
  };
  const angleOf = (e: PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI;
  };
  const onDown = (e: PointerEvent) => {
    const a = angleOf(e);
    grab.current = { start: a, last: a, total: 0 };
    moved.current = false;
  };
  const onMove = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const a = angleOf(e);
    g.total += ((a - g.last + 540) % 360) - 180;
    g.last = a;
    if (!moved.current && Math.abs(g.total) > 4) {
      moved.current = true;
      svg.current!.setPointerCapture(e.pointerId);
    }
    if (moved.current) setDrag(g.total);
  };
  const onUp = () => {
    if (grab.current && moved.current) setPos(pos - Math.round(grab.current.total / STEP));
    grab.current = null;
    setDrag(null);
  };

  return (
    <div className="mx-auto w-full max-w-[600px]">
      <div className="relative [container-type:inline-size]">
        <svg
          ref={svg} viewBox="0 0 600 600" role="radiogroup" aria-label="Gemini model"
          className={`block w-full touch-pan-y select-none ${drag === null ? "cursor-grab" : "cursor-grabbing"}`}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          onPointerLeave={() => { if (!moved.current) grab.current = null; }}
        >
          <g transform={`translate(${C} ${C})`}>
            <g style={{ ...motion, transform: `rotate(${turn}deg)` }}>
              {TICKS.map((a) => (
                <line key={a} x1="0" x2="0" y1="-270" y2="-255" stroke={Math.round(a / STEP) % N === active ? INK : LOOK[Math.round(a / STEP) % N]!.tick} className="transition-[stroke] duration-300" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${a})`} />
              ))}
              {models.map((m, i) => {
                const look = LOOK[i]!, on = i === active;
                return (
                  <g
                    key={m.id} data-slice={i} role="radio" aria-checked={on} aria-label={m.name} tabIndex={on ? 0 : -1}
                    transform={`rotate(${i * STEP})`} className="group cursor-pointer outline-none" onKeyDown={onKey}
                    onClick={() => { if (!moved.current) choose(i); }}
                  >
                    <path d={SLICE} fill={on ? INK : look.fill} stroke={on ? INK : look.edge} strokeWidth="1.2" className="transition-[fill,stroke,filter] duration-300 group-hover:brightness-[.97] group-focus-visible:stroke-[#7a7a7a] group-focus-visible:[stroke-width:6]" />
                    <g transform="translate(0 -183)">
                      {/* Turns against the wheel, so labels stay upright. */}
                      <g style={{ ...motion, transform: `rotate(${-turn - i * STEP}deg)` }}>
                        <g transform={`translate(${-(look.stars - 1) * 8} -24) scale(${look.size})`}>
                          {Array.from({ length: look.stars }, (_, k) => look.stars - 1 - k).map((k) => (
                            <path key={k} d={STAR} transform={`translate(${k * 17} 0)`} fill={on ? "#fff" : INK} className="transition-[fill] duration-300" opacity={[1, 0.45, 0.25][k]} />
                          ))}
                        </g>
                        <text textAnchor="middle" fill={on ? "#fff" : INK} className="transition-[fill] duration-300 text-[17px] font-semibold tracking-tight max-sm:text-[20px]">
                          {m.name.replace("Gemini ", "").split(" Flash-").map((w, k) => (k ? `Flash-${w}` : w)).map((w, k) => <tspan key={k} x="0" y={20 + k * 20}>{w}</tspan>)}
                        </text>
                      </g>
                    </g>
                  </g>
                );
              })}
            </g>
            <path d="M-9-296H9L0-280Z" className="fill-ink" />
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="mb-2 text-sm font-medium sm:text-base">{model.name}</p>
            <p className="num text-[clamp(1.9rem,9cqi,3.25rem)] font-semibold leading-none tracking-[-0.045em]">{usd(Number(price.toFixed(2)))}</p>
            <p className="mt-1.5 text-sm text-body sm:text-base">a month</p>
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">{model.name}: {usd(model.monthly)} a month, {tokens(model.count)} tokens per prompt</p>

      <form
        className="mt-6 flex items-end gap-2 rounded-[20px] border border-line bg-white p-2 pl-5 shadow-[0_18px_40px_-24px_rgb(20_30_45/.35)] focus-within:border-ink"
        onSubmit={(e) => { e.preventDefault(); setHandoff({ text, model: model.id }); router.push("/app"); }}
      >
        <label htmlFor={`${id}t`} className="sr-only">Your prompt</label>
        <textarea
          id={`${id}t`} rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your prompt"
          className="max-h-32 min-w-0 flex-1 resize-none self-center bg-transparent py-2.5 text-base outline-none [field-sizing:content] placeholder:text-quiet"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
        />
        <button type="submit" className="cta min-h-12 px-5">Count it</button>
      </form>
    </div>
  );
}

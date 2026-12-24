"use client";
import { useEffect, useRef, useState } from "react";

/** Eases a number towards its target, so a changing reading is seen to move. */
export function useTween(target: number, ms = 650, steady = false) {
  const [value, setValue] = useState(target);
  const shown = useRef(target);
  useEffect(() => {
    const from = shown.current;
    const set = (v: number) => { shown.current = v; setValue(v); };
    if (from === target) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return set(target);
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      set(p === 1 ? target : from + (target - from) * (steady ? p : 1 - (1 - p) ** 4));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, steady]);
  return value;
}

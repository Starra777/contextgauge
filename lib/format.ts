const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export const tokens = (n: number) => int.format(n);

export function compact(n: number) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${+(n / 1e3).toFixed(1)}K`;
  return String(n);
}

/** Keeps small per-request costs readable: $0.000412, not $0.00. */
export function usd(n: number) {
  if (n === 0) return "$0";
  if (n >= 1000) return `$${int.format(n)}`;
  if (n >= 0.1) return `$${n.toFixed(2)}`;
  if (n < 1e-7) return "<$0.0000001";
  const places = Math.min(9, 2 - Math.floor(Math.log10(n)));
  return `$${n.toFixed(places)}`;
}

export function percent(share: number) {
  const p = share * 100;
  if (p === 0) return "0%";
  if (p < 0.01) return "<0.01%";
  return `${p < 10 ? p.toFixed(2) : p.toFixed(1)}%`;
}

/** "December 24, 2026", in UTC so the server and browser agree. */
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Price per million tokens, at least two decimals: $0.50, $0.0125. */
export const rate = (n: number) => `$${Number(n.toFixed(2)) === n ? n.toFixed(2) : n}`;

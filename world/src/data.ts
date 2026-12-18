// Types and helpers for economy.json (written by export_world.py and bundled into the app).
import raw from "./economy.json";

export type Status = "o" | "a" | "h" | "m";

export interface SeriesData {
  label: string;
  group: string;
  units: string;
  kind: "level" | "rate";
  frequency: string;
  fred_url: string;
  value: (number | null)[];
  pct: (number | null)[];
  yoy: (number | null)[];
  ypct: (number | null)[];
  status: string;
}

export interface World {
  meta: {
    generated_on: string;
    first_month: string;
    last_month: string;
    month_count: number;
    latest_complete_month: string;
    status_codes: Record<string, string>;
    notes: string[];
    source: string;
  };
  months: string[];
  recession: (0 | 1 | null)[];
  recessions: { start: string; end: string }[];
  series: Record<string, SeriesData>;
  /** stock, bond-yield, home-price and mortgage data from data/markets.csv; absent if the file was not built */
  markets?: {
    sp_price: (number | null)[];
    sp_dividend: (number | null)[];
    gs10: (number | null)[];
    home_index: (number | null)[];
    mortgage30: (number | null)[];
    sources: string[];
  };
}

export const world = raw as unknown as World;

export const lastIndex = Math.max(1, world.months.indexOf(world.meta.latest_complete_month));
export const monthIndex = (iso: string) => world.months.indexOf(iso.length === 7 ? `${iso}-01` : iso);

/** CPI and consumer spending are in current dollars and mostly rise, so the city is driven by their year-over-year rate instead. */
export const DRIVES_FROM_YOY = new Set(["CPIAUCSL", "PCE"]);

/** What the year-over-year rate is called on screen, and what the level beneath it is called. */
export const RATE_NAME: Record<string, string> = { CPIAUCSL: "inflation", PCE: "spending growth" };
export const LEVEL_NAME: Record<string, string> = { CPIAUCSL: "Price level", PCE: "Spending level" };

export interface Reading {
  value: number | null;
  /** 0..1 rank against the whole history of the value; used only to size visuals */
  pct: number;
  yoy: number | null;
  status: Status;
  /** true when this month has no published reading */
  ghost: boolean;
  /** month of the reading actually shown (differs from the requested month when ghost) */
  asOf: string | null;
}

export function readAt(id: string, i: number): Reading {
  const s = world.series[id];
  const idx = Math.max(0, Math.min(world.months.length - 1, i));
  const v = s.value[idx];
  if (v !== null) {
    return { value: v, pct: s.pct[idx] ?? 0.5, yoy: s.yoy[idx], status: s.status[idx] as Status, ghost: false, asOf: world.months[idx] };
  }
  for (let j = idx - 1; j >= 0; j--) {
    if (s.value[j] !== null) {
      return { value: null, pct: s.pct[j] ?? 0.5, yoy: null, status: "m", ghost: true, asOf: world.months[j] };
    }
  }
  return { value: null, pct: 0, yoy: null, status: "m", ghost: true, asOf: null };
}

export interface Driver {
  /** the quantity that sizes the visual: the value, or the year-over-year rate for CPI */
  raw: number;
  pct: number;
  ghost: boolean;
  asOf: string | null;
}

/** What the scene draws for one indicator in one month. Missing months fall back to the last published reading. */
export function readDriver(id: string, i: number): Driver {
  const s = world.series[id];
  const vals = DRIVES_FROM_YOY.has(id) ? s.yoy : s.value;
  const pcts = DRIVES_FROM_YOY.has(id) ? s.ypct : s.pct;
  const idx = Math.max(0, Math.min(world.months.length - 1, i));
  for (let j = idx; j >= 0; j--) {
    const v = vals[j];
    if (v !== null && v !== undefined) {
      return { raw: v, pct: pcts[j] ?? 0.5, ghost: j !== idx, asOf: world.months[j] };
    }
  }
  return { raw: 0, pct: 0, ghost: true, asOf: null };
}

// ---- quantiles, for the sandbox dials -------------------------------------------------

const sortedCache = new Map<string, number[]>();
function sortedDriver(id: string): number[] {
  let a = sortedCache.get(id);
  if (!a) {
    const s = world.series[id];
    const vals = DRIVES_FROM_YOY.has(id) ? s.yoy : s.value;
    a = vals.filter((v): v is number => v !== null).sort((x, y) => x - y);
    sortedCache.set(id, a);
  }
  return a;
}

/** The driver value at a given rank (0..1) of the 1990-to-today history. */
export function quantileRaw(id: string, p: number): number {
  const a = sortedDriver(id);
  const pos = Math.max(0, Math.min(1, p)) * (a.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(a.length - 1, lo + 1);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

export interface Analog {
  month: string;
  distance: number;
  recession: 0 | 1 | null;
}

/** Months whose percentile ranks are closest to the dials. Descriptive only: it says nothing about what happens next. */
export function findAnalogs(dials: Record<string, number>, count = 3, minGapMonths = 18): Analog[] {
  const ids = Object.keys(dials);
  const scored: { i: number; d: number }[] = [];
  for (let i = 0; i <= lastIndex; i++) {
    let sum = 0;
    let ok = true;
    for (const id of ids) {
      const s = world.series[id];
      const p = (DRIVES_FROM_YOY.has(id) ? s.ypct : s.pct)[i];
      if (p === null || p === undefined) {
        ok = false;
        break;
      }
      sum += (p - dials[id]) ** 2;
    }
    if (ok) scored.push({ i, d: Math.sqrt(sum / ids.length) });
  }
  scored.sort((a, b) => a.d - b.d);
  const picked: { i: number; d: number }[] = [];
  for (const c of scored) {
    if (picked.every((p) => Math.abs(p.i - c.i) >= minGapMonths)) picked.push(c);
    if (picked.length === count) break;
  }
  return picked.map((p) => ({ month: world.months[p.i], distance: p.d, recession: world.recession[p.i] }));
}

// ---- formatting ----------------------------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthLabel(iso: string, short = false): string {
  const [y, m] = iso.split("-").map(Number);
  const name = MONTHS[m - 1];
  return `${short ? name.slice(0, 3) : name} ${y}`;
}

export function formatValue(id: string, v: number | null): string {
  if (v === null) return "No reading";
  switch (id) {
    case "UNRATE":
    case "FEDFUNDS":
      return `${v.toFixed(1)}%`;
    case "T10Y3M":
      return `${v >= 0 ? "+" : ""}${v.toFixed(2)} pts`;
    case "PAYEMS":
      return `${(v / 1000).toFixed(1)} million jobs`;
    case "ICSA":
      return v >= 1_000_000 ? `${(v / 1_000_000).toFixed(2)} million claims / week` : `${Math.round(v / 1000)}K claims / week`;
    case "HOUST":
      return `${Math.round(v).toLocaleString("en-US")}K units / yr`;
    case "GDPC1":
      return `${(v / 1000).toFixed(1)} trillion chained $`;
    case "INDPRO":
      return `index ${v.toFixed(1)}`;
    case "PCE":
      return `${(v / 1000).toFixed(1)} trillion $ / yr`;
    case "CPIAUCSL":
      return `index ${v.toFixed(1)}`;
    default:
      return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
}

/** The number the city is drawing, as a label. For CPI that is the inflation rate. */
export function formatDriver(id: string, raw: number): string {
  return DRIVES_FROM_YOY.has(id) ? `${raw.toFixed(1)}% ${RATE_NAME[id] ?? "growth"}` : formatValue(id, raw);
}

export function formatYoy(kind: "level" | "rate", y: number | null): string {
  if (y === null) return "n/a";
  const sign = y > 0 ? "+" : "";
  return kind === "level" ? `${sign}${y.toFixed(1)}% vs a year earlier` : `${sign}${y.toFixed(2)} pts vs a year earlier`;
}

export const STATUS_TEXT: Record<Status, string> = {
  o: "Published monthly reading",
  a: "Average of weekly or daily readings in this month",
  h: "Quarterly reading carried forward through the quarter",
  m: "No reading published for this month",
};

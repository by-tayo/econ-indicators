// The slice of the economy the game reads. The default comes from economy.json; tests pass a synthetic one.
import { world, lastIndex } from "../data";

/** Real market series. Present only when the dataset has them; the game switches stocks and home buying off without. */
export interface Markets {
  /** S&P 500 price index, average of the month's closes */
  sp(i: number): number;
  /** S&P 500 dividends per share, annual rate */
  div(i: number): number;
  /** 10-year Treasury yield, percent */
  gs10(i: number): number;
  /** FHFA national House Price Index (purchase-only), seasonally adjusted */
  home(i: number): number;
  /** 30-year fixed mortgage rate, percent */
  mortgage(i: number): number;
}

export interface Econ {
  months: string[];
  /** last month with a complete set of published readings */
  lastIndex: number;
  /** month index of the reference month for dollar amounts in the rules (January 2024) */
  refIndex: number;
  monthIndex(iso: string): number;
  /** CPI level, carried forward over months with no reading */
  cpi(i: number): number;
  /** year-over-year CPI inflation in percent */
  inflation(i: number): number;
  unrate(i: number): number;
  /** rank of jobless claims against the history, 0..1 */
  claimsPct(i: number): number;
  fedfunds(i: number): number;
  spread(i: number): number;
  recession(i: number): 0 | 1 | null;
  markets?: Markets | null;
}

function filled(a: (number | null)[], fallback: number): number[] {
  const out: number[] = [];
  let last: number | null = null;
  for (const v of a) {
    if (v !== null && v !== undefined) last = v;
    out.push(last ?? fallback);
  }
  // months before the first reading take the first reading
  const first = a.find((v) => v !== null && v !== undefined);
  if (first !== undefined && first !== null) for (let i = 0; i < a.length && (a[i] === null || a[i] === undefined); i++) out[i] = first;
  return out;
}

export function makeWorldEcon(): Econ {
  const s = world.series;
  const cpi = filled(s.CPIAUCSL.value, 100);
  const ur = filled(s.UNRATE.value, 5);
  const icsa = filled(s.ICSA.pct, 0.5);
  const ff = filled(s.FEDFUNDS.value, 0);
  const sp = filled(s.T10Y3M.value, 0);
  const idx = (iso: string) => world.months.indexOf(iso.length === 7 ? `${iso}-01` : iso);
  const wm = world.markets;
  const clampI = (a: number[], i: number) => a[Math.max(0, Math.min(a.length - 1, i))];
  let markets: Markets | null = null;
  if (wm && wm.sp_price.some((v) => v !== null)) {
    const sp = filled(wm.sp_price, 1), dv = filled(wm.sp_dividend, 0), g10 = filled(wm.gs10, 0), hi = filled(wm.home_index, 100), mr = filled(wm.mortgage30, 0);
    markets = { sp: (i) => clampI(sp, i), div: (i) => clampI(dv, i), gs10: (i) => clampI(g10, i), home: (i) => clampI(hi, i), mortgage: (i) => clampI(mr, i) };
  }
  return {
    markets,
    months: world.months,
    lastIndex,
    refIndex: idx("2024-01"),
    monthIndex: idx,
    cpi: (i) => cpi[Math.max(0, Math.min(cpi.length - 1, i))],
    inflation: (i) => (i >= 12 ? (cpi[i] / cpi[i - 12] - 1) * 100 : 0),
    unrate: (i) => ur[Math.max(0, Math.min(ur.length - 1, i))],
    claimsPct: (i) => icsa[Math.max(0, Math.min(icsa.length - 1, i))],
    fedfunds: (i) => ff[Math.max(0, Math.min(ff.length - 1, i))],
    spread: (i) => sp[Math.max(0, Math.min(sp.length - 1, i))],
    recession: (i) => world.recession[i] ?? null,
  };
}

export const worldEcon: Econ = makeWorldEcon();

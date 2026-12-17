import { money, r2 } from "./calc";
import type { Econ } from "./econ";
import { WEALTH_TARGET } from "./rules";
import type { Life } from "./types";

export interface Score {
  total: number;
  wealth: number;
  wellbeing: number;
  resilience: number;
  realNet: number;
  avgWb: number;
  months: number;
  monthsUnemployed: number;
  interestPaid: number;
}

export function score(L: Life): Score {
  const h = L.history;
  const months = h.length;
  const last = h[h.length - 1];
  const realNet = last?.real ?? 0;
  const wealth = clamp01(realNet / (WEALTH_TARGET * L.startSalary)) * 50;
  const avgWb = months ? h.reduce((s, x) => s + x.wb, 0) / months : 0;
  const wellbeing = (avgWb / 100) * 30;
  const resilience = months ? (h.filter((x) => x.cover >= 3).length / months) * 20 : 0;
  let total = wealth + wellbeing + resilience;
  if (L.over === "bankrupt") total = Math.min(total, 20);
  return {
    total: r2(total),
    wealth: r2(wealth),
    wellbeing: r2(wellbeing),
    resilience: r2(resilience),
    realNet,
    avgWb: r2(avgWb),
    months,
    monthsUnemployed: h.filter((x) => !x.employed).length,
    interestPaid: r2(h.reduce((s, x) => s + x.interest, 0)),
  };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function title(s: Score, L: Life): string {
  if (L.over === "bankrupt") return "Went under";
  if (s.total >= 80) return "Built to last";
  if (s.total >= 60) return "Steady hands";
  if (s.total >= 40) return "Made it through";
  return "Barely afloat";
}

/** Plain-language reasons a run went badly, from what actually happened in its last year. */
export function explain(L: Life, e: Econ): string[] {
  const out: string[] = [];
  const last = L.history[L.history.length - 1];
  if (!last) return out;
  const tail = L.history.filter((x) => x.m > last.m - 12);
  const unemployed = tail.filter((x) => !x.employed).length;
  if (unemployed > 0) out.push(`You were out of work for ${unemployed} of the last 12 months. Unemployment was ${e.unrate(last.m).toFixed(1)}%.`);
  const interest = r2(tail.reduce((s, x) => s + x.interest, 0));
  if (interest > 0) out.push(`Debt interest cost you ${money(interest)} in the last 12 months.`);
  const bills = L.events.filter((x) => x.m > last.m - 12 && x.cost > 0);
  if (bills.length) out.push(`${bills.length} unexpected cost${bills.length > 1 ? "s" : ""} totalling ${money(bills.reduce((s, x) => s + x.cost, 0))} landed in the last 12 months.`);
  const lowCover = tail.filter((x) => x.cover < 1).length;
  if (lowCover >= 6) out.push(`Cash covered less than one month of bills in ${lowCover} of the last 12 months.`);
  if (L.policy.lifestyle === 2) out.push("You were on the comfortable lifestyle, which costs 20% more than standard.");
  if (!out.length) out.push("No single cause stands out. Small gaps added up.");
  return out;
}

export interface Hard {
  m: number;
  text: string;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ym = (iso: string) => `${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** The worst fall in the stock market during the run, from the real data, and what you held at the bottom. */
export function marketDrawdown(L: Life, e: Econ): { peak: number; trough: number; drop: number } | null {
  const mk = e.markets;
  const last = L.history.length ? L.history[L.history.length - 1].m : -1;
  if (!mk || last <= L.startM) return null;
  let level = 1;
  let peak = { m: L.startM, v: 1 };
  let worst: { peak: number; trough: number; drop: number } | null = null;
  for (let m = L.startM + 1; m <= last; m++) {
    level *= (mk.sp(m) + mk.div(m) / 12) / mk.sp(m - 1);
    if (level > peak.v) peak = { m, v: level };
    const drop = 1 - level / peak.v;
    if (drop > (worst?.drop ?? 0)) worst = { peak: peak.m, trough: m, drop };
  }
  return worst && worst.drop >= 0.2 ? worst : null;
}

/** The lowest points of the run, for the review. */
export function hardestMonths(L: Life, e: Econ): Hard[] {
  const h = L.history;
  if (!h.length) return [];
  const out: Hard[] = [];
  const lowWb = h.reduce((a, b) => (b.wb < a.wb ? b : a));
  out.push({ m: lowWb.m, text: `Lowest wellbeing (${Math.round(lowWb.wb)} of 100). Unemployment was ${e.unrate(lowWb.m).toFixed(1)}%.` });
  let worst: { m: number; drop: number } | null = null;
  for (let i = 12; i < h.length; i++) {
    const drop = h[i - 12].real - h[i].real;
    if (drop > 0 && (!worst || drop > worst.drop)) worst = { m: h[i].m, drop };
  }
  if (worst) out.push({ m: worst.m, text: `Biggest fall: net worth dropped ${money(worst.drop)} (start-year dollars) over the previous 12 months.` });
  const dd = marketDrawdown(L, e);
  if (dd) {
    const held = h.find((x) => x.m === dd.trough)?.stocks ?? 0;
    out.push({
      m: dd.trough,
      text: `Stocks fell ${Math.round(dd.drop * 100)}% from ${ym(e.months[dd.peak])} to ${ym(e.months[dd.trough])} (price and dividends, monthly averages). At the bottom you held ${held > 0 ? money(held) + " in stocks" : "no stocks"}.`,
    });
  }
  for (const mv of L.homeMoves) {
    out.push({
      m: Math.max(L.startM, mv.m - 1),
      text:
        mv.kind === "buy"
          ? `Bought a home for ${money(mv.price)}, putting ${money(mv.cash)} down with closing costs.`
          : `Sold the home for ${money(mv.price)}. After selling costs and the mortgage, ${mv.cash >= 0 ? `${money(mv.cash)} came back to you` : `you paid ${money(-mv.cash)} to close it out`}.`,
    });
  }
  const firstLayoff = L.events.find((x) => x.kind === "layoff");
  if (firstLayoff) out.push({ m: firstLayoff.m, text: `First layoff. ${e.recession(firstLayoff.m) === 1 ? "The economy was in a recession." : "The economy was not in a recession."}` });
  return out.sort((a, b) => a.m - b.m);
}

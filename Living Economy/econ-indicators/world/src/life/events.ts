import { clamp, money, monthlyExpenses, priceIndex, r2 } from "./calc";
import type { Econ } from "./econ";
import { CH, rand } from "./rng";
import { ARCHETYPES, BENEFIT_MONTHS, EVENT_BASE, EVENT_PROB, LAYOFF_BASE, LAYOFF_MAX, LAYOFF_MIN, RETRAIN_COST, RETRAIN_MONTHS } from "./rules";
import type { EventKind, Life, Pending, SearchMode } from "./types";

/** monthly chance of being laid off, from unemployment and claims (data) and the line of work (assumption) */
export function layoffChance(L: Life, e: Econ, m: number): number {
  const ur = Math.max(1, e.unrate(m));
  const x = ur / 5;
  const scale = x * Math.sqrt(x); // x ** 1.5 without pow
  const claims = 0.75 + 0.5 * e.claimsPct(m);
  return clamp(LAYOFF_BASE * ARCHETYPES[L.setup.arch].layoffMult * scale * claims, LAYOFF_MIN, LAYOFF_MAX);
}

/** monthly chance an unemployed player finds work (data: unemployment rate) */
export function hireChance(e: Econ, m: number): number {
  return clamp(0.45 * (4.5 / Math.max(1, e.unrate(m))), 0.08, 0.55);
}

export const SEARCH_P_MULT: Record<SearchMode, number> = { quick: 1.6, hold: 1, retrain: 1 };
export const SEARCH_PAY_MULT: Record<SearchMode, number> = { quick: 0.9, hold: 0.98, retrain: 1.08 };

/** Decide whether something happens at the start of month m. Same seed, same answer, whatever the player did. */
export function rollEvent(L: Life, e: Econ, m: number): Pending | null {
  const seed = L.setup.seed;
  const none = { m, amount: 0, raise: 0 };
  if (L.job && rand(seed, m, CH.LAYOFF) < layoffChance(L, e, m)) return { kind: "layoff", ...none };
  if (L.job && (m - L.startM) % 12 === 11) {
    const ur = e.unrate(m);
    const cola = Math.max(0, e.inflation(m)) * 0.6;
    const merit = e.recession(m) === 1 ? 0 : rand(seed, m, CH.MERIT) * 3 * (ur >= 7 ? 0.3 : 1);
    return { kind: "review", ...none, raise: r2(cola + merit) / 100 };
  }
  const scale = priceIndex(e, m) * (0.6 + 0.8 * rand(seed, m, CH.AMOUNT));
  const pairs: [EventKind, number][] = [
    ["car", CH.CAR],
    ["medical", CH.MEDICAL],
    ["family", CH.FAMILY],
    ["windfall", CH.WINDFALL],
  ];
  for (const [kind, ch] of pairs) {
    if (rand(seed, m, ch) < EVENT_PROB[kind as keyof typeof EVENT_PROB]) {
      return { kind, ...none, amount: r2(EVENT_BASE[kind as keyof typeof EVENT_BASE] * scale) };
    }
  }
  return null;
}

export interface EventText {
  title: string;
  body: string;
  options: { label: string; detail: string }[];
}

export function describeEvent(p: Pending, L: Life, e: Econ): EventText {
  const a = money(p.amount);
  const ur = e.unrate(p.m).toFixed(1);
  switch (p.kind) {
    case "layoff": {
      const exp = money(monthlyExpenses(L, e, p.m));
      const sal = L.job?.salary ?? L.lastSalary;
      return {
        title: "You have been laid off",
        body: `Unemployment is ${ur}% this month, so finding work may take a while. Your bills are about ${exp} a month. Benefits pay ${money((sal / 12) * 0.8 * 0.4)} a month for up to ${BENEFIT_MONTHS} months.`,
        options: [
          { label: "Take the first job that comes", detail: "Faster hiring, about 10% less pay." },
          { label: "Hold out for similar pay", detail: "Normal pace, about 2% less pay." },
          { label: `Retrain for ${RETRAIN_MONTHS} months`, detail: `Costs about ${money(RETRAIN_COST * priceIndex(e, p.m))}. No search for ${RETRAIN_MONTHS} months, then about 8% more pay.` },
        ],
      };
    }
    case "review":
      return {
        title: "Annual review",
        body: `Your standard raise is ${(p.raise * 100).toFixed(1)}%. Inflation is ${e.inflation(p.m).toFixed(1)}% and unemployment is ${ur}%.`,
        options: [
          { label: "Accept the standard raise", detail: "No risk." },
          { label: "Ask for more", detail: "About 3 points more if it works. The odds fall as unemployment rises. If it fails, you feel it." },
        ],
      };
    case "car":
      return {
        title: "The car needs repairs",
        body: `The mechanic quotes ${a}. You have ${money(L.cash)} in cash and ${money(L.card)} on your card.`,
        options: [
          { label: "Pay cash", detail: `${a} out of cash.` },
          { label: "Put it on the card", detail: "Interest starts right away." },
          { label: "Skip the repair", detail: "Costs nothing now. You feel it." },
        ],
      };
    case "medical":
      return {
        title: "A medical bill arrives",
        body: `The bill is ${a}.`,
        options: [
          { label: "Pay in full", detail: `${a} out of cash.` },
          { label: "Payment plan on the card", detail: "Interest starts right away." },
          { label: "Negotiate the bill", detail: "About a 55% chance of cutting it in half. If not, you pay in full and it stings." },
        ],
      };
    case "family":
      return {
        title: "Family needs help",
        body: `A relative asks for ${a}.`,
        options: [
          { label: "Give all of it", detail: `${a}, and it means a lot.` },
          { label: "Give a third", detail: `${money(p.amount / 3)}.` },
          { label: "Say no", detail: "It weighs on you." },
        ],
      };
    case "windfall":
      return {
        title: "Unexpected money",
        body: `A bonus, refund or side job brings in ${a}.`,
        options: [
          { label: "Save it", detail: "It goes to cash." },
          { label: "Pay down debt", detail: "Card first, then the student loan. With no debt it goes to cash." },
          { label: "Treat yourself", detail: "Spend it and enjoy it." },
        ],
      };
  }
}

/** What the calm default plan picks. Also used for any choice missing from a replayed log. */
export function defaultChoice(p: Pending, L: Life): number {
  switch (p.kind) {
    case "layoff":
      return 1;
    case "review":
      return 0;
    case "car":
    case "medical":
      return L.cash >= p.amount * 1.5 ? 0 : 1;
    case "family":
      return 1;
    case "windfall":
      return L.card + L.loan > 0 ? 1 : 0;
  }
}

function payDebt(L: Life, amount: number): number {
  let left = amount;
  const c = Math.min(L.card, left);
  L.card = r2(L.card - c);
  left -= c;
  const l = Math.min(L.loan, left);
  L.loan = r2(L.loan - l);
  left -= l;
  return r2(amount - left);
}

/** Apply the player's choice. Mutates L. Returns the money it cost (positive) or brought in (negative). */
export function applyChoice(L: Life, e: Econ, p: Pending, c: number): number {
  const m = p.m;
  let cost = 0;
  const hit = (d: number) => {
    L.wb = clamp(r2(L.wb + d), 0, 100);
  };
  switch (p.kind) {
    case "layoff": {
      const mode: SearchMode = (["quick", "hold", "retrain"] as const)[c] ?? "hold";
      L.lastSalary = L.job?.salary ?? L.lastSalary;
      L.lastCpi = e.cpi(m);
      L.job = null;
      L.layoffM = m;
      L.benefitsLeft = BENEFIT_MONTHS;
      L.searchMode = mode;
      L.layoffs++;
      hit(-10);
      if (mode === "retrain") {
        L.retrainLeft = RETRAIN_MONTHS;
        cost = r2(RETRAIN_COST * priceIndex(e, m));
        L.cash = r2(L.cash - cost);
        hit(3);
      }
      break;
    }
    case "review": {
      if (!L.job) break;
      let raise = p.raise;
      if (c === 1) {
        const odds = clamp(0.62 - 0.04 * e.unrate(m), 0.1, 0.6);
        if (rand(L.setup.seed, m, CH.ASK) < odds) {
          raise += 0.03;
          hit(3);
        } else hit(-4);
      }
      L.job.salary = r2(L.job.salary * (1 + raise));
      break;
    }
    case "car":
      if (c === 0) {
        cost = p.amount;
        L.cash = r2(L.cash - cost);
      } else if (c === 1) {
        cost = p.amount;
        L.card = r2(L.card + cost);
      } else hit(-8);
      break;
    case "medical":
      if (c === 0) {
        cost = p.amount;
        L.cash = r2(L.cash - cost);
      } else if (c === 1) {
        cost = p.amount;
        L.card = r2(L.card + cost);
        hit(-2);
      } else if (rand(L.setup.seed, m, CH.NEGOTIATE) < 0.55) {
        cost = r2(p.amount / 2);
        L.cash = r2(L.cash - cost);
      } else {
        cost = p.amount;
        L.cash = r2(L.cash - cost);
        hit(-4);
      }
      break;
    case "family":
      if (c === 0) {
        cost = p.amount;
        L.cash = r2(L.cash - cost);
        hit(8);
      } else if (c === 1) {
        cost = r2(p.amount / 3);
        L.cash = r2(L.cash - cost);
        hit(3);
      } else hit(-5);
      break;
    case "windfall":
      if (c === 0) L.cash = r2(L.cash + p.amount);
      else if (c === 1) L.cash = r2(L.cash + p.amount - payDebt(L, p.amount));
      else hit(10);
      cost = c === 2 ? 0 : -p.amount;
      break;
  }
  L.events.push({ m, kind: p.kind, choice: c, cost });
  return cost;
}

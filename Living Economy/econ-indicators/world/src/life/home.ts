// Buying and selling the game home. Every price and rate here is looked up in the real data for the month.
import { homeValueAt, money, r2, rentAt } from "./calc";
import type { Econ } from "./econ";
import { CLOSING_COST, DOWN_PAYMENT, HOME_CARRY, MAX_PAYMENT_SHARE, PMI_RATE, SELLING_COST } from "./rules";
import type { Life } from "./types";

const TERM = 360;

/** Monthly principal and interest for a 30-year fixed loan. Loop instead of pow so every browser agrees. */
export function mortgagePayment(loan: number, annualRate: number): number {
  if (loan <= 0) return 0;
  const r = annualRate / 12;
  if (r <= 0) return r2(loan / TERM);
  let f = 1;
  for (let k = 0; k < TERM; k++) f *= 1 + r;
  return r2((loan * r * f) / (f - 1));
}

export interface Quote {
  /** the month whose prices you are buying at: last month's, the latest you could have seen */
  refM: number;
  price: number;
  down: number;
  closing: number;
  loan: number;
  /** percent */
  rate: number;
  pmt: number;
  /** monthly tax, insurance, upkeep and mortgage insurance */
  carry: number;
  rent: number;
  /** null when you can buy, otherwise why not */
  reason: string | null;
}

export function homeQuote(L: Life, e: Econ): Quote | null {
  const mk = e.markets;
  if (!mk) return null;
  const refM = Math.max(0, L.m - 1);
  const price = homeValueAt(e, refM);
  const down = r2(price * DOWN_PAYMENT);
  const closing = r2(price * CLOSING_COST);
  const loan = r2(price - down);
  const rate = mk.mortgage(refM);
  const pmt = mortgagePayment(loan, rate / 100);
  const pmi = (loan * PMI_RATE) / 12;
  const carry = r2((price * HOME_CARRY) / 12 + pmi);
  const rent = rentAt(e, refM);
  const q: Quote = { refM, price, down, closing, loan, rate, pmt, carry, rent, reason: null };
  const gross = (L.job?.salary ?? 0) / 12;
  if (L.home) q.reason = "You already own a home.";
  else if (L.pending) q.reason = "Finish the event first.";
  else if (!L.job) q.reason = "Lenders will not approve you without a job.";
  else if (L.cash < down + closing) q.reason = `You need ${money(down + closing)} in cash (10% down plus 3% closing costs). You have ${money(Math.max(0, L.cash))}.`;
  else if (pmt + carry > MAX_PAYMENT_SHARE * gross) q.reason = `The payment would be ${money(pmt + carry)} a month, more than 40% of your pay (${money(MAX_PAYMENT_SHARE * gross)}).`;
  return q;
}

/** Buy at last month's price and rate. Returns false (and changes nothing) when the quote says no. */
export function buyHome(L: Life, e: Econ): boolean {
  const q = homeQuote(L, e);
  if (!q || q.reason) return false;
  L.cash = r2(L.cash - q.down - q.closing);
  L.home = { boughtM: L.m, price: q.price, value: q.price, loan: q.loan, rate: q.rate / 100, pmt: q.pmt };
  L.homeMoves.push({ m: L.m, kind: "buy", price: q.price, cash: r2(q.down + q.closing) });
  return true;
}

/** Sell at today's value. Costs 6%, the mortgage is paid off, the rest lands in cash (which can be negative if underwater). */
export function sellHome(L: Life): boolean {
  const h = L.home;
  if (!h || L.pending) return false;
  const net = r2(h.value * (1 - SELLING_COST) - h.loan);
  L.cash = r2(L.cash + net);
  L.homeMoves.push({ m: L.m, kind: "sell", price: h.value, cash: net });
  L.home = null;
  return true;
}

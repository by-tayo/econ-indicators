import type { Econ } from "./econ";
import { CARD_LIMIT_REAL, DISC_CUT_UNEMPLOYED, DISC_SHARE, ESSENTIALS_REAL, HOME_BASE_MONTH, HOME_BASE_PRICE, HOME_CARRY, LIFESTYLE_DISC, PMI_RATE, RENT_REAL, TAX } from "./rules";
import type { Life } from "./types";

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** prices in month m relative to January 2024 */
export const priceIndex = (e: Econ, m: number) => e.cpi(m) / e.cpi(e.refIndex);

/** Price of the modest game home in month i: the January 2000 price scaled by the FHFA House Price Index. */
export function homeValueAt(e: Econ, i: number): number {
  const mk = e.markets;
  if (!mk) return 0;
  return r2((HOME_BASE_PRICE * mk.home(i)) / mk.home(e.monthIndex(HOME_BASE_MONTH)));
}

/** Rent in month m. It follows CPI, not home prices. */
export const rentAt = (e: Econ, m: number) => r2(RENT_REAL * priceIndex(e, m));

/** Monthly cost of owning on top of the mortgage payment: tax, insurance, upkeep, and mortgage insurance while equity is thin. */
export function ownerCarry(L: Life): number {
  const h = L.home;
  if (!h) return 0;
  const pmi = h.loan > 0.8 * h.value ? (h.loan * PMI_RATE) / 12 : 0;
  return r2((h.value * HOME_CARRY) / 12 + pmi);
}

/** Essentials follow prices. Everything else follows what you usually take home, so spending creeps up with pay.
 *  Owning replaces rent with the owner's carrying cost (the mortgage payment itself is paid separately). */
export function monthlyExpenses(L: Life, e: Econ, m: number): number {
  const usualNet = ((L.job ? L.job.salary : L.lastSalary) / 12) * (1 - TAX);
  const disc = DISC_SHARE * usualNet * (L.job ? 1 : 1 - DISC_CUT_UNEMPLOYED) * LIFESTYLE_DISC[L.policy.lifestyle];
  const essentials = ESSENTIALS_REAL * priceIndex(e, m) - (L.home ? rentAt(e, m) : 0);
  return r2(essentials + disc + ownerCarry(L));
}
export const cardLimit = (e: Econ, m: number) => r2(CARD_LIMIT_REAL * priceIndex(e, m));
export const homeEquity = (L: Life) => (L.home ? r2(L.home.value - L.home.loan) : 0);
export const netWorth = (L: Life) => r2(L.cash + L.bonds + L.stocks + homeEquity(L) - L.card - L.loan);
/** About what is left each month after bills, loan and mortgage payments, before saving. Shown to the player as a guide. */
export function monthlySurplus(L: Life, e: Econ, m: number): number {
  const income = L.job ? (L.job.salary / 12) * (1 - TAX) : 0;
  const loanMin = L.loan > 0 ? Math.min(L.loan, L.loanPmt) : 0;
  return r2(income - monthlyExpenses(L, e, m) - loanMin - (L.home ? L.home.pmt : 0));
}
export const money = (x: number) => `${x < 0 ? "-" : ""}$${Math.abs(Math.round(x)).toLocaleString("en-US")}`;

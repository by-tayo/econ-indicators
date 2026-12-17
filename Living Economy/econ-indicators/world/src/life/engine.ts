import { clamp, cardLimit, homeEquity, homeValueAt, monthlyExpenses, netWorth, priceIndex, r2 } from "./calc";
import type { Econ } from "./econ";
import { applyChoice, defaultChoice, hireChance, rollEvent, SEARCH_P_MULT, SEARCH_PAY_MULT } from "./events";
import { buyHome, sellHome } from "./home";
import { CH, rand } from "./rng";
import {
  ARCHETYPES, BENEFIT_SHARE, BOND_DURATION, BOND_YIELD_MIN, CARD_APR_MAX, CARD_APR_MIN, CARD_SPREAD, CASH_YIELD_MIN, CASH_YIELD_SHARE,
  DEFAULT_POLICY, LIFESTYLE_WB, LOAN_MONTHS, LOAN_RATE, TAX,
} from "./rules";
import type { Decision, Life, Policy, RunLog, Setup } from "./types";

export function clampPolicy(p: Policy): Policy {
  const q = (x: number, lo: number, hi: number, step: number) => clamp(Math.round(x / step) * step, lo, hi);
  const ls = p.lifestyle === 0 || p.lifestyle === 2 ? p.lifestyle : 1;
  const stock = r2(q(Number.isFinite(p.stockShare) ? p.stockShare : 0, 0, 1, 0.25));
  const bond = Math.min(r2(q(p.bondShare, 0, 1, 0.25)), r2(1 - stock));
  return { saveRate: r2(q(p.saveRate, 0, 0.3, 0.05)), bondShare: bond, stockShare: stock, lifestyle: ls };
}

export function init(setup: Setup, e: Econ): Life {
  const startM = e.monthIndex(`${setup.startYear}-01`);
  if (startM < 0 || startM > e.lastIndex) throw new Error(`No data for ${setup.startYear}`);
  const a = ARCHETYPES[setup.arch];
  const pr = priceIndex(e, startM);
  const salary = r2(a.salary * pr);
  const loan = r2(a.loans * pr);
  const rm = LOAN_RATE / 12;
  let f = 1;
  for (let k = 0; k < LOAN_MONTHS; k++) f *= 1 + rm; // (1 + rm) ** N without pow
  const loanPmt = loan > 0 ? r2((loan * rm * f) / (f - 1)) : 0;
  const horizonEnd = setup.horizonYears > 0 ? startM + setup.horizonYears * 12 : Infinity;
  return {
    setup,
    startM,
    endM: Math.min(horizonEnd, e.lastIndex + 1),
    m: startM,
    cash: r2(a.cash * pr),
    bonds: 0,
    stocks: 0,
    home: null,
    homeMoves: [],
    card: 0,
    loan,
    loanPmt,
    startSalary: salary,
    job: { salary },
    lastSalary: salary,
    lastCpi: e.cpi(startM),
    layoffM: -1,
    benefitsLeft: 0,
    retrainLeft: 0,
    searchMode: "hold",
    wb: 70,
    broke: 0,
    over: null,
    policy: { ...DEFAULT_POLICY },
    pending: null,
    rolledM: -1,
    history: [],
    events: [],
    layoffs: 0,
  };
}

export function setPolicy(L: Life, p: Policy): void {
  L.policy = clampPolicy(p);
}

/** Resolve the pending event with option c. Does not advance time. */
export function decide(L: Life, e: Econ, c: number): void {
  if (!L.pending) return;
  applyChoice(L, e, L.pending, c);
  L.pending = null;
}

/**
 * Move the game forward. Rolls this month's event first; if there is one it becomes L.pending and
 * time stops until decide() is called. Otherwise the month is lived. Mutates L.
 */
export function advance(L: Life, e: Econ): void {
  if (L.over || L.pending) return;
  if (L.m >= L.endM) {
    L.over = L.endM > e.lastIndex ? "data" : "horizon";
    return;
  }
  if (L.rolledM !== L.m) {
    L.rolledM = L.m;
    const p = rollEvent(L, e, L.m);
    if (p) {
      L.pending = p;
      return;
    }
  }
  liveMonth(L, e);
}

function liveMonth(L: Life, e: Econ): void {
  const m = L.m;
  const seed = L.setup.seed;

  // work: an unemployed player may find a job this month
  if (!L.job && L.layoffM < m) {
    if (L.retrainLeft > 0) L.retrainLeft--;
    else if (rand(seed, m, CH.HIRE) < Math.min(0.95, hireChance(e, m) * SEARCH_P_MULT[L.searchMode])) {
      L.job = { salary: r2(L.lastSalary * (e.cpi(m) / L.lastCpi) * SEARCH_PAY_MULT[L.searchMode]) };
    }
  }

  // income
  let income = 0;
  if (L.job) income = r2((L.job.salary / 12) * (1 - TAX));
  else if (L.benefitsLeft > 0) {
    income = r2((L.lastSalary / 12) * (1 - TAX) * BENEFIT_SHARE);
    L.benefitsLeft--;
  }
  // a home you own follows the real price index and amortizes a fixed-rate mortgage
  let homePay = 0;
  if (L.home) {
    const h = L.home;
    h.value = homeValueAt(e, m);
    const int = r2((h.loan * h.rate) / 12);
    const prin = Math.min(h.loan, r2(h.pmt - int));
    h.loan = r2(h.loan - prin);
    homePay = r2(int + prin);
  }
  const exp = monthlyExpenses(L, e, m);

  // rates (data)
  const ff = e.fedfunds(m);
  const cashYield = Math.max(CASH_YIELD_MIN, (CASH_YIELD_SHARE * ff) / 100) / 12;
  // Without market data the bond yield is estimated from the funds rate and the yield curve; with it, bonds are a
  // 10-year Treasury fund whose price moves against the yield.
  const mk = e.markets ?? null;
  const bondYield = mk ? 0 : Math.max(BOND_YIELD_MIN, (ff + e.spread(m)) / 100) / 12;
  const apr = clamp((ff + CARD_SPREAD) / 100, CARD_APR_MIN, CARD_APR_MAX);

  // debt interest and minimum payments
  const cardInt = r2((L.card * apr) / 12);
  const loanInt = r2((L.loan * LOAN_RATE) / 12);
  L.card = r2(L.card + cardInt);
  L.loan = r2(L.loan + loanInt);
  const cardMin = Math.min(L.card, r2(Math.max(25, 0.03 * L.card)));
  const loanMin = Math.min(L.loan, L.loanPmt);
  L.card = r2(L.card - cardMin);
  L.loan = r2(L.loan - loanMin);

  // what you already hold earns this month's real market return; money added below starts earning next month
  if (mk) {
    const prev = Math.max(0, m - 1);
    const stockRet = (mk.sp(m) + mk.div(m) / 12) / mk.sp(prev) - 1; // price change plus the month's dividends
    const bondRet = clamp(mk.gs10(prev) / 1200 - (BOND_DURATION * (mk.gs10(m) - mk.gs10(prev))) / 100, -0.2, 0.2);
    L.stocks = r2(L.stocks * (1 + stockRet));
    L.bonds = r2(L.bonds * (1 + bondRet));
  }

  // the month's money
  const flow = income - exp - cardMin - loanMin - homePay;
  const contrib = r2(Math.max(0, Math.min(L.policy.saveRate * income, L.cash + flow)));
  let rest = contrib;
  const toCard = Math.min(L.card, rest);
  L.card = r2(L.card - toCard);
  rest = r2(rest - toCard);
  const stockShare = mk ? L.policy.stockShare : 0;
  const toStocks = r2(rest * stockShare);
  const toBonds = r2(rest * Math.min(L.policy.bondShare, 1 - stockShare));
  L.stocks = r2(L.stocks + toStocks);
  L.bonds = r2(L.bonds + toBonds);
  L.cash = r2(L.cash + flow - toCard - toBonds - toStocks);

  // cash above one month of expenses pays down the card
  if (L.card > 0 && L.cash > exp) {
    const pay = Math.min(L.card, r2(L.cash - exp));
    L.card = r2(L.card - pay);
    L.cash = r2(L.cash - pay);
  }
  // a shortfall: sell bonds, then stocks, then borrow on the card up to its limit, then overdraw
  if (L.cash < 0 && L.bonds > 0) {
    const s = Math.min(L.bonds, -L.cash);
    L.bonds = r2(L.bonds - s);
    L.cash = r2(L.cash + s);
  }
  if (L.cash < 0 && L.stocks > 0) {
    const s = Math.min(L.stocks, -L.cash);
    L.stocks = r2(L.stocks - s);
    L.cash = r2(L.cash + s);
  }
  if (L.cash < 0) {
    const d = Math.min(-L.cash, Math.max(0, r2(cardLimit(e, m) - L.card)));
    L.card = r2(L.card + d);
    L.cash = r2(L.cash + d);
  }
  if (L.cash > 0) L.cash = r2(L.cash + L.cash * cashYield);
  if (!mk) L.bonds = r2(L.bonds + L.bonds * bondYield);

  // wellbeing drifts toward a target (assumption)
  const cover = exp > 0 ? Math.max(0, L.cash) / exp : 0;
  const pay = L.job ? L.job.salary : L.lastSalary;
  const burden = (L.card + L.loan) / Math.max(1, pay);
  let target = 72 + LIFESTYLE_WB[L.policy.lifestyle];
  target += cover < 1 ? -18 : cover < 3 ? -8 : cover >= 6 ? 4 : 0;
  target += L.job ? 0 : -15;
  target += burden > 0.5 ? -8 : burden > 0.25 ? -3 : 0;
  target += L.cash < 0 ? -25 : 0;
  L.wb = clamp(r2(L.wb + (target - L.wb) * 0.2), 0, 100);

  const net = netWorth(L);
  L.history.push({
    m,
    net,
    real: r2((net * e.cpi(L.startM)) / e.cpi(m)),
    wb: L.wb,
    cash: L.cash,
    stocks: L.stocks,
    bonds: L.bonds,
    equity: homeEquity(L),
    employed: !!L.job,
    interest: r2(cardInt + loanInt),
    cover: r2(cover),
  });

  L.broke = L.cash < 0 ? L.broke + 1 : 0;
  L.m = m + 1;
  if (L.broke >= 3) L.over = "bankrupt";
  else if (L.m >= L.endM) L.over = L.endM > e.lastIndex ? "data" : "horizon";
}

/** Records what the player does so a run can be replayed exactly from its log. */
export class Session {
  life: Life;
  decisions: Decision[] = [];
  constructor(
    public setup: Setup,
    public econ: Econ,
  ) {
    this.life = init(setup, econ);
  }
  /** true once this month's event, if any, has been decided: the replay must apply the action after it */
  private get post(): true | undefined {
    return this.life.rolledM === this.life.m ? true : undefined;
  }
  setPolicy(p: Policy): void {
    const q = clampPolicy(p);
    setPolicy(this.life, q);
    this.decisions.push({ m: this.life.m, t: "policy", p: q, post: this.post });
  }
  /** Returns false, and records nothing, when the purchase is not allowed. */
  buyHome(): boolean {
    const post = this.post;
    if (!buyHome(this.life, this.econ)) return false;
    this.decisions.push({ m: this.life.m, t: "home", a: "buy", post });
    return true;
  }
  sellHome(): boolean {
    const post = this.post;
    if (!sellHome(this.life)) return false;
    this.decisions.push({ m: this.life.m, t: "home", a: "sell", post });
    return true;
  }
  decide(c: number): void {
    if (!this.life.pending) return;
    this.decisions.push({ m: this.life.pending.m, t: "choice", c });
    decide(this.life, this.econ, c);
  }
  advance(): void {
    advance(this.life, this.econ);
  }
  get log(): RunLog {
    return { v: 1, setup: this.setup, decisions: [...this.decisions] };
  }
}

/** Play a log to the end. Anything the log does not cover uses the calm default. */
export function replay(setup: Setup, decisions: Decision[], e: Econ): Life {
  const L = init(setup, e);
  const acts = decisions.filter((d): d is Exclude<Decision, { t: "choice" }> => d.t !== "choice");
  const choices = decisions.filter((d): d is Extract<Decision, { t: "choice" }> => d.t === "choice");
  let ai = 0;
  // apply the player's plan changes and home moves that were made before this point in the log
  const flush = () => {
    while (ai < acts.length) {
      const a = acts[ai];
      if (!(a.m < L.m || (a.m === L.m && (!a.post || L.rolledM === L.m)))) break;
      ai++;
      if (a.t === "policy") setPolicy(L, a.p);
      else if (a.a === "buy") buyHome(L, e);
      else sellHome(L);
    }
  };
  let guard = 0;
  while (!L.over && guard++ < 10000) {
    if (!L.pending) flush();
    advance(L, e);
    if (L.pending) {
      const found = choices.findIndex((d) => d.m === L.pending!.m);
      const c = found >= 0 ? choices.splice(found, 1)[0].c : defaultChoice(L.pending, L);
      decide(L, e, c);
      flush();
    }
  }
  return L;
}

/** The same seed with the default plan and default choices: the comparison path in the review. */
export function autopilot(setup: Setup, e: Econ): Life {
  return replay(setup, [], e);
}

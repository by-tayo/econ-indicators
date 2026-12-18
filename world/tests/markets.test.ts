import { describe, expect, it } from "vitest";
import { homeEquity, homeValueAt, monthlyExpenses, netWorth, ownerCarry, rentAt } from "../src/life/calc";
import { worldEcon as E } from "../src/life/econ";
import type { Econ, Markets } from "../src/life/econ";
import { advance, autopilot, clampPolicy, decide, init, replay, Session, setPolicy } from "../src/life/engine";
import { defaultChoice } from "../src/life/events";
import { headline } from "../src/life/headlines";
import { buyHome, homeQuote, mortgagePayment, sellHome } from "../src/life/home";
import { decodeRun, encodeRun } from "../src/life/runlog";
import { marketDrawdown, score } from "../src/life/review";
import { ARCHETYPES, HOME_BASE_PRICE, RENT_REAL, START_YEARS } from "../src/life/rules";
import type { Life, Policy, Setup } from "../src/life/types";
import { world } from "../src/data";

const setup = (o: Partial<Setup> = {}): Setup => ({ seed: 4242, startYear: 1995, arch: "office", horizonYears: 15, ...o });
const policy = (o: Partial<Policy> = {}): Policy => ({ saveRate: 0, bondShare: 0, stockShare: 0, lifestyle: 1, ...o });

/** flat synthetic economy with markets: 1990-01 is month 0, January 2000 is month 120, prices never change */
function synth(mk: Partial<Markets> = {}, infl = 0): Econ {
  const n = 300;
  const markets: Markets = { sp: () => 1000, div: () => 0, gs10: () => 4, home: () => 200, mortgage: () => 6, ...mk };
  return {
    months: Array.from({ length: n }, (_, i) => `${1990 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`),
    lastIndex: n - 1,
    refIndex: 120,
    monthIndex: (iso) => (Number(iso.slice(0, 4)) - 1990) * 12 + Number(iso.slice(5, 7) || 1) - 1,
    cpi: (i) => 100 * (1 + infl / 1200) ** i,
    inflation: () => infl,
    unrate: () => 4,
    claimsPct: () => 0.1,
    fedfunds: () => 3,
    spread: () => 1,
    recession: () => 0,
    markets,
  };
}

/** live exactly one month, taking the default choice for any event */
function oneMonth(L: Life, e: Econ) {
  const before = L.history.length;
  let g = 0;
  while (L.history.length === before && !L.over && g++ < 50) {
    advance(L, e);
    if (L.pending) decide(L, e, defaultChoice(L.pending, L));
  }
}
/** a life with no work worries: lots of cash so nothing is sold by accident, no paycheck changes */
function rich(e: Econ, o: Partial<Setup> = {}): Life {
  const L = init(setup(o), e);
  L.cash = 1_000_000;
  L.card = 0;
  setPolicy(L, policy());
  return L;
}

describe("the market data in the world", () => {
  it("is present and lines up with the months", () => {
    expect(E.markets).toBeTruthy();
    expect(world.markets!.sp_price).toHaveLength(world.months.length);
    expect(world.markets!.sources.length).toBe(3);
  });
  it("matches the values checked against FHFA's file, FRED and an independent monthly table", () => {
    const mk = E.markets!;
    expect(mk.sp(E.monthIndex("2009-03"))).toBeCloseTo(757.13, 2);
    expect(mk.sp(E.monthIndex("2007-10"))).toBeCloseTo(1539.66, 2);
    expect(mk.home(E.monthIndex("1991-01"))).toBe(100); // FHFA: seasonally adjusted, January 1991 = 100
    expect(mk.home(E.monthIndex("2006-07"))).toBeCloseTo(221.2, 2); // values as published in FHFA's hpi_master.csv
    expect(mk.home(E.monthIndex("2026-09"))).toBeCloseTo(444.44, 2);
    expect(mk.gs10(E.monthIndex("2009-03"))).toBeCloseTo(2.82, 2);
    expect(mk.mortgage(E.monthIndex("2009-03"))).toBeGreaterThan(4.9);
    expect(mk.mortgage(E.monthIndex("2009-03"))).toBeLessThan(5.1);
  });
  it("covers every month the game can reach, with no gaps", () => {
    const mk = E.markets!;
    for (let i = E.monthIndex("1991-01"); i <= E.lastIndex; i++) for (const v of [mk.sp(i), mk.home(i), mk.gs10(i), mk.mortgage(i)]) expect(Number.isFinite(v) && v > 0).toBe(true);
  });
  it("the game home is $100,000 in January 2000 and follows the index", () => {
    expect(homeValueAt(E, E.monthIndex("2000-01"))).toBeCloseTo(HOME_BASE_PRICE, 0);
    const a = homeValueAt(E, E.monthIndex("2006-07"));
    const b = homeValueAt(E, E.monthIndex("2012-02"));
    expect(b / a).toBeCloseTo(178.16 / 221.2, 3);
  });
  it("the S&P total return reproduces the known shape of the 2007 to 2009 crash", () => {
    const mk = E.markets!;
    let v = 1;
    for (let i = E.monthIndex("2007-10") + 1; i <= E.monthIndex("2009-03"); i++) v *= (mk.sp(i) + mk.div(i) / 12) / mk.sp(i - 1);
    expect(v - 1).toBeLessThan(-0.45);
    expect(v - 1).toBeGreaterThan(-0.55);
  });
});

describe("stocks and bonds", () => {
  it("what you hold in stocks earns exactly the month's price change plus dividends", () => {
    const e = synth({ sp: (i) => 1000 * 1.01 ** i, div: (i) => 12 * 10 * 1.01 ** i /* dividend rate 12/yr per 1000 → 1% of 10 */ });
    const L = rich(e);
    L.stocks = 10000;
    const m = L.startM;
    oneMonth(L, e);
    const ret = (e.markets!.sp(m) + e.markets!.div(m) / 12) / e.markets!.sp(m - 1) - 1;
    expect(L.stocks).toBeCloseTo(10000 * (1 + ret), 1);
    expect(ret).toBeGreaterThan(0.0199);
  });
  it("a falling market loses money and a flat one does not", () => {
    const L1 = rich(synth({ sp: (i) => (i >= 60 ? 800 : 1000) }));
    L1.stocks = 10000;
    oneMonth(L1, synth({ sp: (i) => (i >= 60 ? 800 : 1000) }));
    expect(L1.stocks).toBeCloseTo(8000, 0);
    const e = synth();
    const L2 = rich(e);
    L2.stocks = 10000;
    oneMonth(L2, e);
    expect(L2.stocks).toBeCloseTo(10000, 0);
  });
  it("money added this month starts earning next month", () => {
    const e = synth({ sp: (i) => (i >= 60 ? 1100 : 1000) });
    const L = init(setup({ arch: "health" }), e);
    setPolicy(L, policy({ saveRate: 0.3, stockShare: 1 }));
    oneMonth(L, e);
    expect(L.stocks).toBeGreaterThan(0);
    const net = (L.job!.salary / 12) * 0.8 * 0.3;
    expect(L.stocks).toBeCloseTo(net, -1); // not multiplied by the 10% jump
  });
  it("bond prices fall when the 10-year yield rises: about 7% per point, plus the coupon", () => {
    const e = synth({ gs10: (i) => (i >= 60 ? 5 : 4) });
    const L = rich(e);
    L.bonds = 10000;
    oneMonth(L, e);
    expect(L.bonds).toBeCloseTo(10000 * (1 + 4 / 1200 - 0.07), 0);
    const e2 = synth({ gs10: (i) => (i >= 60 ? 3 : 4) });
    const L2 = rich(e2);
    L2.bonds = 10000;
    oneMonth(L2, e2);
    expect(L2.bonds).toBeGreaterThan(10000 * 1.06);
  });
  it("1994 and 2022 were bad bond years in the real data", () => {
    const fall = (a: string, b: string) => {
      const mk = E.markets!;
      let v = 1;
      for (let i = E.monthIndex(a) + 1; i <= E.monthIndex(b); i++) v *= 1 + mk.gs10(i - 1) / 1200 - (7 * (mk.gs10(i) - mk.gs10(i - 1))) / 100;
      return v - 1;
    };
    expect(fall("1993-12", "1994-12")).toBeLessThan(-0.03);
    expect(fall("2021-12", "2022-12")).toBeLessThan(-0.05);
  });
  it("a cash shortfall sells bonds first, then stocks", () => {
    const e = synth();
    const L = init(setup(), e);
    L.cash = 0;
    L.job = null;
    L.lastSalary = 52000;
    L.benefitsLeft = 0;
    L.layoffM = L.startM - 1;
    L.bonds = 500;
    L.stocks = 100000;
    L.card = 0;
    L.searchMode = "hold";
    L.retrainLeft = 100; // no job to be found
    oneMonth(L, e);
    expect(L.bonds).toBe(0);
    expect(L.stocks).toBeLessThan(100000);
    expect(L.cash).toBeGreaterThanOrEqual(0);
  });
  it("policy never puts more than 100% of savings into stocks plus bonds", () => {
    const q = clampPolicy({ saveRate: 0.2, bondShare: 1, stockShare: 0.75, lifestyle: 1 });
    expect(q.stockShare + q.bondShare).toBeLessThanOrEqual(1);
    expect(clampPolicy({ saveRate: 0.2, bondShare: 0.5, stockShare: Number.NaN, lifestyle: 1 }).stockShare).toBe(0);
  });
  it("without market data stocks are off and bonds use the old estimate", () => {
    const e = { ...synth(), markets: null };
    const L = init(setup({ arch: "health" }), e);
    setPolicy(L, policy({ saveRate: 0.3, stockShare: 1 }));
    oneMonth(L, e);
    expect(L.stocks).toBe(0);
    expect(homeQuote(L, e)).toBeNull();
    expect(buyHome(L, e)).toBe(false);
  });
});

describe("home buying", () => {
  it("the standard 30-year payment formula", () => {
    expect(mortgagePayment(100000, 0.06)).toBeCloseTo(599.55, 2);
    expect(mortgagePayment(0, 0.06)).toBe(0);
    expect(mortgagePayment(120000, 0)).toBeCloseTo(333.33, 2);
  });
  it("renting costs the CPI-linked rent, which does not move with home prices", () => {
    const e = synth({ home: (i) => 200 + i });
    expect(rentAt(e, 70)).toBe(RENT_REAL);
    const r = synth({ home: (i) => 200 + i }, 3);
    expect(rentAt(r, 150)).toBeGreaterThan(rentAt(r, 100));
  });
  it("says why you cannot buy: no job, too little cash, payment too big, already own", () => {
    const e = synth();
    const L = init(setup({ arch: "health" }), e);
    L.cash = 100000;
    expect(homeQuote(L, e)!.reason).toBeNull();
    L.cash = 1000;
    expect(homeQuote(L, e)!.reason).toMatch(/need \$[\d,]+ in cash/);
    L.cash = 100000;
    L.job!.salary = 20000;
    expect(homeQuote(L, e)!.reason).toMatch(/40% of your pay/);
    L.job = null;
    expect(homeQuote(L, e)!.reason).toMatch(/without a job/);
    L.job = { salary: 60000 };
    expect(buyHome(L, e)).toBe(true);
    expect(homeQuote(L, e)!.reason).toMatch(/already own/);
    expect(buyHome(L, e)).toBe(false);
  });
  it("buying costs the down payment and closing costs and leaves equity equal to the down payment", () => {
    const e = synth();
    const L = init(setup({ arch: "health" }), e);
    L.cash = 100000;
    const q = homeQuote(L, e)!;
    expect(q.price).toBe(homeValueAt(e, L.m - 1));
    expect(buyHome(L, e)).toBe(true);
    expect(L.cash).toBeCloseTo(100000 - q.down - q.closing, 2);
    expect(L.home!.loan).toBeCloseTo(q.price * 0.9, 2);
    expect(homeEquity(L)).toBeCloseTo(q.price * 0.1, 2);
    // net worth drops by the closing costs only (the health starter also owes a student loan)
    expect(netWorth(L)).toBeCloseTo(100000 - L.loan - q.closing, 2);
  });
  it("each month the mortgage amortizes at a fixed payment and the value follows the index", () => {
    const e = synth({ home: (i) => (i < 60 ? 200 : 200 + (i - 59) * 2) });
    const L = init(setup({ arch: "health" }), e);
    L.cash = 100000;
    buyHome(L, e);
    const h = L.home!;
    const pmt = h.pmt;
    const loan0 = h.loan;
    oneMonth(L, e);
    expect(L.home!.pmt).toBe(pmt);
    expect(L.home!.loan).toBeCloseTo(loan0 - (pmt - (loan0 * h.rate) / 12), 1);
    expect(L.home!.value).toBeCloseTo(homeValueAt(e, 60), 2);
    for (let k = 0; k < 11; k++) oneMonth(L, e);
    expect(L.home!.loan).toBeLessThan(loan0);
    expect(L.home!.value).toBeGreaterThan(h.price);
  });
  it("an owner's budget swaps rent for the carrying cost; the mortgage payment is paid on top", () => {
    const e = synth();
    const rent = init(setup({ arch: "health" }), e);
    const own = init(setup({ arch: "health" }), e);
    own.cash = 100000;
    buyHome(own, e);
    const m = own.m;
    expect(monthlyExpenses(own, e, m) - monthlyExpenses(rent, e, m)).toBeCloseTo(ownerCarry(own) - rentAt(e, m), 1);
    setPolicy(own, policy());
    const cashBefore = own.cash;
    const income = (own.job!.salary / 12) * 0.8;
    const exp = monthlyExpenses(own, e, m);
    const loanMin = Math.min(own.loan * (1 + 0.055 / 12), own.loanPmt);
    oneMonth(own, e);
    expect(own.events).toHaveLength(0); // no event this month with this seed, so the arithmetic below is exact
    const expected = (cashBefore + income - exp - loanMin - own.home!.pmt) * (1 + (0.8 * 0.03) / 12);
    expect(own.cash).toBeCloseTo(expected, 0);
  });
  it("selling costs 6% and pays off the mortgage; selling underwater costs cash", () => {
    const e = synth();
    const L = init(setup({ arch: "health" }), e);
    L.cash = 100000;
    buyHome(L, e);
    const h = L.home!;
    h.value = 150000;
    h.loan = 100000;
    const before = L.cash;
    expect(sellHome(L)).toBe(true);
    expect(L.cash).toBeCloseTo(before + 150000 * 0.94 - 100000, 2);
    expect(L.home).toBeNull();
    const U = init(setup({ arch: "health" }), e);
    U.cash = 100000;
    buyHome(U, e);
    U.home!.value = 80000;
    U.home!.loan = 90000;
    const b = U.cash;
    sellHome(U);
    expect(U.cash).toBeLessThan(b);
    expect(sellHome(U)).toBe(false);
  });
  it("cannot act while an event is waiting", () => {
    const e = synth();
    const L = init(setup({ arch: "health" }), e);
    L.cash = 100000;
    L.pending = { kind: "windfall", m: L.m, amount: 100, raise: 0 };
    expect(buyHome(L, e)).toBe(false);
  });
});

describe("whole runs on the real history", () => {
  const stocky: Policy = { saveRate: 0.15, bondShare: 0.25, stockShare: 0.5, lifestyle: 0 };

  function play(s: Session, buyWhenPossible: boolean) {
    let g = 0;
    while (!s.life.over && g++ < 5000) {
      if (buyWhenPossible && !s.life.home && !s.life.pending && s.life.homeMoves.length === 0 && homeQuote(s.life, E)?.reason === null) s.buyHome();
      s.advance();
      if (s.life.pending) s.decide(defaultChoice(s.life.pending, s.life));
    }
  }

  it("a run with stocks and a home replays exactly from its log, and from a link", () => {
    const s = new Session(setup({ arch: "health", seed: 99 }), E);
    s.setPolicy(stocky);
    play(s, true);
    expect(s.life.homeMoves.length).toBeGreaterThan(0);
    const again = replay(s.setup, s.decisions, E);
    expect(again.history).toEqual(s.life.history);
    expect(again.home).toEqual(s.life.home);
    const log = decodeRun(encodeRun(s.log))!;
    expect(log).toEqual(s.log);
    expect(replay(log.setup, log.decisions, E).history).toEqual(s.life.history);
  });
  it("selling is recorded and replays", () => {
    const s = new Session(setup({ arch: "health", seed: 7 }), E);
    s.setPolicy(stocky);
    let g = 0;
    while (!s.life.over && g++ < 5000) {
      if (!s.life.home && !s.life.pending && s.life.homeMoves.length === 0 && homeQuote(s.life, E)?.reason === null) s.buyHome();
      if (s.life.home && !s.life.pending && s.life.m - s.life.home.boughtM > 36) s.sellHome();
      s.advance();
      if (s.life.pending) s.decide(defaultChoice(s.life.pending, s.life));
    }
    expect(s.life.homeMoves.map((x) => x.kind)).toEqual(["buy", "sell"]);
    expect(replay(s.setup, s.decisions, E).history).toEqual(s.life.history);
  });
  it("never produces NaN or absurd numbers for any start year, situation and plan", () => {
    const plans: Policy[] = [stocky, { saveRate: 0.3, bondShare: 0, stockShare: 1, lifestyle: 0 }, { saveRate: 0.05, bondShare: 0.75, stockShare: 0.25, lifestyle: 2 }];
    for (const y of START_YEARS) {
      for (const arch of Object.keys(ARCHETYPES)) {
        for (const p of plans) {
          const s = new Session(setup({ startYear: y, arch: arch as Setup["arch"], seed: y * 31 + 5, horizonYears: 15 }), E);
          s.setPolicy(p);
          play(s, true);
          const L = s.life;
          for (const x of L.history) for (const v of [x.net, x.real, x.cash, x.stocks, x.bonds, x.equity, x.wb]) expect(Number.isFinite(v)).toBe(true);
          expect(Math.abs(netWorth(L))).toBeLessThan(5_000_000);
          const sc = score(L);
          expect(sc.total).toBeGreaterThanOrEqual(0);
          expect(sc.total).toBeLessThanOrEqual(100);
        }
      }
    }
  });
  it("the default calm plan is unchanged by the new options: no stocks, no home", () => {
    const L = autopilot(setup(), E);
    expect(L.stocks).toBe(0);
    expect(L.home).toBeNull();
  });
  it("investing in stocks through the 2008 crash really did lose money for someone who started in 2005", () => {
    const s = new Session(setup({ startYear: 2005, arch: "health", seed: 3, horizonYears: 6 }), E);
    s.setPolicy({ saveRate: 0.3, bondShare: 0, stockShare: 1, lifestyle: 0 });
    let g = 0;
    let peakStocks = 0;
    while (!s.life.over && g++ < 3000) {
      s.advance();
      if (s.life.pending) s.decide(defaultChoice(s.life.pending, s.life));
      peakStocks = Math.max(peakStocks, s.life.stocks);
    }
    const trough = s.life.history.find((x) => x.m === E.monthIndex("2009-03"))!;
    expect(trough.stocks).toBeLessThan(peakStocks * 0.85);
    expect(marketDrawdown(s.life, E)!.drop).toBeGreaterThan(0.4);
  });
  it("a buyer at the 2006 top is down about a fifth by 2012, in FHFA's purchase-only index", () => {
    const buy = homeValueAt(E, E.monthIndex("2006-07"));
    const later = homeValueAt(E, E.monthIndex("2012-02"));
    expect(later / buy).toBeLessThan(0.85);
    expect(later / buy).toBeGreaterThan(0.75);
  });
});

describe("links with the new actions", () => {
  it("old links without a stock share still open, with no stocks", () => {
    const text = btoa(JSON.stringify([1, 5, 2000, "office", 15, [[0, 0, 0.1, 0.5, 1]]])).replace(/=+$/, "");
    const d = decodeRun(text)!;
    expect((d.decisions[0] as { p: Policy }).p).toEqual({ saveRate: 0.1, bondShare: 0.5, stockShare: 0, lifestyle: 1 });
  });
  it("round-trips a home purchase and sale, including the after-event flag", () => {
    const log = { v: 1 as const, setup: setup(), decisions: [{ m: 40, t: "home" as const, a: "buy" as const, post: true as const }, { m: 90, t: "home" as const, a: "sell" as const }] };
    expect(decodeRun(encodeRun(log))).toEqual(log);
  });
  it("rejects a bad home action and clamps a tampered stock share", () => {
    expect(decodeRun(btoa(JSON.stringify([1, 5, 2000, "office", 15, [[3, 2, 7]]])))).toBeNull();
    const d = decodeRun(btoa(JSON.stringify([1, 5, 2000, "office", 15, [[0, 0, 0.2, 0.9, 1, 9]]])).replace(/=+$/, ""))!;
    const p = (d.decisions[0] as { p: Policy }).p;
    expect(p.stockShare).toBe(1);
    expect(p.stockShare + p.bondShare).toBeLessThanOrEqual(1);
    expect(decodeRun(btoa(JSON.stringify([1, 5, 2000, "office", 15, [[0, 0, 0.2, 0.9, 1, "x"]]])))).toBeNull();
  });
});

describe("headlines from the markets", () => {
  it("flags the real 2008 stock slide, the home-price fall and mortgage rates passing 7% in 2023", () => {
    const seen = (from: string, to: string, re: RegExp) => {
      for (let m = E.monthIndex(from); m <= E.monthIndex(to); m++) if (headline(E, m)?.text.match(re)) return true;
      return false;
    };
    expect(seen("2008-01", "2008-12", /Stocks are down 20%/)).toBe(true);
    expect(seen("2023-01", "2023-12", /Mortgage rates pass 7%/)).toBe(true);
    expect(seen("1998-03", "1999-02", /Mortgage rates pass 7%/)).toBe(false); // already announced a year earlier
    expect(seen("2007-01", "2008-12", /Home prices are now lower/)).toBe(true);
  });
});

describe("scoring", () => {
  it("wealth reaches its maximum at three times starting salary", () => {
    const L = autopilot(setup(), E);
    L.history[L.history.length - 1].real = 3 * L.startSalary;
    L.over = null;
    expect(score(L).wealth).toBeCloseTo(50, 5);
    L.history[L.history.length - 1].real = 6 * L.startSalary;
    expect(score(L).wealth).toBeCloseTo(50, 5);
  });
});

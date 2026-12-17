import { describe, expect, it } from "vitest";
import { worldEcon as E } from "../src/life/econ";
import type { Econ } from "../src/life/econ";
import { advance, autopilot, decide, init, replay, Session, setPolicy } from "../src/life/engine";
import { layoffChance, hireChance, rollEvent, defaultChoice, describeEvent } from "../src/life/events";
import { headline } from "../src/life/headlines";
import { decodeRun, encodeRun } from "../src/life/runlog";
import { CH, rand } from "../src/life/rng";
import { explain, score } from "../src/life/review";
import { ARCHETYPES, START_YEARS } from "../src/life/rules";
import type { Archetype, Life, Setup } from "../src/life/types";

const setup = (o: Partial<Setup> = {}): Setup => ({ seed: 12345, startYear: 2000, arch: "office", horizonYears: 15, ...o });

/** a flat, synthetic economy for isolating one rule at a time */
function flat(o: { ur?: number; ff?: number; infl?: number } = {}): Econ {
  const n = 200;
  const infl = o.infl ?? 0;
  return {
    months: Array.from({ length: n }, (_, i) => `${1990 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`),
    lastIndex: n - 1,
    refIndex: 120,
    monthIndex: (iso) => (Number(iso.slice(0, 4)) - 1990) * 12 + Number(iso.slice(5, 7) || 1) - 1,
    cpi: (i) => 100 * (1 + infl / 1200) ** i,
    inflation: () => infl,
    unrate: () => o.ur ?? 5,
    claimsPct: () => 0.5,
    fedfunds: () => o.ff ?? 3,
    spread: () => 1,
    recession: () => 0,
  };
}

function playAuto(L: Life, e: Econ) {
  let g = 0;
  while (!L.over && g++ < 5000) {
    advance(L, e);
    if (L.pending) decide(L, e, defaultChoice(L.pending, L));
  }
  return L;
}

describe("dice", () => {
  it("are pure, in range, and differ by month and channel", () => {
    expect(rand(7, 10, CH.CAR)).toBe(rand(7, 10, CH.CAR));
    expect(rand(7, 10, CH.CAR)).not.toBe(rand(7, 11, CH.CAR));
    expect(rand(7, 10, CH.CAR)).not.toBe(rand(7, 10, CH.MEDICAL));
    expect(rand(7, 10, CH.CAR)).not.toBe(rand(8, 10, CH.CAR));
    let sum = 0;
    for (let m = 0; m < 5000; m++) {
      const r = rand(99, m, CH.LAYOFF);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
      sum += r;
    }
    expect(sum / 5000).toBeGreaterThan(0.47);
    expect(sum / 5000).toBeLessThan(0.53);
  });
});

describe("rules driven by the data", () => {
  it("layoffs get likelier as unemployment rises and fall for steadier work", () => {
    const L = init(setup(), E);
    const low = layoffChance(L, flat({ ur: 4 }), 100);
    const high = layoffChance(L, flat({ ur: 10 }), 100);
    expect(high).toBeGreaterThan(low * 2);
    const trades = init(setup({ arch: "trades" }), E);
    const health = init(setup({ arch: "health" }), E);
    expect(layoffChance(trades, flat(), 100)).toBeGreaterThan(layoffChance(health, flat(), 100));
    expect(layoffChance(L, flat({ ur: 40 }), 100)).toBeLessThanOrEqual(0.06);
  });

  it("finding work takes longer when unemployment is high", () => {
    expect(hireChance(flat({ ur: 4 }), 100)).toBeGreaterThan(hireChance(flat({ ur: 10 }), 100));
    expect(hireChance(flat({ ur: 14.8 }), 100)).toBeGreaterThanOrEqual(0.08);
  });

  it("the real recession months carry more layoff risk than the boom months", () => {
    const L = init(setup(), E);
    const apr2020 = layoffChance(L, E, E.monthIndex("2020-04"));
    const jun2019 = layoffChance(L, E, E.monthIndex("2019-06"));
    expect(apr2020).toBeGreaterThan(jun2019 * 4);
  });

  it("prices follow CPI: the same life costs more where prices are higher", () => {
    const a = init(setup({ startYear: 1990 }), E);
    const b = init(setup({ startYear: 2008 }), E);
    expect(b.startSalary).toBeGreaterThan(a.startSalary * 1.5);
  });
});

describe("determinism", () => {
  it("the same setup and decisions give the same life, twice", () => {
    const a = replay(setup(), [], E);
    const b = replay(setup(), [], E);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("the dice do not depend on what the player does", () => {
    // different plans, same seed: the same months get the same events
    const calm = replay(setup(), [], E);
    const spender = replay(setup(), [{ m: calm.startM, t: "policy", p: { saveRate: 0, bondShare: 0, lifestyle: 2 } }], E);
    const kinds = (L: Life, m1: number) => L.events.filter((x) => x.m <= m1).map((x) => `${x.m}:${x.kind}`);
    const cut = Math.min(calm.history.length, spender.history.length) - 1 + calm.startM;
    // layoffs and reviews depend on having a job, so compare the money events, which never do
    const money = (L: Life) => kinds(L, cut).filter((s) => /car|medical|family|windfall/.test(s));
    expect(money(spender).length).toBeGreaterThan(0);
    // a person who is unemployed at some point cannot be laid off again, but bills still land: subset check
    const a = new Set(money(calm));
    const b = new Set(money(spender));
    const overlap = [...a].filter((x) => b.has(x)).length;
    expect(overlap / Math.min(a.size, b.size)).toBeGreaterThan(0.95);
  });

  it("a live session replays exactly from its log, including a link round trip", () => {
    const s = new Session(setup({ seed: 777, startYear: 1995, arch: "trades" }), E);
    let steps = 0;
    while (!s.life.over && steps++ < 5000) {
      if (steps === 20) s.setPolicy({ saveRate: 0.25, bondShare: 1, lifestyle: 0 });
      if (steps === 90) s.setPolicy({ saveRate: 0.05, bondShare: 0, lifestyle: 2 });
      s.advance();
      if (s.life.pending) s.decide((s.life.pending.m + s.life.pending.kind.length) % 2); // a made-up player
    }
    const link = encodeRun(s.log);
    const back = decodeRun(link)!;
    expect(back).not.toBeNull();
    const again = replay(back.setup, back.decisions, E);
    expect(JSON.stringify(again)).toBe(JSON.stringify(s.life));
    expect(link.length).toBeLessThan(3000);
  });
});

describe("money", () => {
  it("never produces NaN or absurd values for any start year and starting situation", () => {
    for (const y of START_YEARS)
      for (const arch of Object.keys(ARCHETYPES) as Archetype[]) {
        const L = autopilot(setup({ startYear: y, arch, seed: y * 31 + 7, horizonYears: 0 }), E);
        expect(L.over, `${y} ${arch}`).not.toBeNull();
        expect(L.history.length).toBeGreaterThan(0);
        for (const h of L.history) {
          for (const v of [h.net, h.real, h.wb, h.cash, h.interest, h.cover]) expect(Number.isFinite(v), `${y} ${arch} m${h.m}`).toBe(true);
          expect(h.wb).toBeGreaterThanOrEqual(0);
          expect(h.wb).toBeLessThanOrEqual(100);
        }
        const s = score(L);
        expect(s.total).toBeGreaterThanOrEqual(0);
        expect(s.total).toBeLessThanOrEqual(100);
      }
  });

  it("a steady saver with no shocks in a calm economy builds real wealth", () => {
    const e = flat({ ur: 4, ff: 3 });
    const L = init({ seed: 1, startYear: 1995, arch: "office", horizonYears: 10 }, e);
    // no events: force dice to miss by playing on an economy with zero layoff hazard is not possible, so just check the trend
    setPolicy(L, { saveRate: 0.2, bondShare: 0.5, lifestyle: 0 });
    playAuto(L, e);
    const first = L.history[0].real;
    const last = L.history[L.history.length - 1].real;
    expect(last).toBeGreaterThan(first);
  });

  it("spending more than you earn with no cushion ends in bankruptcy", () => {
    const e = flat({ ur: 4, ff: 3 });
    const L = init({ seed: 5, startYear: 1995, arch: "trades", horizonYears: 10 }, e);
    L.cash = 0;
    L.job = null; // never finds work: the low-pay hire chance is forced to zero by retraining forever
    L.lastSalary = 1; // so almost no income
    L.retrainLeft = 9999;
    L.layoffM = 0;
    L.benefitsLeft = 0;
    setPolicy(L, { saveRate: 0, bondShare: 0, lifestyle: 2 });
    playAuto(L, e);
    expect(L.over).toBe("bankrupt");
    expect(score(L).total).toBeLessThanOrEqual(20);
    expect(explain(L, e).length).toBeGreaterThan(0);
  });

  it("the card is used before the account goes negative, and cash above a month of bills pays it down", () => {
    const e = flat();
    const L = init(setup({ startYear: 1995, horizonYears: 5 }), e);
    L.cash = 0;
    L.card = 500;
    advance(L, e);
    if (L.pending) decide(L, e, defaultChoice(L.pending, L));
    advance(L, e);
    expect(L.card).toBeLessThan(500 + 50); // interest is small; income covers the budget
    expect(L.cash).toBeGreaterThanOrEqual(0);
  });

  it("retraining costs money now and lifts pay later; a quick job pays less", () => {
    const e = flat({ ur: 5 });
    const pending = (L: Life) => ({ kind: "layoff" as const, m: L.m, amount: 0, raise: 0 });
    const run = (c: number) => {
      const L = init(setup({ startYear: 1995, horizonYears: 10 }), e);
      L.m = L.startM + 3;
      const p = pending(L);
      L.pending = p;
      const before = L.cash;
      decide(L, e, c);
      return { L, spent: before - L.cash };
    };
    expect(run(2).spent).toBeGreaterThan(0);
    expect(run(0).spent).toBe(0);
    expect(run(2).L.retrainLeft).toBe(3);
    expect(run(0).L.job).toBeNull();
    expect(run(0).L.searchMode).toBe("quick");
  });
});

describe("events and text", () => {
  it("every event kind has a title and options, with at least two choices", () => {
    const L = init(setup(), E);
    for (const kind of ["layoff", "review", "car", "medical", "family", "windfall"] as const) {
      const t = describeEvent({ kind, m: L.startM + 5, amount: 1500, raise: 0.03 }, L, E);
      expect(t.title.length).toBeGreaterThan(3);
      expect(t.options.length).toBeGreaterThanOrEqual(2);
      expect(`${t.body} ${t.options.map((o) => o.detail).join(" ")}`).not.toMatch(/NaN|undefined/);
    }
  });

  it("rolling twice for the same month gives the same answer", () => {
    const L = init(setup(), E);
    for (let m = L.startM; m < L.startM + 120; m++) expect(JSON.stringify(rollEvent(L, E, m))).toBe(JSON.stringify(rollEvent(L, E, m)));
  });

  it("an annual review comes every twelfth month, with a raise that is zero-merit during a recession", () => {
    const L = init(setup({ startYear: 2007 }), E);
    const m = L.startM + 11; // Dec 2007
    const p = rollEvent(L, E, m);
    expect(p?.kind === "review" || p?.kind === "layoff").toBe(true);
    const m2 = E.monthIndex("2009-01") - 1;
    L.startM = m2 - 11; // pretend the review lands in Dec 2008, inside the recession
    const q = rollEvent(L, E, m2);
    if (q?.kind === "review") expect(q.raise).toBeLessThanOrEqual((Math.max(0, E.inflation(m2)) * 0.6) / 100 + 1e-9);
  });
});

describe("links", () => {
  it("round trip", () => {
    const log = { v: 1 as const, setup: setup(), decisions: [{ m: 120, t: "policy" as const, p: { saveRate: 0.2, bondShare: 0.5, stockShare: 0.25, lifestyle: 2 as const } }, { m: 130, t: "choice" as const, c: 2 }] };
    expect(decodeRun(encodeRun(log))).toEqual(log);
  });

  it("rejects garbage, out-of-range values and nonsense without throwing", () => {
    for (const bad of ["", "not base64!!", "e30", btoa("[1]"), btoa(JSON.stringify([1, -5, 2000, "office", 15, []])), btoa(JSON.stringify([1, 5, 1850, "office", 15, []])), btoa(JSON.stringify([1, 5, 2000, "king", 15, []])), btoa(JSON.stringify([1, 5, 2000, "office", 15, [[1, 1, 9]]]))]) {
      expect(decodeRun(bad)).toBeNull();
    }
  });

  it("clamps a tampered policy instead of trusting it", () => {
    const text = btoa(JSON.stringify([1, 5, 2000, "office", 15, [[0, 0, 99, -4, 7]]])).replace(/=+$/, "");
    const d = decodeRun(text)!;
    const p = (d.decisions[0] as { p: { saveRate: number; bondShare: number; lifestyle: number } }).p;
    expect(p.saveRate).toBe(0.3);
    expect(p.bondShare).toBe(0);
    expect(p.lifestyle).toBe(1);
  });
});

describe("headlines", () => {
  it("mark the real recession starts and ends", () => {
    expect(headline(E, E.monthIndex("2008-01"))?.text).toMatch(/recession begins/i);
    expect(headline(E, E.monthIndex("2009-07"))?.text).toMatch(/over/i);
  });
});

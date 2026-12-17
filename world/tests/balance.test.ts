import { it } from "vitest";
import { worldEcon as E } from "../src/life/econ";
import { advance, decide, init, setPolicy, clampPolicy } from "../src/life/engine";
import { defaultChoice } from "../src/life/events";
import { buyHome, homeQuote } from "../src/life/home";
import { score } from "../src/life/review";
import { ARCHETYPES, START_YEARS } from "../src/life/rules";
import type { Policy } from "../src/life/types";

type Strat = { name: string; p: Policy; buy: boolean };
const P = (saveRate: number, stockShare: number, bondShare: number, lifestyle: 0 | 1 | 2): Policy => ({ saveRate, stockShare, bondShare, lifestyle });
const STRATS: Strat[] = [
  { name: "default (10% save, half bonds)", p: P(0.1, 0, 0.5, 1), buy: false },
  { name: "frugal 20% half stocks", p: P(0.2, 0.5, 0.25, 0), buy: false },
  { name: "frugal 10% half stocks", p: P(0.1, 0.5, 0.25, 0), buy: false },
  { name: "standard 10% half stocks", p: P(0.1, 0.5, 0.25, 1), buy: false },
  { name: "standard 15% half stocks", p: P(0.15, 0.5, 0.25, 1), buy: false },
  { name: "comfortable 5% half stocks", p: P(0.05, 0.5, 0.25, 2), buy: false },
  { name: "comfortable 10% half stocks", p: P(0.1, 0.5, 0.25, 2), buy: false },
  { name: "standard 10% stocks + buy home", p: P(0.1, 0.5, 0.25, 1), buy: true },
  { name: "frugal 15% stocks + buy home", p: P(0.15, 0.5, 0.25, 0), buy: true },
];
function run(s: Strat, y: number, arch: string, seed: number) {
  const L = init({ seed, startYear: y, arch: arch as any, horizonYears: 15 }, E);
  setPolicy(L, s.p);
  let bought = false, g = 0;
  while (!L.over && g++ < 5000) {
    if (s.buy && !L.home && !bought && !L.pending && homeQuote(L, E)?.reason === null) { buyHome(L, E); bought = true; }
    advance(L, E);
    if (L.pending) decide(L, E, defaultChoice(L.pending, L));
  }
  return { sc: score(L), L, bought };
}
it.skipIf(!process.env.BALANCE)("balance", () => {
  const out: string[] = [];
  const bands: [string, number[]][] = [["all", START_YEARS], ["1990-94", [1990,1991,1992,1993,1994]], ["1995-99", [1995,1996,1997,1998,1999]], ["2000-04", [2000,2001,2002,2003,2004]], ["2005-08", [2005,2006,2007,2008]]];
  for (const arch of Object.keys(ARCHETYPES)) {
    out.push(`== ${arch}`);
    for (const [bn, ys] of bands) {
      const row: string[] = [];
      for (const s of STRATS) {
        let tot = 0, n = 0, bk = 0, bought = 0;
        for (const y of ys) for (let k = 1; k <= 8; k++) { const r = run(s, y, arch, k * 7919 + y); tot += r.sc.total; n++; if (r.L.over === "bankrupt") bk++; if (r.bought) bought++; }
        row.push(`${(tot / n).toFixed(0)}${bk ? `(${Math.round(100*bk/n)}%bk)` : ""}${s.buy ? `[${Math.round(100*bought/n)}%]` : ""}`);
      }
      out.push(`${bn.padEnd(8)} ${row.join("  ")}`);
    }
  }
  console.log(STRATS.map((s, i) => `${i}: ${s.name}`).join("\n") + "\n" + out.join("\n"));
});

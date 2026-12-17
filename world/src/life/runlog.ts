import { clampPolicy } from "./engine";
import { ARCHETYPES, HORIZONS, START_YEARS } from "./rules";
import type { Decision, RunLog } from "./types";

const b64 = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => atob(s.replace(/-/g, "+").replace(/_/g, "/"));

/** Compact JSON, then base64url, so a whole run fits in a link. */
export function encodeRun(log: RunLog): string {
  const d = log.decisions.map((x) =>
    x.t === "policy" ? [x.m, 0, x.p.saveRate, x.p.bondShare, x.p.lifestyle, x.p.stockShare, x.post ? 1 : 0] : x.t === "choice" ? [x.m, 1, x.c] : [x.m, 2, x.a === "buy" ? 0 : 1, x.post ? 1 : 0],
  );
  const s = log.setup;
  return b64(JSON.stringify([1, s.seed, s.startYear, s.arch, s.horizonYears, d]));
}

/** Returns null for anything that is not a valid, in-range run. Never throws. */
export function decodeRun(text: string): RunLog | null {
  try {
    const a = JSON.parse(unb64(text.trim()));
    if (!Array.isArray(a) || a[0] !== 1 || a.length !== 6) return null;
    const [, seed, startYear, arch, horizon, raw] = a;
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
    if (!START_YEARS.includes(startYear)) return null;
    if (!(arch in ARCHETYPES)) return null;
    if (!(HORIZONS as readonly number[]).includes(horizon)) return null;
    if (!Array.isArray(raw) || raw.length > 5000) return null;
    const decisions: Decision[] = [];
    for (const r of raw) {
      if (!Array.isArray(r) || !Number.isInteger(r[0]) || r[0] < 0) return null;
      if (r[1] === 0) {
        if (![2, 3, 4].every((i) => typeof r[i] === "number" && Number.isFinite(r[i]))) return null;
        const stock = r[5] === undefined ? 0 : r[5];
        if (typeof stock !== "number" || !Number.isFinite(stock)) return null;
        decisions.push({ m: r[0], t: "policy", p: clampPolicy({ saveRate: r[2], bondShare: r[3], stockShare: stock, lifestyle: r[4] }), ...(r[6] === 1 ? { post: true as const } : {}) });
      } else if (r[1] === 2) {
        if (r[2] !== 0 && r[2] !== 1) return null;
        decisions.push({ m: r[0], t: "home", a: r[2] === 0 ? "buy" : "sell", ...(r[3] === 1 ? { post: true as const } : {}) });
      } else if (r[1] === 1) {
        if (!Number.isInteger(r[2]) || r[2] < 0 || r[2] > 2) return null;
        decisions.push({ m: r[0], t: "choice", c: r[2] });
      } else return null;
    }
    return { v: 1, setup: { seed, startYear, arch, horizonYears: horizon }, decisions };
  } catch {
    return null;
  }
}

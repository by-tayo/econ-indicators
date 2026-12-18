import { describe, expect, it } from "vitest";
import { lastIndex, monthIndex, world } from "../src/data";
import { CHAPTERS, renderCaption } from "../src/story";

const S = world.series;
const at = (id: string, m: string) => S[id].value[monthIndex(m)];
const yoyAt = (id: string, m: string) => S[id].yoy[monthIndex(m)];
const monthsBetween = (a: string, b: string) => monthIndex(b) - monthIndex(a);
const argExtreme = (id: string, from: string, to: string, kind: "max" | "min", key: "value" | "yoy" = "value") => {
  let best = -1;
  for (let i = monthIndex(from); i <= monthIndex(to); i++) {
    const v = S[id][key][i];
    if (v === null) continue;
    if (best < 0 || (kind === "max" ? v > (S[id][key][best] as number) : v < (S[id][key][best] as number))) best = i;
  }
  return world.months[best].slice(0, 7);
};
const recession = (year: number) => world.recessions.find((r) => r.start.startsWith(String(year)))!;

describe("story structure", () => {
  it("every beat points at a real, fully published month", () => {
    for (const c of CHAPTERS)
      for (const b of c.beats) {
        const i = monthIndex(b.month);
        expect(i, `${c.id} ${b.month}`).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThanOrEqual(lastIndex);
        if (b.select) expect(S[b.select], b.select).toBeDefined();
      }
  });

  it("every caption token resolves to a real number", () => {
    for (const c of CHAPTERS)
      for (const b of c.beats) {
        const text = renderCaption(b.text, b.month);
        expect(text, `${c.id} ${b.month}`).not.toMatch(/\{|\?|n\/a|No reading|NaN|undefined/);
      }
  });

  it("the story ends on the latest complete month", () => {
    const last = CHAPTERS[CHAPTERS.length - 1].beats.at(-1)!;
    expect(last.month).toBe(world.meta.latest_complete_month.slice(0, 7));
  });
});

// These pin every factual claim in the captions to the data. If a data refresh changes a peak or a date,
// the matching test fails and the caption must be rewritten before the app can build.
describe("story claims match the data", () => {
  it("2001: spread negative in Jul 2000, recession starts 9 months later, unemployment peaks Jun 2003", () => {
    expect(at("T10Y3M", "2000-07")!).toBeLessThan(0);
    expect(recession(2001).start.slice(0, 7)).toBe("2001-04");
    expect(monthsBetween("2000-07", "2001-04")).toBe(9);
    expect(recession(2001).end.slice(0, 7)).toBe("2001-11");
    expect(argExtreme("UNRATE", "2001-04", "2004-12", "max")).toBe("2003-06");
  });

  it("housing bust: starts peak Jan 2006 and bottom Apr 2009 (all-time in the data)", () => {
    expect(argExtreme("HOUST", "1990-01", "2026-09", "max")).toBe("2006-01");
    expect(argExtreme("HOUST", "1990-01", "2026-09", "min")).toBe("2009-04");
  });

  it("housing bust: spread negative Aug 2006, recession starts 17 months later, ends Jun 2009, unemployment peaks Oct 2009", () => {
    expect(at("T10Y3M", "2006-08")!).toBeLessThan(0);
    expect(recession(2008).start.slice(0, 7)).toBe("2008-01");
    expect(monthsBetween("2006-08", "2008-01")).toBe(17);
    expect(recession(2008).end.slice(0, 7)).toBe("2009-06");
    expect(argExtreme("UNRATE", "2008-01", "2011-12", "max")).toBe("2009-10");
  });

  it("2020: two-month recession; unemployment, claims and the GDP trough all land in Apr 2020", () => {
    const r = recession(2020);
    expect(r.start.slice(0, 7)).toBe("2020-03");
    expect(r.end.slice(0, 7)).toBe("2020-04");
    expect(argExtreme("UNRATE", "1990-01", "2026-09", "max")).toBe("2020-04");
    expect(argExtreme("ICSA", "1990-01", "2026-09", "max")).toBe("2020-04");
    expect(argExtreme("GDPC1", "2019-01", "2021-12", "min")).toBe("2020-04");
  });

  it("inflation chapter: CPI inflation peaks Jun 2022 (highest in the data); spending grew about 9.6% in current dollars", () => {
    expect(argExtreme("CPIAUCSL", "1990-01", "2026-09", "max", "yoy")).toBe("2022-06");
    expect(yoyAt("CPIAUCSL", "2022-06")!).toBeGreaterThan(8.9);
    expect(yoyAt("PCE", "2022-06")!).toBeGreaterThan(9.5);
    expect(yoyAt("PCE", "2022-06")!).toBeLessThan(9.6);
  });

  it("inflation chapter: deepest monthly spread is May 2023; fed funds is at the cycle top in Aug 2024; no recession dated after 2020", () => {
    expect(argExtreme("T10Y3M", "1990-01", "2026-09", "min")).toBe("2023-05");
    // the rate sits on a plateau, so several months tie for the top: check the value, not the month
    const top = Math.max(...S.FEDFUNDS.value.slice(monthIndex("2022-01"), lastIndex + 1).map((v) => v ?? -Infinity));
    expect(at("FEDFUNDS", "2024-08")).toBe(top);
    expect(world.recessions.filter((r) => r.start > "2020-12")).toHaveLength(0);
  });
});

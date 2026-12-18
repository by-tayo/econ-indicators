import { describe, expect, it } from "vitest";
import { DRIVES_FROM_YOY, findAnalogs, formatDriver, formatValue, lastIndex, monthIndex, quantileRaw, readAt, readDriver, world } from "../src/data";

const IDS = Object.keys(world.series);

describe("economy.json shape", () => {
  it("has ten series and every array matches the month count", () => {
    expect(IDS).toHaveLength(10);
    const n = world.meta.month_count;
    expect(world.months).toHaveLength(n);
    expect(world.recession).toHaveLength(n);
    for (const id of IDS) {
      const s = world.series[id];
      for (const k of ["value", "pct", "yoy", "ypct"] as const) expect(s[k], `${id}.${k}`).toHaveLength(n);
      expect(s.status, `${id}.status`).toHaveLength(n);
      expect(s.fred_url).toBe(`https://fred.stlouisfed.org/series/${id}`);
    }
  });

  it("never stores NaN or out-of-range percentiles", () => {
    for (const id of IDS) {
      const s = world.series[id];
      for (const p of [...s.pct, ...s.ypct]) if (p !== null) expect(p >= 0 && p <= 1).toBe(true);
      for (const v of [...s.value, ...s.yoy]) if (v !== null) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it("status codes agree with missing values", () => {
    for (const id of IDS) {
      const s = world.series[id];
      s.value.forEach((v, i) => expect(v === null).toBe(s.status[i] === "m"));
    }
  });

  it("opens on the latest month where every monthly series has a reading", () => {
    expect(world.months[lastIndex]).toBe(world.meta.latest_complete_month);
    for (const id of IDS) if (world.series[id].frequency === "Monthly") expect(world.series[id].value[lastIndex]).not.toBeNull();
  });
});

describe("readers", () => {
  it("readAt reports a ghost for a month with no reading and points at the last real one", () => {
    const afterLast = world.months.length - 1; // the trailing month is not published for monthly series
    const r = readAt("UNRATE", afterLast);
    if (world.series.UNRATE.value[afterLast] === null) {
      expect(r.ghost).toBe(true);
      expect(r.value).toBeNull();
      expect(r.asOf).toBe(world.months[lastIndex]);
    }
  });

  it("readDriver uses year-over-year for CPI and the value for everything else", () => {
    const i = monthIndex("2022-06");
    expect(DRIVES_FROM_YOY.has("CPIAUCSL")).toBe(true);
    expect(readDriver("CPIAUCSL", i).raw).toBe(world.series.CPIAUCSL.yoy[i]);
    expect(readDriver("UNRATE", i).raw).toBe(world.series.UNRATE.value[i]);
  });

  it("readDriver never invents a value in the first year of CPI", () => {
    const d = readDriver("CPIAUCSL", 3); // no year-over-year yet
    expect(d.ghost).toBe(true);
    expect(d.asOf).toBeNull();
  });

  it("quantileRaw is monotonic and spans the history", () => {
    for (const id of IDS) {
      let prev = -Infinity;
      for (let p = 0; p <= 1.0001; p += 0.05) {
        const q = quantileRaw(id, p);
        expect(q).toBeGreaterThanOrEqual(prev);
        prev = q;
      }
    }
    expect(quantileRaw("UNRATE", 1)).toBe(14.8);
    expect(quantileRaw("UNRATE", 0)).toBe(3.4);
  });

  it("findAnalogs ranks the source month first when the dials come from it", () => {
    const i = monthIndex("2009-04");
    const dials: Record<string, number> = {};
    for (const id of IDS) dials[id] = readDriver(id, i).pct;
    const [best, ...rest] = findAnalogs(dials, 3);
    expect(best.month).toBe("2009-04-01");
    expect(best.distance).toBeCloseTo(0, 6);
    for (const a of rest) expect(Math.abs(monthIndex(a.month) - i)).toBeGreaterThanOrEqual(18);
  });
});

describe("formatting", () => {
  it("uses units a reader can check", () => {
    expect(formatValue("UNRATE", 4.2)).toBe("4.2%");
    expect(formatValue("PAYEMS", 159044)).toBe("159.0 million jobs");
    expect(formatValue("ICSA", 4_663_250)).toBe("4.66 million claims / week");
    expect(formatValue("ICSA", 201_000)).toBe("201K claims / week");
    expect(formatValue("T10Y3M", -1.73)).toBe("-1.73 pts");
    expect(formatValue("UNRATE", null)).toBe("No reading");
  });
});

describe("the two series drawn from their year-over-year rate", () => {
  it("are CPI and consumer spending, each worded for what it is", () => {
    expect([...DRIVES_FROM_YOY].sort()).toEqual(["CPIAUCSL", "PCE"]);
    expect(formatDriver("CPIAUCSL", 2.34)).toBe("2.3% inflation");
    expect(formatDriver("PCE", 6.49)).toBe("6.5% spending growth");
    expect(formatValue("PCE", 22498.3)).toBe("22.5 trillion $ / yr");
  });
  it("PCE has a reading for every month the data covers up to the latest complete month", () => {
    const v = world.series.PCE.value;
    for (let i = 0; i <= lastIndex; i++) expect(v[i]).not.toBeNull();
  });
});

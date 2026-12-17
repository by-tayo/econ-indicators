import type { Econ } from "./econ";

export interface Headline {
  text: string;
  tone: "bad" | "good" | "info";
}

/** A one-line news item for notable months, from the real data. Does not change the game. */
export function headline(e: Econ, m: number): Headline | null {
  if (m < 13) return null;
  const rec = e.recession(m);
  const prev = e.recession(m - 1);
  if (rec === 1 && prev === 0) return { text: "A recession begins (dated later by NBER).", tone: "bad" };
  if (rec === 0 && prev === 1) return { text: "The recession is over.", tone: "good" };
  if (e.unrate(m) >= 8 && e.unrate(m - 1) < 8) return { text: `Unemployment passes 8% (${e.unrate(m).toFixed(1)}%).`, tone: "bad" };
  if (e.unrate(m) < 5 && e.unrate(m - 1) >= 5) return { text: `Unemployment falls below 5% (${e.unrate(m).toFixed(1)}%).`, tone: "good" };
  if (e.inflation(m) >= 5 && e.inflation(m - 1) < 5) return { text: `Inflation passes 5% (${e.inflation(m).toFixed(1)}%).`, tone: "bad" };
  const d = e.fedfunds(m) - e.fedfunds(m - 3);
  if (d >= 0.75) return { text: `The Fed has raised rates ${d.toFixed(2)} points in three months.`, tone: "info" };
  if (d <= -0.75) return { text: `The Fed has cut rates ${Math.abs(d).toFixed(2)} points in three months.`, tone: "info" };
  if (e.spread(m) < 0 && e.spread(m - 1) >= 0) return { text: "The yield curve inverts.", tone: "info" };
  const mk = e.markets;
  if (mk) {
    const high = (i: number) => {
      let h = 0;
      for (let k = Math.max(0, i - 12); k <= i; k++) h = Math.max(h, mk.sp(k));
      return h;
    };
    const down = (i: number) => 1 - mk.sp(i) / high(i);
    if (down(m) >= 0.2 && down(m - 1) < 0.2) return { text: "Stocks are down 20% from their 12-month high.", tone: "bad" };
    if (m >= 24 && mk.home(m) < mk.home(m - 12) && mk.home(m - 1) >= mk.home(m - 13)) return { text: "Home prices are now lower than a year ago.", tone: "bad" };
    const quiet = (() => {
      for (let k = Math.max(0, m - 12); k < m; k++) if (mk.mortgage(k) >= 7) return false;
      return true;
    })();
    if (mk.mortgage(m) >= 7 && quiet) return { text: `Mortgage rates pass 7% (${mk.mortgage(m).toFixed(2)}%).`, tone: "info" };
  }
  return null;
}

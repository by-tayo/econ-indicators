import { formatValue, monthIndex, readAt, world } from "./data";
import type { PresetKey } from "./camera";

export interface Beat {
  month: string; // YYYY-MM
  focus: PresetKey;
  select?: string;
  text: string;
}

export interface Chapter {
  id: string;
  title: string;
  blurb: string;
  beats: Beat[];
}

/**
 * Captions use tokens that are filled from the data for the beat's month, so no number is typed by hand:
 *   {v:ID}  the month's reading, formatted with its units
 *   {y:ID}  the month's year-over-year change, as a signed percent
 *   {p:ID}  the same change as a plain percent (for inflation)
 * Dates and lead times in the text were checked against the data when this was written.
 */
export const CHAPTERS: Chapter[] = [
  {
    id: "dotcom",
    title: "The 2001 recession",
    blurb: "A sagging bridge, a short recession, and unemployment that kept climbing.",
    beats: [
      {
        month: "2000-07",
        focus: "financial",
        select: "T10Y3M",
        text: "The 10-year minus 3-month spread averages {v:T10Y3M} this month, so the bridge sags below its usual arch. NBER would date a recession starting nine months later. The lead time varied a lot across recessions, so the signal says one may be coming, not when.",
      },
      {
        month: "2001-04",
        focus: "employment",
        select: "PAYEMS",
        text: "NBER dates the 2001 recession as starting this month, and the rain starts. Payrolls are {v:PAYEMS} and jobless claims average {v:ICSA}.",
      },
      {
        month: "2003-06",
        focus: "employment",
        select: "UNRATE",
        text: "The recession ended in November 2001, yet unemployment kept rising and peaks at {v:UNRATE} this month. Unemployment is a lagging indicator: the benches fill up after the rain stops.",
      },
    ],
  },
  {
    id: "housing",
    title: "The housing bust",
    blurb: "From the busiest building lots in the data to nearly empty ones.",
    beats: [
      {
        month: "2006-01",
        focus: "housing",
        select: "HOUST",
        text: "Housing starts peak at {v:HOUST}, the most in this data since 1990. Almost every lot has a crane. Starts measure construction activity, not prices.",
      },
      {
        month: "2006-08",
        focus: "financial",
        select: "T10Y3M",
        text: "The spread turns negative again, averaging {v:T10Y3M}. The 2008 recession would start 17 months later.",
      },
      {
        month: "2008-01",
        focus: "employment",
        select: "UNRATE",
        text: "NBER dates the Great Recession as starting this month. Unemployment is {v:UNRATE}.",
      },
      {
        month: "2009-04",
        focus: "housing",
        select: "HOUST",
        text: "Housing starts bottom out at {v:HOUST}, the lowest in the data. The lots sit empty.",
      },
      {
        month: "2009-10",
        focus: "employment",
        select: "UNRATE",
        text: "The recession ended in June 2009, but unemployment kept rising and peaks at {v:UNRATE} this month.",
      },
    ],
  },
  {
    id: "2020",
    title: "The 2020 shock",
    blurb: "The sharpest, shortest recession in the data.",
    beats: [
      {
        month: "2020-02",
        focus: "employment",
        select: "PAYEMS",
        text: "One month before the shutdown: payrolls are {v:PAYEMS} and unemployment is {v:UNRATE}.",
      },
      {
        month: "2020-04",
        focus: "employment",
        select: "ICSA",
        text: "Jobless claims average {v:ICSA} this month and unemployment reaches {v:UNRATE}, the highest in the data. This was a pandemic shutdown, not a build-up that an interest-rate signal could have predicted. The NBER recession lasts only two months.",
      },
      {
        month: "2020-04",
        focus: "output",
        select: "GDPC1",
        text: "Real GDP, held for the whole quarter, falls to {v:GDPC1}, and the output monument drops with it.",
      },
    ],
  },
  {
    id: "inflation",
    title: "Inflation and the long inversion",
    blurb: "Price boards run hot, then the deepest sag in the bridge.",
    beats: [
      {
        month: "2022-06",
        focus: "market",
        select: "CPIAUCSL",
        text: "Inflation reaches {p:CPIAUCSL} year over year, the highest in this data. Price boards glow red. Consumer spending runs at {v:PCE}, up {p:PCE} from a year earlier in current dollars, so much of that growth is higher prices.",
      },
      {
        month: "2023-05",
        focus: "financial",
        select: "T10Y3M",
        text: "The bridge is at its deepest sag: the spread averages {v:T10Y3M}, the lowest monthly average in the data. NBER has not dated a recession for this period in the data shown here.",
      },
      {
        month: "2024-08",
        focus: "financial",
        select: "FEDFUNDS",
        text: "The federal funds rate is {v:FEDFUNDS}, the top of the recent cycle, and the beacon on the central bank stands tall.",
      },
      {
        month: "2026-09",
        focus: "overview",
        text: "The latest complete month. Consumer spending is {v:PCE}, unemployment {v:UNRATE}, inflation {p:CPIAUCSL}, and the spread {v:T10Y3M}. This is a description of the past, not a forecast.",
      },
    ],
  },
];

export function renderCaption(text: string, month: string): string {
  const i = monthIndex(month);
  return text.replace(/\{([vyp]):([A-Z0-9]+)\}/g, (_m, kind: string, id: string) => {
    if (!world.series[id]) return "?";
    const r = readAt(id, i);
    if (kind === "v") return formatValue(id, r.value);
    if (r.yoy === null) return "n/a";
    return kind === "p" ? `${r.yoy.toFixed(1)}%` : `${r.yoy > 0 ? "+" : ""}${r.yoy.toFixed(1)}%`;
  });
}

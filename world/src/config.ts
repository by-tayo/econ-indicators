// What each indicator looks like in the city, in plain words. Shown in the inspect panel.

export interface IndicatorInfo {
  id: string;
  district: string;
  shows: string;
  caveat?: string;
}

export const INDICATORS: IndicatorInfo[] = [
  {
    id: "HOUST",
    district: "Housing",
    shows: "Cranes and rising frames on the building lots. More lots are under construction when housing starts are high compared with 1990 to today.",
    caveat: "Housing starts measure construction activity, not home prices or affordability. The lots are illustrative, not literal counts.",
  },
  {
    id: "PAYEMS",
    district: "Employment",
    shows: "Lit floors in the office tower. More floors glow when payrolls are high compared with the full history.",
  },
  {
    id: "ICSA",
    district: "Employment",
    shows: "The line outside the claims office. A longer line means more weekly jobless claims, averaged over the month.",
  },
  {
    id: "UNRATE",
    district: "Employment",
    shows: "People waiting on the benches outside the jobs center. Unemployment tends to keep rising after a recession ends.",
  },
  {
    id: "INDPRO",
    district: "Industrial",
    shows: "Factories: the belt runs faster, with more crates and thicker smoke, when industrial production is high compared with 1990 to today.",
  },
  {
    id: "CPIAUCSL",
    district: "Market square",
    shows: "Price boards and the thermometer follow the inflation rate (the year-over-year change in CPI), not the price level, which only rises. Teal is low inflation, red is high.",
    caveat: "The city is drawing the rate of change. The index level is shown below the headline number.",
  },
  {
    id: "PCE",
    district: "Market square",
    shows: "Awnings brighten and more shoppers walk, faster, when consumer spending is growing quickly compared with 1990 to today. When spending growth is slow the square is grey and quiet. The city draws the year-over-year growth rate, not the level, which mostly rises.",
    caveat: "Spending is in current dollars, so part of its growth is higher prices, not more goods bought. The first year of the data has no year-over-year rate, so the square is quiet through 1990.",
  },
  {
    id: "FEDFUNDS",
    district: "Financial",
    shows: "The beacon on top of the central bank stands as tall as the federal funds rate.",
  },
  {
    id: "T10Y3M",
    district: "Financial",
    shows: "The bridge arches up when the 10-year Treasury yields more than the 3-month, and sags in red when the spread is negative.",
    caveat: "Four recessions is too small a sample to prove that an inverted spread predicts anything. It is shown as a pattern in the data, not a forecast.",
  },
  {
    id: "GDPC1",
    district: "Output",
    shows: "The rings on the output monument. GDP is quarterly, so the stack changes once a quarter and holds between releases.",
  },
];

export const INFO: Record<string, IndicatorInfo> = Object.fromEntries(INDICATORS.map((i) => [i.id, i]));

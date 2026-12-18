# US Economic Indicators

A small data pipeline and a public dashboard that track ten US economic indicators from 1990 to today, with NBER recession periods shaded on the charts.

**Live dashboard:** https://public.tableau.com/app/profile/tania.ortiz/viz/USEconomicIndicatorsDashboard/USEconomicIndicators

*The dashboard was built from the earlier data set. It may still show consumer sentiment until it is refreshed from the current CSVs, which now carry consumer spending (PCE) in its place.*

The dashboard has three parts:

- **Trend:** one indicator over time with recessions shaded. A dropdown switches between all ten.
- **Yield spread:** the 10-year minus 3-month Treasury spread, with a zero line and recessions shaded.
- **Latest readings:** the most recent value and the change over the past year for every indicator.

## The Living Economy (3D world)

The same data also powers a browser-based 3D city in [`world/`](world/). Scrub a timeline from 1990 to today, take a guided story through four episodes, build a hypothetical city in the sandbox, or play the Time Machine. Click anything to see the real value, units, month and FRED source behind it.

![Explore mode: the city in September 2026, with the federal funds rate open in the inspect panel](world/docs/screenshots/explore-sept-2026.jpg)

**Time Machine** is a life simulation. You are 22, pick a start year from 1991 to 2008, and live your money month by month through the real economy: layoffs, medical bills and raises on seeded dice, with stocks, bonds and home prices that follow real market data.

![Time Machine: a run starting in January 1995](world/docs/screenshots/time-machine-start-1995.jpg)

![Time Machine event: "You have been laid off" in March 1995, with three choices and the real unemployment rate and benefit amount](world/docs/screenshots/time-machine-layoff-1995.jpg)

![Time Machine annual review in December 1995: back at work, card debt paid off, with a choice between the standard raise and asking for more](world/docs/screenshots/time-machine-annual-review-1995.jpg)

The city is an interpretation of the data, not a forecast and not a model of cause and effect. In the sandbox, every label says "hypothetical". The Time Machine's rules are game rules, each tagged in the code as real data or an assumption. Full details, controls, tests and limits are in [`world/README.md`](world/README.md). The Tableau dashboard and the pipeline are unchanged.

### What has been built so far

- **Data pipeline.** `fetch_data.py` pulls ten FRED series plus the NBER recession flag. Two series that need the publisher's permission to redistribute (consumer sentiment and the Case-Shiller home price index) were replaced with U.S. government data (consumer spending and the FHFA House Price Index). `fetch_markets.py` builds monthly S&P 500, 10-year Treasury yield, home price and mortgage rate data from public sources and refuses to write a file with gaps or bad values. `export_world.py` turns the CSVs into the file the game loads. Sources, checks and caveats are in `data/MARKETS_SOURCES.md`.
- **A 3D city from the data.** Ten indicators become buildings, crowds, a beacon and a bridge, with a timeline from 1990 to today. Four modes: Explore, Story (four guided episodes), Sandbox (hypothetical, labelled as such) and Time Machine. Optional generated sound, off by default.
- **Time Machine.** A life simulation on the real economy: pick a start year from 1991 to 2008, live your money month by month, and get a scored review. Layoffs, medical bills and raises come from seeded dice, so the same seed gives the same events whatever you decide. A run is its seed plus your decisions, so a copied link replays to the identical result.
- **Real markets and housing.** Stocks follow the S&P 500 with dividends, bonds lose value when yields rise, homes follow the FHFA House Price Index, and mortgages use the real rate for the month you buy. Spot checks against FRED and a second source are recorded in the data notes.
- **Honest by design.** Every number in the game is tagged as real data or as an assumption. Missing readings are shown as missing, never filled in. Hypothetical scenarios are labelled and are not forecasts.
- **Balance work.** Measured across many seeds and start years, and documented in `world/docs/VISION.md`, including where it is still lopsided.
- **Engineering quality.** Python and TypeScript tests (62 and 80 at the time of writing), type checking, and CI on every push. If WebGL is unavailable, the app falls back to an accessible table of the same readings. Heavy code loads on demand, graphics quality adapts to the device, and the production build runs from any folder.

### How it fits together

Python turns public data into CSVs, one more script packs them into a single JSON file, and the browser app reads that file. Nothing is fetched while you play, so every real-data number in the game can be traced back to a CSV row. Game rules are separate and are tagged as such in the code.

![Architecture: FRED and market data flow through Python scripts into CSVs, then into one JSON file that the browser app (3D city, panels and Time Machine engine) reads](world/docs/architecture.png)

- The Python side runs ahead of time. `export_world.py` builds the monthly grid with percentiles and a status for every reading (observed, averaged, held or missing).
- In the browser, `data.ts` and `store.ts` hold the shared data and timeline state. The 3D scene and the panels both read from them.
- The Time Machine engine in `life/` is plain TypeScript with no graphics code. A run is a seed plus a list of decisions, which is why it can be encoded in the URL and replayed to the same result.

## Headline numbers

From the data pulled on 2026-10-30. Changes are over the past year.

| Indicator | Latest | Change |
|---|---|---|
| Consumer spending (PCE), $ billions a year | 22,498.3 | +6.49% |
| Consumer prices (CPI) | 336.298 | +3.72% |
| Real GDP | 24,611.077 | +2.07% |
| Industrial production | 103.9506 | +2.25% |
| Nonfarm payrolls | 159,044 | +0.31% |
| Initial jobless claims | 194,000 | -12.2% |
| Housing starts | 1,221 | -7.43% |
| Unemployment rate | 4.2% | -0.2 points |
| Federal funds rate | 3.75% | -0.47 points |
| 10-year minus 3-month spread | +0.8 | +0.65 points |

- Output is growing (GDP +2.07%, industrial production +2.25%) while payroll growth is close to flat (+0.31%).
- Consumer spending is running at $22.5 trillion a year in current dollars, up 6.49% from a year earlier. That is nominal, so part of it is higher prices.
- The yield spread is positive again after the deepest inversion in the data (see below).

## What the data shows

These observations describe the past; they are not a forecast. Four NBER recessions fall inside the 1990 to 2026 window: Aug 1990 to Mar 1991, Apr to Nov 2001, Jan 2008 to Jun 2009, and Mar to Apr 2020.

1. **The yield spread was negative before the 2001 and 2008 recessions.** I measured it as the monthly average of the daily 10-year minus 3-month Treasury spread. It went below zero in Jul 2000 (the 2001 recession began 9 months later) and in Aug 2006 (the 2008 recession began 17 months later). The lead time varied a lot, so the signal says "a recession may be coming", not "when".

2. **The pattern is not clean.** The 1990 recession is outside what this data can judge, because the series starts in Jan 1990. The 2020 recession followed a short inversion in 2019, but a pandemic shutdown is not something an interest-rate spread predicts. The deepest inversion in the data (the monthly average was negative in 30 months between Nov 2022 and Aug 2025, as low as -1.73 points), has not been followed by an NBER-dated recession as of the latest data. NBER announces recession dates with a long delay, so that question stays open.

3. **Unemployment keeps rising after a recession ends.** In three of the four recessions the unemployment rate peaked well after the recession's last month: about 15 months later in 1991 to 1992 (7.8%), about 19 months later in 2001 to 2003 (6.3%), and about 4 months later in 2009 (10.0%). In 2020 it peaked within the recession itself, at 14.8% in April. Unemployment is a lagging indicator.

4. **Interest rates.** The federal funds rate peaked at 5.33% in 2023 to 2024 and stands at 3.75% in the latest data.

**Limits of this analysis.** Four recessions is a very small sample, so none of these patterns is statistically proven. The yield spread uses monthly averages of daily data. FRED revises some series, and the NBER recession flag is blank where FRED has no reading. This is descriptive work for a portfolio, not investment advice.

## What the pipeline does

`fetch_data.py` pulls public data from the FRED API (Federal Reserve Bank of St. Louis) and writes three tidy CSV files to `data/`, ready for Tableau.

| File | What it holds |
|---|---|
| `observations.csv` | One row per series per date: date, series_id, label, group, value, yoy, recession |
| `series_summary.csv` | One row per series: latest value, previous value, year-ago value, change over the year |
| `recessions.csv` | NBER recession start and end dates, used for shading |

### Indicators

| FRED series | Indicator | Group |
|---|---|---|
| UNRATE | Unemployment rate | Labor |
| PAYEMS | Nonfarm payrolls | Labor |
| ICSA | Initial jobless claims | Labor |
| CPIAUCSL | Consumer prices (CPI) | Prices |
| GDPC1 | Real GDP | Output |
| INDPRO | Industrial production | Output |
| FEDFUNDS | Federal funds rate | Rates |
| T10Y3M | 10-year minus 3-month Treasury | Rates |
| HOUST | Housing starts | Housing |
| PCE | Consumer spending (PCE) | Spending |

### How the numbers are calculated

- **Year over year (yoy):** for index and level series (CPI, GDP, payrolls and similar) it is the percent change from the same period a year earlier. For series that are already rates (unemployment, fed funds, the yield spread) it is the difference in percentage points.
- **Recession flag:** taken from the NBER recession indicator (USREC). It is left blank where FRED has no reading, rather than guessed.
- **Year-ago lookup:** each observation is matched to the reading closest to one year back, within 10 days. The match can fall a few days before or after that date, so monthly, weekly and daily series all work the same way. If no reading is that close, the change is left blank.

### Reliability

- **All-or-nothing writes:** if any series fails to download, no files are written. The three files are first written to temporary files and moved into place only once all of them are complete, so a write error leaves the existing files untouched.
- **Retries:** temporary errors and rate limits are retried with backoff.
- **No key leaks:** the API key is read from the environment and is never written to the output files or to error messages.
- **Tests:** 18 tests cover the year-over-year logic, the recession flag, the retry behavior, the error messages and the file writes. GitHub Actions runs them on every push and pull request.

## Run it yourself

You need Python 3 and a free FRED API key ([get one here](https://fred.stlouisfed.org/docs/api/api_key.html)).

```bash
git clone https://github.com/by-tayo/econ-indicators.git
cd econ-indicators
pip install -r requirements.txt
```

Put your key in a local `.env` file (it is listed in `.gitignore`, so it is never committed). Copy `.env.example` to `.env` and fill in the value:

```
FRED_API_KEY=your_key_here
```

Then run:

```bash
python fetch_data.py
```

Optional flags:

```bash
python fetch_data.py --start 2000-01-01     # first observation date (default 1990-01-01)
python fetch_data.py --out some/folder      # output folder (default data/)
```

Run the tests:

```bash
pytest
```

## Build the dashboard

1. Open Tableau Public and connect to `data/observations.csv`.
2. Add `data/series_summary.csv` as a second data source for the latest-readings table.
3. The `recession` column is 1 during an NBER recession. Plot it as gray bars on a second axis to shade recessions.

## Project layout

```
fetch_data.py        the FRED pipeline
fetch_markets.py     stocks, home prices and mortgage rates for the Time Machine (data/markets.csv)
export_world.py      CSVs -> world/src/economy.json
tests/               unit tests
data/                CSV output used by the dashboard
requirements.txt     dependencies
.env.example         template for the API key (copy to .env)
.github/workflows/   CI: runs the tests on every push and pull request
```

## Data and limits

All data is public and comes from FRED (series IDs in the table above, recession flag from NBER USREC). Values are as published when the pipeline last ran (2026-10-30 for the numbers in this README). To refresh them, run `python fetch_data.py` again. FRED revises some series, so numbers can change slightly between runs. The Time Machine game also uses `data/markets.csv` (S&P 500 and 10-year yield from Robert Shiller's data, the FHFA House Price Index, and Freddie Mac's mortgage survey); see `data/MARKETS_SOURCES.md` for sources, checks and attribution. The FRED series come from U.S. government agencies. On FRED, nine of the ten series are tagged "Public Domain: Citation Requested"; the yield spread and the recession flag are tagged "Copyrighted: Citation Required", which asks for credit, not permission. Credits are listed below. Shiller and Freddie Mac ask for attribution. This is a portfolio project for learning and illustration, not investment advice.

## Data credits

Retrieved from FRED, Federal Reserve Bank of St. Louis (fred.stlouisfed.org). Original publishers:

- **U.S. Bureau of Labor Statistics:** unemployment rate (UNRATE), nonfarm payrolls (PAYEMS), consumer price index (CPIAUCSL).
- **U.S. Bureau of Economic Analysis:** real GDP (GDPC1), personal consumption expenditures (PCE).
- **U.S. Employment and Training Administration:** initial jobless claims (ICSA).
- **Board of Governors of the Federal Reserve System:** industrial production (INDPRO), federal funds effective rate (FEDFUNDS).
- **U.S. Census Bureau and U.S. Department of Housing and Urban Development:** housing starts (HOUST).
- **Federal Reserve Bank of St. Louis (FRED), from U.S. Treasury yields:** 10-year minus 3-month Treasury spread (T10Y3M).
- **National Bureau of Economic Research:** recession indicator (USREC).
- **U.S. Federal Housing Finance Agency:** House Price Index (FHFA).
- **Robert Shiller:** S&P 500 and 10-year yield history. **Freddie Mac:** Primary Mortgage Market Survey. Both are used with attribution; see `data/MARKETS_SOURCES.md`.

## Roadmap

These are planned, not built yet. The order is deliberate: get a playable build in front of people first, then improve it with what they tell me.

1. **A public, playable build (on hold).** Publish the 3D world on GitHub Pages and put a "Play the game" link at the top of this README. The two copyrighted series have already been replaced. The terms check is done (all series are credit-only, see Data credits). Keep the credit lines on the hosted page.
2. **A polished Time Machine.** A short tutorial, a clear goal, useful feedback after each choice and a more satisfying ending. Then watch a few people play without instructions, and record what confused them and what I changed.
3. **A browser-level test.** An automated test that starts a run, makes a choice and reaches the review screen, alongside the existing unit tests. Also document load time and frame rate on named devices.
4. **A stronger research case.** Direct source links with dates and versions, a worked example of one calculation, and sensitivity tests that show how changing a game assumption changes outcomes. The documentation will also say plainly that revised historical data is not always what people knew at the time.
5. **A write-up of one hard engineering decision.** Seeded, replayable runs: why the engine uses integer hashing and avoids floating-point functions that can differ between browsers, what that costs, and what the alternatives were. (The architecture diagram above is done.)
6. **A case study.** The problem, my role, the tools, the challenges, the decisions, the results and what I would improve.

Known gaps in the simulation itself are listed in [`world/docs/VISION.md`](world/docs/VISION.md): no taxes or fund fees, stock prices are monthly averages, owning a home has no tax break, and the lowest-paid starting job still favors the frugal plan.

## License

MIT. See [LICENSE](LICENSE).
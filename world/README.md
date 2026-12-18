# The Living Economy (3D world)

A browser-based 3D city built from the FRED data in `../data/`. Scrub a timeline from 1990 to today, watch recessions arrive as rain, take a guided story through four episodes, or build a hypothetical city in the sandbox. Click anything to see the real value, units, month and FRED source behind it.

It is an interpretation of the data, not a forecast, and not a model of cause and effect.

![Explore mode in September 2026. The federal funds rate is selected, and the panel shows the real value, a ten-year chart and the FRED source.](docs/screenshots/explore-sept-2026.jpg)

## What the city shows

| Indicator | District | In the city |
|---|---|---|
| Housing starts (HOUST) | Housing | Lots with cranes and rising frames |
| Nonfarm payrolls (PAYEMS) | Employment | Lit floors in the office tower |
| Initial jobless claims (ICSA) | Employment | The line outside the claims office |
| Unemployment rate (UNRATE) | Employment | People on the benches |
| Industrial production (INDPRO) | Industrial | Belt speed, crates and smoke at the factories |
| Consumer prices (CPIAUCSL) | Market square | Price boards and a thermometer, driven by the **inflation rate** (year-over-year), not the ever-rising price level |
| Consumer spending (PCE) | Market square | Awning colour and the size and pace of the crowd, drawn from the year-over-year growth rate |
| Federal funds rate (FEDFUNDS) | Financial | Height of the beacon on the central bank |
| 10-year minus 3-month spread (T10Y3M) | Financial | A bridge that arches up when the spread is positive and sags in red when it is negative |
| Real GDP (GDPC1) | Output | A ring monument that moves once a quarter |
| NBER recession flag (USREC) | Whole city | Grey sky and rain |

Honest-by-design rules:

- Sizes use each reading's rank across 1990 to today (0 to 1). That is only for scaling visuals. Labels and the inspect panel always show the actual value. The beacon and bridge use the actual rate and spread.
- A month with no published reading shows "No reading this month". The scene freezes at the last published value and says so. Months NBER has not dated yet stay clear; they are never guessed.
- Housing starts measure construction activity, not prices. The inspect panel says so.
- Story captions are templates filled from the data for the month shown. Dates and lead times in them were checked against the data when written.

## Modes

- **Explore:** timeline, play, jump to the next recession, fly to any district.
- **Story:** four chapters (the 2001 recession, the housing bust, the 2020 shock, inflation and the long inversion). The camera flies to each moment and time plays to it.
- **Sandbox:** ten dials. The city turns blueprint blue, every label says "hypothetical", and a banner says nothing here is a forecast. There is no model behind it and the dials do not move each other. The panel lists the three closest real months by rank across all ten dials, which only describes the past.
- **Sound (optional, off by default):** a generated pad whose mood follows consumer spending growth, with rain noise during recessions. No audio files.

Controls: Space play/pause, left/right arrows one month, Shift + arrows one year, Esc closes the panel, drag to orbit, scroll to zoom.

## Run it

From the repo root:

```bash
pip install -r requirements.txt
python fetch_data.py            # needs a FRED key in .env; skip if data/ is already current
python fetch_markets.py         # no key needed; stocks, home prices, mortgage rates -> data/markets.csv
python export_world.py          # writes world/src/economy.json (bundled into the app)
cd world
npm install
npm run dev                     # http://localhost:5173
```

Production build: `npm run build` (output in `world/dist`, works from any folder). Re-run `export_world.py` and rebuild whenever the CSVs change.

## Layout

```
export_world.py            CSVs -> world/src/economy.json (monthly grid, percentiles, status flags)
tests/test_export_world.py tests for the export
world/src/data.ts          types, drivers, quantiles, analog finder, formatting
world/src/store.ts         timeline, mode, story and sandbox state (zustand)
world/src/story.ts         chapters and the caption templates
world/src/camera.ts        district camera poses
world/src/audio.ts         optional generated sound
world/src/scene/           Three.js scene (React Three Fiber), one file per district
world/src/ui/              HUD, mode bar, timeline, inspect, story and sandbox panels
```

## Data rules

- Daily and weekly series are averaged per month; quarterly series are held through the rest of the quarter.
- A missing reading stays missing. Nothing is interpolated.
- Year-over-year is recomputed on the monthly grid and left blank where either month is missing.
- Each month's value carries a status (`o` observed, `a` averaged, `h` held, `m` missing) that the inspect panel explains.

## Quality checks

- `npm test` runs 80 tests: the Time Machine engine (determinism, replay from a link, no-NaN across every start year and starting situation, rules driven by the data, stock and bond returns against the real series, mortgage and home-sale math, links), data shape (array lengths, no NaN, status codes), the ghost-reading rule, percentile and analog helpers, store behaviour, and a **story-claim test** that checks every number and date quoted in the guided story against `economy.json`. If a data refresh changes a peak or a date, the build fails until the caption is updated.
- `npm run build` runs typecheck, tests, then the Vite build.
- If WebGL is unavailable or the graphics context is lost, the app switches to an accessible table of the same readings. The **Data** button opens that table at any time.
- Quality adapts to the device: if frame rate drops, pixel ratio falls and shadows turn off.
- The 3D code loads after the interface, in separate files (`World-*.js`, `three-*.js`).

## Time Machine

A fourth mode: you are 22, pick a start year from 1991 to 2008, and live your money month by month through the real economy. Read `docs/VISION.md` for the design and `src/life/rules.ts` for every number, each tagged as real data or a game rule.

- **Seeded and fair.** Events come from `rand(seed, month, channel)`, so the same seed gives the same dice whatever you decide. Two people can compare choices on the same economy.
- **Replayable.** A run is the seed plus your decisions. "Copy link" encodes it in the URL hash and opening the link replays the run to its review. Bad or tampered links are rejected or clamped.
- **Cross-browser exact.** The engine uses integer hashing and no `pow`, `exp` or `log`, so results do not drift between browsers.
- **Compared with a calm default.** The review shows your path against the same seed on the default plan.
- **Real markets.** Stocks follow the S&P 500 with dividends, bonds follow the 10-year Treasury yield and lose value when it rises, homes follow the FHFA House Price Index, and mortgages use Freddie Mac's rate for the month you buy. Sources, checks and licensing are in `data/MARKETS_SOURCES.md`.
- **Limits.** Stock prices are monthly averages, so swings are smoother than the real market; there are no taxes or fund fees; owning a home has no tax break and no happiness bonus. `docs/VISION.md` lists all of them and the balance results.

![Time Machine at the start of a run: age 22, January 1995, a $14,579 student loan and a plan with sliders for saving, bonds and stocks.](docs/screenshots/time-machine-start-1995.jpg)

*The start of a run. The plan sliders set how much of your pay you set aside and how it is split between bonds and stocks. The Housing box shows a home price and mortgage rate from the real data, and "Buy a home" stays off until you have the down payment.*

![Time Machine event: "You have been laid off" in March 1995, with three choices and the real unemployment rate and benefit amount.](docs/screenshots/time-machine-layoff-1995.jpg)

*Events pause the run and ask for a decision. This one uses the real unemployment rate for the month.*

![Time Machine annual review in December 1995: back at work, card debt paid off, with a choice between the standard raise and asking for more.](docs/screenshots/time-machine-annual-review-1995.jpg)

*Later in the same run: back at work with the card debt paid off, facing the annual review.*

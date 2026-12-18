# Time Machine: vision and rules

## One sentence

You are 22. Pick a year between 1991 and 2008, and live your money forward month by month through the **real** US economy and markets (stocks, bonds, home prices and mortgage rates), then see what the economy did to you and what a calm default plan would have done instead.

## Why it exists

The city shows the economy from outside. Time Machine lets you stand inside it. A recession stops being a grey bar on a chart and becomes the month you get laid off, with rent due and a card balance.

## Principles

1. **Real where we have data, labeled where we don't.** Every rule is tagged *data* or *assumption* in `src/life/rules.ts`, and the in-game "How this works" panel shows both lists.
2. **Never a forecast.** Outcomes are hypothetical lives. Nothing here says what will happen to anyone.
3. **Fair and replayable.** Events come from a seed. The same seed gives the same dice in every run, whatever you decide, so two players can compare choices on the same economy. A run is the seed plus your decisions, and it replays exactly from a link.
4. **Decisions, not busywork.** Time runs on its own. It pauses only for a choice that matters.
5. **Honest scoring.** Wealth counts, but so does wellbeing and staying afloat.

## The loop

Set up your life (start year, starting situation, seed) -> time runs monthly -> news and events pause for choices -> adjust your plan any time -> the run ends at your horizon, at the last published month, or in bankruptcy -> review.

## What is real data

| Game effect | Real series |
|---|---|
| Prices (rent, food, bills) rise | CPI (CPIAUCSL) |
| Cash savings yield and card/loan rates | Federal funds rate (FEDFUNDS) |
| Stocks (price and dividends) | S&P 500 and dividends, Robert Shiller's monthly data (`data/markets.csv`) |
| Bonds (yield and price swings) | 10-year Treasury yield, same file. Price moves about 7% per point of yield |
| Home prices | FHFA House Price Index, U.S., monthly, purchase-only, seasonally adjusted (U.S. government data; starts January 1991) |
| Mortgage rate | Freddie Mac 30-year fixed average, by month |
| Chance of being laid off | Unemployment rate (UNRATE) and jobless claims (ICSA) |
| How long a job search takes | Unemployment rate |
| Raises | Cost-of-living adjustment from CPI inflation, plus a seeded merit raise that shrinks when unemployment is high |
| News headlines and the city around you | All ten series and the NBER recession flag |

## What is an assumption (game rules, not data)

Starting salaries and debts, expense budgets, a flat effective tax rate, how much each starting situation is exposed to layoffs, event sizes (car repairs, medical bills), the wellbeing formula, and the scoring weights. All are listed in `src/life/rules.ts`.

## What is still not modeled

- **Stock prices are monthly averages**, not month-end values, so the market looks a little smoother than it was. A 15-year run still shows the 2000-02 and 2007-09 losses (the S&P with dividends fell about 37% and 49% in the monthly data), but not the worst single days.
- **No taxes or fund fees on investments**, and no tax break for owning a home or paying mortgage interest.
- **Rent follows headline CPI**, which rose more slowly than rents did in some years.
- **One home, one price.** The game home is a modest $100,000 in January 2000, moved by the national index. Real local markets differ a lot.
- **Owning gives no happiness bonus.** Only the money side of a home is modeled.
- **The wealth, wellbeing and resilience weights are design choices**, not measurements.

The market data comes from `fetch_markets.py` (see `data/MARKETS_SOURCES.md` for sources, checks and licensing). Without `data/markets.csv` the game still runs: stocks and home buying switch off and bonds use the old approximate yield.

## Balance

The aim is that no plan wins everywhere. `BALANCE=1 npx vitest run tests/balance.test.ts` prints average scores for nine plans across start years and starting situations. On the current rules, for the 15-year horizon:

- **Health-care starter (higher pay):** a standard lifestyle saving 10% into stocks and bonds averages about 90, a little ahead of the frugal plans at about 88.
- **Office starter:** frugal plans average about 87 to 88 and the standard plan about 83, a modest edge for frugal.
- **Trades starter (lowest pay):** frugal plans average about 87 against about 69 for standard. Pay is tight, so frugal still wins by a lot. This is the "frugal dominates" flaw only partly fixed: for low pay the rules still reward it heavily.
- **Comfortable** is viable but costs points: about 65 on office pay and 81 to 84 on health-care pay, but only 38 to 45 on trades pay, where about one run in ten ends in bankruptcy.
- **Buying a home** never beat the same plan without a home on average (standard plan: 66, 73 and 81 with a home against 69, 83 and 90 without). Timing decides it: in FHFA's index, a home bought near the 2006 top was worth about a fifth less by 2012, which is twice the 10% down payment.

These numbers come from the game's own rules and will move if the rules change.

## Scoring

Final score is out of 100: wealth 50% (real net worth, including stocks, bonds and home equity, in start-year dollars, against three times the starting annual pay, capped. A bankrupt run scores at most 20), wellbeing 30% (average over the run), resilience 20% (share of months with at least three months of expenses in cash).

## Bankruptcy

Cash below zero with card debt at its limit for three months in a row ends the run. The review lists what drove it: months unemployed, the largest bills, interest paid.

## Review

Net worth and wellbeing over time, your path against the **autopilot** (same seed, default plan, default choices), the hardest months, and a share link.

# Sources for data/markets.csv

`fetch_markets.py` builds this file from three public datasets. Nothing in it is estimated or filled in.

| Column | What it is | Source |
|---|---|---|
| `sp_price` | S&P 500, average of each month's daily closes. A price index, no dividends. | Robert Shiller, *Irrational Exuberance* online data (Yale), through the open `datasets/s-and-p-500` mirror |
| `sp_dividend` | Dividends per index share, annual rate, monthly series | same |
| `gs10` | 10-year Treasury yield, percent | same |
| `home_index` | FHFA House Price Index, United States, monthly, purchase-only, seasonally adjusted, January 1991 = 100 | U.S. Federal Housing Finance Agency (`hpi_master.csv`, downloaded from fhfa.gov) |
| `mortgage30` | 30-year fixed-rate mortgage, percent. The mean of the weekly readings inside each month. | Freddie Mac Primary Mortgage Market Survey, via the open `datasets/us-mortgage-rates` mirror (the same series FRED publishes as MORTGAGE30US) |

## How it was checked

- Home prices: the file is FHFA's own, and its base month is January 1991 = 100. Four changes were compared with FHFA's published releases: July 2026 was up 2.6% from a year earlier and 0.3% on the month, August 2026 was up 2.4% from a year earlier, and September 2026 was unchanged from August. All four match.
- Mortgage rates: 18 weekly readings compared with the values FRED shows for MORTGAGE30US (2022, 2023, 2025, 2026). All matched.
- Stocks: 3 monthly values (2007-10, 2009-03, 2020-03) matched an independent monthly table that states it uses monthly average closing prices.
- 10-year yield: March 2009 is 2.82%, in line with the published Treasury yield for that month.

## Things to know

- **The file starts in January 1991**, because FHFA's monthly seasonally adjusted index begins then. The Time Machine's start years are 1991 to 2008 for the same reason.
- **Stock prices are monthly averages, not month-end values.** Month-to-month moves are smoother than the real market, and the worst single days do not show up. Returns computed from them understate volatility.
- **Stock returns exclude taxes and fund fees.** The game computes a total return from price change plus dividends.
- **The FHFA index is built from home sales financed with Fannie Mae and Freddie Mac mortgages**, so it leaves out cash sales and loans those two do not buy. It is a national average of repeat sales, and real local markets differ a lot.
- **Licensing, and why these sources.** The home price index is published by a U.S. government agency for free public use. Shiller's data is published for free use with attribution, and Freddie Mac's page says its survey information may be used with proper attribution; keep the credit line when you share anything built from this file. An earlier version of this project used the S&P/Case-Shiller index and a consumer sentiment series. Both are copyrighted and need the publisher's permission to redistribute, so both were removed. The consumer spending series (PCE) now in the 3D city is from the U.S. Bureau of Economic Analysis.
- The series end at the last month every column exists (currently September 2026).

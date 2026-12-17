# Sources for data/markets.csv

`fetch_markets.py` builds this file from three public datasets. Nothing in it is estimated or filled in.

| Column | What it is | Source |
|---|---|---|
| `sp_price` | S&P 500, average of each month's daily closes. A price index, no dividends. | Robert Shiller, *Irrational Exuberance* online data (Yale), through the open `datasets/s-and-p-500` mirror |
| `sp_dividend` | Dividends per index share, annual rate, monthly series | same |
| `gs10` | 10-year Treasury yield, percent | same |
| `home_index` | S&P/Case-Shiller U.S. National Home Price Index, seasonally adjusted, Jan 2000 = 100 | S&P Dow Jones Indices via the open `datasets/house-prices-us` mirror (the same index FRED publishes) |
| `mortgage30` | 30-year fixed-rate mortgage, percent. The mean of the weekly readings inside each month. | Freddie Mac Primary Mortgage Market Survey, via the open `datasets/us-mortgage-rates` mirror (the same series FRED publishes as MORTGAGE30US) |

## How it was checked

- Mortgage rates: 18 weekly readings compared with the values FRED shows for MORTGAGE30US (2022, 2023, 2025, 2026). All matched.
- Home prices: 9 monthly values compared with FRED's published index (2006-07, 2007-02, 2012-02, 2020-02, 2022-06 and 2026-06 to 2026-09). All matched the file's seasonally adjusted column, which is the column used.
- Stocks: 4 monthly values (1990-01, 2007-10, 2009-03, 2020-03) matched an independent monthly table that states it uses monthly average closing prices.
- 10-year yield: January 1990 is 8.21% and March 2009 is 2.82%, in line with the published Treasury yields for those months.

## Things to know

- **Stock prices are monthly averages, not month-end values.** Month-to-month moves are smoother than the real market, and the worst single days do not show up. Returns computed from them understate volatility.
- **Stock returns exclude taxes and fund fees.** The game computes a total return from price change plus dividends.
- **Case-Shiller is a three-month moving average** of repeat-sales prices, so it lags turning points.
- **Licensing.** Shiller's data is published for free use with attribution. The home-price and mortgage series are copyrighted by their publishers (S&P Dow Jones Indices and Freddie Mac); Freddie Mac asks for attribution. Keep the attribution when you share anything built from this file.
- The series end at the last month every column exists (currently September 2026).

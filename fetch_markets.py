"""Build data/markets.csv: stock prices, home prices and mortgage rates, monthly, for the Time Machine game.

    python fetch_markets.py                 # downloads three public CSVs, no API key needed
    python fetch_markets.py --shiller a.csv --homes b.csv --mortgage c.csv   # use local copies

Sources (see data/MARKETS_SOURCES.md for attribution and caveats):

    S&P 500 price, dividends, 10-year Treasury yield   Robert Shiller's online data, via the open
                                                       "datasets/s-and-p-500" mirror on GitHub
    Home prices                                        FHFA House Price Index (U.S. Federal Housing Finance
                                                       Agency): monthly, purchase-only, seasonally adjusted,
                                                       United States. Downloaded from fhfa.gov.
    30-year mortgage rate                              Freddie Mac Primary Mortgage Market Survey (weekly),
                                                       via the open "datasets/us-mortgage-rates" mirror

Output columns (one row per month, first of the month):

    date          YYYY-MM-01
    sp_price      S&P 500, average of the month's daily closes (a price index, no dividends)
    sp_dividend   dividends per index share, annual rate (Shiller's monthly series)
    gs10          10-year Treasury yield, percent
    home_index    FHFA House Price Index, U.S., purchase-only, seasonally adjusted, Jan 1991 = 100
    mortgage30    30-year fixed mortgage rate, percent, mean of that month's weekly readings

Nothing is written if any source is missing, malformed, or leaves a gap in the months requested.
"""
import argparse
import io
import sys
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parent
RAW = "https://raw.githubusercontent.com/datasets"
URLS = {
    "shiller": f"{RAW}/s-and-p-500/main/data/data.csv",
    "homes": "https://www.fhfa.gov/hpi/download/monthly/hpi_master.csv",
    "mortgage": f"{RAW}/us-mortgage-rates/main/data/mortgage-rates-weekly.csv",
}
START = "1991-01"   # the FHFA monthly index begins in January 1991
COLUMNS = ["sp_price", "sp_dividend", "gs10", "home_index", "mortgage30"]


class MarketsError(Exception):
    """A source is missing or does not look right. Nothing is written."""


def read_source(name: str, local: str | None) -> str:
    """The text of one source: a local file if given, otherwise a download."""
    if local:
        try:
            return Path(local).read_text(encoding="utf-8")
        except OSError as e:
            raise MarketsError(f"Could not read {local}: {e.strerror or type(e).__name__}") from None
    try:
        r = requests.get(URLS[name], timeout=30)
        r.raise_for_status()
        return r.text
    except requests.RequestException as e:
        raise MarketsError(f"Could not download the {name} data ({type(e).__name__}). Check your connection, or pass --{name} with a local copy.") from None


def need(df: pd.DataFrame, cols: list[str], what: str) -> None:
    missing = [c for c in cols if c not in df.columns]
    if missing:
        raise MarketsError(f"The {what} file has no column {missing[0]!r}. Its format may have changed.")


def monthly_index(dates: pd.Series) -> pd.DatetimeIndex:
    return pd.DatetimeIndex(pd.to_datetime(dates, errors="coerce")).to_period("M").to_timestamp()


def parse_shiller(text: str) -> pd.DataFrame:
    df = pd.read_csv(io.StringIO(text))
    need(df, ["Date", "SP500", "Dividend", "Long Interest Rate"], "S&P 500 (Shiller)")
    out = pd.DataFrame(
        {"sp_price": pd.to_numeric(df["SP500"], errors="coerce"),
         "sp_dividend": pd.to_numeric(df["Dividend"], errors="coerce"),
         "gs10": pd.to_numeric(df["Long Interest Rate"], errors="coerce")}
    )
    out.index = monthly_index(df["Date"])
    return out[~out.index.isna()]


def parse_homes(text: str) -> pd.DataFrame:
    """FHFA's master file holds many indexes. Keep the national, monthly, purchase-only, seasonally adjusted one."""
    df = pd.read_csv(io.StringIO(text), dtype=str)
    need(df, ["hpi_type", "hpi_flavor", "frequency", "place_id", "yr", "period", "index_sa"], "home price")
    pick = df[(df["hpi_type"] == "traditional") & (df["hpi_flavor"] == "purchase-only")
              & (df["frequency"] == "monthly") & (df["place_id"] == "USA")]
    if pick.empty:
        raise MarketsError("The home price file has no national monthly purchase-only index. Its format may have changed.")
    year = pd.to_numeric(pick["yr"], errors="coerce")
    month = pd.to_numeric(pick["period"], errors="coerce")
    ok = year.notna() & month.between(1, 12)
    index = pd.to_datetime({"year": year[ok].astype(int), "month": month[ok].astype(int), "day": 1})
    out = pd.DataFrame({"home_index": pd.to_numeric(pick.loc[ok, "index_sa"], errors="coerce").to_numpy()}, index=pd.DatetimeIndex(index))
    return out.sort_index()


def parse_mortgage(text: str) -> pd.DataFrame:
    """Weekly readings become the mean of the weeks that fall in each calendar month."""
    df = pd.read_csv(io.StringIO(text))
    need(df, ["date", "rate_30y_fixed"], "mortgage rate")
    rate = pd.to_numeric(df["rate_30y_fixed"], errors="coerce")
    month = monthly_index(df["date"])
    s = pd.Series(rate.to_numpy(), index=month).dropna()
    return s.groupby(level=0).mean().rename("mortgage30").to_frame()


def build(shiller: pd.DataFrame, homes: pd.DataFrame, mortgage: pd.DataFrame, start: str = START, through: str | None = None) -> pd.DataFrame:
    """Join the sources and keep the months from `start` to the last month every column has a value."""
    joined = shiller.join(homes, how="outer").join(mortgage, how="outer")[COLUMNS]
    joined = joined.loc[pd.Timestamp(start + "-01"):]
    full = joined.notna().all(axis=1)
    if not full.any():
        raise MarketsError("No month has all five columns. The sources may not overlap.")
    last = through and pd.Timestamp(through + "-01") or full[full].index[-1]
    window = joined.loc[:last]
    if window.isna().any().any():
        col = window.columns[window.isna().any()][0]
        gap = window.index[window[col].isna()][0].strftime("%Y-%m")
        raise MarketsError(f"{col} has no value for {gap}, so the months from {start} to {last:%Y-%m} are not complete.")
    if (window[["sp_price", "home_index", "gs10", "mortgage30"]] <= 0).any().any():
        raise MarketsError("A price or rate is zero or negative, which should not happen. Check the source files.")
    expected = pd.date_range(window.index[0], window.index[-1], freq="MS")
    if len(expected) != len(window):
        raise MarketsError("The months are not continuous.")
    out = window.copy()
    out.index.name = "date"
    return out.round(4)


def write_csv(path: Path, df: pd.DataFrame) -> None:
    """Write to a temp file, then move into place, so a failure never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    try:
        df.to_csv(tmp, date_format="%Y-%m-%d")
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Build data/markets.csv for the Time Machine game.")
    ap.add_argument("--out", default=str(ROOT / "data" / "markets.csv"))
    ap.add_argument("--start", default=START, help="first month, YYYY-MM (default 1991-01)")
    ap.add_argument("--through", default=None, help="last month, YYYY-MM (default: last month with every column)")
    for name in URLS:
        ap.add_argument(f"--{name}", default=None, help=f"local copy of the {name} CSV instead of downloading")
    args = ap.parse_args(argv)
    try:
        shiller = parse_shiller(read_source("shiller", args.shiller))
        homes = parse_homes(read_source("homes", args.homes))
        mortgage = parse_mortgage(read_source("mortgage", args.mortgage))
        df = build(shiller, homes, mortgage, args.start, args.through)
        write_csv(Path(args.out), df)
    except MarketsError as e:
        print(f"Stopped, nothing was written: {e}", file=sys.stderr)
        return 1
    except OSError as e:
        print(f"Stopped, could not write the file: {e.strerror or type(e).__name__}", file=sys.stderr)
        return 1
    print(f"Wrote {len(df)} months ({df.index[0]:%Y-%m} to {df.index[-1]:%Y-%m}) to {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

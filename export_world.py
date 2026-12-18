"""Turn the pipeline's CSVs into one compact JSON file for "The Living Economy" 3D world.

    python export_world.py
    python export_world.py --data data --out world/src/economy.json

Reads (written by fetch_data.py, which this script never modifies):
    data/observations.csv, data/series_summary.csv, data/recessions.csv

Writes one file, world/src/economy.json, laid out column-wise so it stays small:

    meta        generation info, the date range, and notes the game must show the player
    series      one entry per indicator: label, group, units, kind, FRED link, and the arrays
                  value   the reading for each month (null = no reading)
                  pct     where that reading ranks across 1990-to-today, 0..1 (null = no reading)
                  yoy     year-over-year change (% for levels, points for rates; null = unknown)
                  ypct    where that year-over-year change ranks across the history, 0..1 (used for CPI,
                          where the level only rises and the inflation rate is what matters)
                  status  how the month's value was obtained (see STATUS below)
    months      "YYYY-MM-01" for every row of every array
    recession   1 / 0 / null per month (null = NBER has not published that month yet)
    recessions  the start/end pairs, for story mode

Every array in `series` and `recession` has exactly len(months) entries.

STATUS codes (one character per month, so the game can label what it shows):
    o  observed  the series' own monthly reading
    a  averaged  weekly or daily readings averaged over the month
    h  held      quarterly reading carried forward through the rest of its quarter
    m  missing   no reading; the value is null and must not be invented

Percentiles are a hindsight scale (each reading ranked against the whole 1990-to-today
history). They are for sizing visuals only. The player-facing numbers are always `value`.
"""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

import fetch_data as fd

ROOT = Path(__file__).resolve().parent
OBS_COLUMNS = ["date", "series_id", "label", "group", "value", "yoy", "recession"]
SUMMARY_COLUMNS = ["series_id", "frequency", "units"]
HOLD_MONTHS = 2          # a quarterly reading covers its own month plus the next two
FRED_SERIES_URL = "https://fred.stlouisfed.org/series/{}"

STATUS = {"o": "observed", "a": "averaged", "h": "held", "m": "missing"}

NOTES = [
    "This city is an interpretation of FRED data, not a forecast or a model of cause and effect.",
    "Daily and weekly series are averaged by month; quarterly series are held for the rest of the quarter.",
    "Percentiles rank each reading against 1990 to today and are used only to size visuals.",
    "A null value means no reading was published. It is never filled in.",
]


class ExportError(Exception):
    """The input files are missing or not in the expected shape."""


def read_inputs(data_dir: Path):
    """Load the three CSVs, with friendly errors for missing files or columns."""
    paths = {n: data_dir / n for n in ("observations.csv", "series_summary.csv", "recessions.csv")}
    for name, p in paths.items():
        if not p.is_file():
            raise ExportError(f"Missing {p}. Run `python fetch_data.py` first.")
    obs = pd.read_csv(paths["observations.csv"], parse_dates=["date"])
    summary = pd.read_csv(paths["series_summary.csv"])
    rec = pd.read_csv(paths["recessions.csv"])
    for cols, df, name in ((OBS_COLUMNS, obs, "observations.csv"), (SUMMARY_COLUMNS, summary, "series_summary.csv"),
                           (["start", "end"], rec, "recessions.csv")):
        missing = [c for c in cols if c not in df.columns]
        if missing:
            raise ExportError(f"{name} is missing columns: {', '.join(missing)}")
    return obs, summary, rec


def monthly_values(rows: pd.DataFrame, frequency: str, months: pd.DatetimeIndex):
    """One series on the monthly grid. Returns (values, status) as aligned Series.

    Monthly series are copied as they are. Daily and weekly series are averaged per month.
    Quarterly series are held through the rest of their quarter and no further.
    """
    s = rows.dropna(subset=["value"]).set_index("date")["value"].sort_index()
    by_month = s.groupby(s.index.to_period("M").to_timestamp())
    if frequency in ("Daily", "Weekly"):
        values, code = by_month.mean(), "a"
    else:
        values, code = by_month.last(), "o"
    values = values.reindex(months)
    status = pd.Series(np.where(values.notna(), code, "m"), index=months)
    if frequency == "Quarterly":
        for start in values.dropna().index:
            for k in range(1, HOLD_MONTHS + 1):
                m = start + pd.DateOffset(months=k)
                if m in values.index and pd.isna(values[m]):
                    values[m], status[m] = values[start], "h"
    return values, status


def percentile_rank(values: pd.Series) -> pd.Series:
    """0 for the lowest reading in the history, 1 for the highest; ties share a rank; NaN stays NaN."""
    n = values.notna().sum()
    if n < 2:
        return values.where(values.isna(), 0.5)
    return (values.rank(method="average") - 1) / (n - 1)


def year_over_year(values: pd.Series, kind: str) -> pd.Series:
    """Compare each month with the same month a year earlier (needs both to exist)."""
    ago = values.shift(12)
    if kind == "level":
        return (values / ago - 1.0) * 100.0
    return values - ago


def recession_by_month(obs: pd.DataFrame, months: pd.DatetimeIndex) -> pd.Series:
    """1/0 from the NBER flag, NaN where NBER has not published the month."""
    flag = obs.dropna(subset=["recession"]).copy()
    flag["month"] = flag["date"].dt.to_period("M").dt.to_timestamp()
    return flag.groupby("month")["recession"].max().reindex(months)


def clean(series: pd.Series, digits: int):
    """JSON-safe list: NaN and infinity become None."""
    arr = series.astype(float).replace([np.inf, -np.inf], np.nan).round(digits)
    return [None if pd.isna(v) else float(v) for v in arr]


def build_world(obs: pd.DataFrame, summary: pd.DataFrame, rec: pd.DataFrame, generated_on: str) -> dict:
    first = obs["date"].min().to_period("M").to_timestamp()
    last = obs["date"].max().to_period("M").to_timestamp()
    months = pd.date_range(first, last, freq="MS")
    freq = dict(zip(summary["series_id"], summary["frequency"]))
    units = dict(zip(summary["series_id"], summary["units"]))

    series = {}
    for sid, label, group, _units, kind in fd.SERIES:
        rows = obs[obs["series_id"] == sid]
        if rows.empty:
            raise ExportError(f"No rows for {sid} in observations.csv")
        values, status = monthly_values(rows, freq.get(sid, "Monthly"), months)
        yoy = year_over_year(values, kind)
        series[sid] = {
            "label": label,
            "group": group,
            "units": units.get(sid, _units),
            "kind": kind,
            "frequency": freq.get(sid, "Monthly"),
            "fred_url": FRED_SERIES_URL.format(sid),
            "value": clean(values, 4),
            "pct": clean(percentile_rank(values), 4),
            "yoy": clean(yoy, 4),
            "ypct": clean(percentile_rank(yoy), 4),
            "status": "".join(status),
        }

    rec_flag = recession_by_month(obs, months)
    monthly_ids = [sid for sid, s in series.items() if s["frequency"] == "Monthly"]
    complete = [i for i in range(len(months)) if all(series[sid]["value"][i] is not None for sid in monthly_ids)]
    return {
        "meta": {
            "generated_on": generated_on,
            "first_month": months[0].date().isoformat(),
            "last_month": months[-1].date().isoformat(),
            "month_count": len(months),
            "latest_complete_month": months[complete[-1]].date().isoformat() if complete else months[-1].date().isoformat(),
            "status_codes": STATUS,
            "notes": NOTES,
            "source": "FRED, Federal Reserve Bank of St. Louis; recession flag from NBER (USREC)",
        },
        "months": [m.date().isoformat() for m in months],
        "recession": [None if pd.isna(v) else int(v) for v in rec_flag],
        "recessions": rec.to_dict(orient="records"),
        "series": series,
    }


MARKET_COLUMNS = ["sp_price", "sp_dividend", "gs10", "home_index", "mortgage30"]
MARKET_SOURCES = [
    "S&P 500 prices, dividends and the 10-year Treasury yield: Robert Shiller's online data (monthly averages of daily closes).",
    "Home prices: FHFA House Price Index (U.S. Federal Housing Finance Agency), national, monthly, purchase-only, seasonally adjusted.",
    "Mortgage rate: Freddie Mac Primary Mortgage Market Survey, 30-year fixed, mean of the weekly readings in each month.",
]


def read_markets(data_dir: Path):
    """data/markets.csv if it exists (written by fetch_markets.py), else None. The world works without it."""
    path = data_dir / "markets.csv"
    if not path.is_file():
        return None
    try:
        df = pd.read_csv(path, parse_dates=["date"]).set_index("date")
    except (ValueError, KeyError) as e:
        raise ExportError(f"markets.csv is not readable: {e}") from None
    missing = [c for c in MARKET_COLUMNS if c not in df.columns]
    if missing:
        raise ExportError(f"markets.csv has no column {missing[0]!r}. Run fetch_markets.py again.")
    df.index = df.index.to_period("M").to_timestamp()
    return df


def markets_block(df: pd.DataFrame, months: pd.DatetimeIndex) -> dict:
    """The market columns lined up with the world's months. Months the file does not cover are null."""
    aligned = df.reindex(months)
    block = {c: clean(aligned[c], 4) for c in MARKET_COLUMNS}
    block["sources"] = MARKET_SOURCES
    return block


def write_json(path: Path, world: dict) -> None:
    """Write to a temp file, then move into place, so a failure never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    try:
        tmp.write_text(json.dumps(world, separators=(",", ":"), allow_nan=False), encoding="utf-8")
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Export the CSVs as JSON for the Living Economy 3D world.")
    ap.add_argument("--data", default=str(ROOT / "data"), help="folder with the pipeline CSVs (default data/)")
    ap.add_argument("--out", default=str(ROOT / "world" / "src" / "economy.json"), help="output file")
    args = ap.parse_args(argv)
    try:
        obs, summary, rec = read_inputs(Path(args.data))
        world = build_world(obs, summary, rec, datetime.now(timezone.utc).date().isoformat())
        markets = read_markets(Path(args.data))
        if markets is not None:
            world["markets"] = markets_block(markets, pd.DatetimeIndex(pd.to_datetime(world["months"])))
        write_json(Path(args.out), world)
    except ExportError as e:
        print(f"Stopped, nothing was written: {e}", file=sys.stderr)
        return 1
    except OSError as e:
        print(f"Stopped, could not write the file: {e.strerror or type(e).__name__}", file=sys.stderr)
        return 1
    size = Path(args.out).stat().st_size / 1024
    extra = " plus stock, home and mortgage data" if "markets" in world else " (no data/markets.csv: run fetch_markets.py to add stocks and homes)"
    print(f"Wrote {world['meta']['month_count']} months x {len(world['series'])} series{extra} to {args.out} ({size:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Tests for fetch_markets: parsing, joining, gaps, and anchors checked against published values."""
import io
from pathlib import Path

import pandas as pd
import pytest

import fetch_markets as fm

ROOT = Path(__file__).resolve().parent.parent

SHILLER = """Date,SP500,Dividend,Earnings,Consumer Price Index,Long Interest Rate,Real Price
1989-12-01,353.4,11.0,22,126.1,7.84,1
1990-01-01,339.97,11.14,22,127.4,8.21,1
1990-02-01,330.45,11.23,22,128,8.47,1
1990-03-01,338.47,11.3,22,129,8.59,1
1990-04-01,338.18,11.4,22,129,8.79,1
"""
# shaped like FHFA's hpi_master.csv: many indexes in one file, only one of which the game uses
HOMES = """hpi_type,hpi_flavor,frequency,level,place_name,place_id,yr,period,index_nsa,index_sa,rstderr,note
traditional,purchase-only,monthly,USA or Census Division,United States,USA,1990,1,99.0,100.0,,
traditional,purchase-only,monthly,USA or Census Division,United States,USA,1990,2,99.5,100.41,,
traditional,purchase-only,monthly,USA or Census Division,United States,USA,1990,3,101.0,100.9,,
traditional,purchase-only,monthly,USA or Census Division,United States,USA,1990,4,102.0,101.2,,
traditional,purchase-only,monthly,USA or Census Division,Pacific Division,DV_PAC,1990,1,55.5,55.5,,
traditional,all-transactions,quarterly,USA or Census Division,United States,USA,1990,1,77.7,,,
traditional,purchase-only,quarterly,State,Texas,TX,1990,1,88.8,88.8,,
"""
MORTGAGE = """date,rate_30y_fixed,points_30y_fixed
1990-01-05,9.9,
1990-01-12,9.88,
1990-02-02,10.1,
1990-02-09,10.2,
1990-02-16,10.3,
1990-03-02,10.4,
1990-04-06,10.5,
"""


def frames():
    return fm.parse_shiller(SHILLER), fm.parse_homes(HOMES), fm.parse_mortgage(MORTGAGE)


def test_parsers_make_month_indexed_numeric_frames():
    s, h, m = frames()
    assert s.loc["1990-01-01", "sp_price"] == 339.97
    assert s.loc["1990-01-01", "gs10"] == 8.21
    assert h.loc["1990-03-01", "home_index"] == 100.9  # the seasonally adjusted column
    assert m.loc["1990-01-01", "mortgage30"] == pytest.approx((9.9 + 9.88) / 2)
    assert m.loc["1990-02-01", "mortgage30"] == pytest.approx(10.2)


def test_build_keeps_the_requested_window_and_all_columns():
    df = fm.build(*frames(), start="1990-01")
    assert list(df.columns) == fm.COLUMNS
    assert df.index[0] == pd.Timestamp("1990-01-01") and df.index[-1] == pd.Timestamp("1990-04-01")
    assert len(df) == 4 and not df.isna().any().any()


def test_build_stops_at_the_last_month_every_column_has():
    s, h, m = frames()
    df = fm.build(s, h.iloc[:3], m, start="1990-01")
    assert df.index[-1] == pd.Timestamp("1990-03-01")


def test_a_gap_in_the_middle_is_an_error_not_a_guess():
    s, h, m = frames()
    s.loc["1990-02-01", "sp_price"] = float("nan")
    with pytest.raises(fm.MarketsError, match="sp_price has no value for 1990-02"):
        fm.build(s, h, m, start="1990-01")


def test_homes_keeps_only_the_national_monthly_purchase_only_index():
    _, h, _ = frames()
    assert len(h) == 4  # not the division, the quarterly all-transactions or the state rows
    assert h.index[0] == pd.Timestamp("1990-01-01") and h.index.is_monotonic_increasing


def test_homes_without_the_national_index_is_an_error():
    only_states = "hpi_type,hpi_flavor,frequency,level,place_name,place_id,yr,period,index_nsa,index_sa\ntraditional,purchase-only,monthly,State,Texas,TX,1990,1,1,1\n"
    with pytest.raises(fm.MarketsError, match="no national monthly purchase-only index"):
        fm.parse_homes(only_states)


def test_a_missing_column_gives_a_friendly_error():
    with pytest.raises(fm.MarketsError, match="no column 'SP500'"):
        fm.parse_shiller("Date,Other\n1990-01-01,1\n")


def test_nonpositive_prices_are_rejected():
    s, h, m = frames()
    s.loc["1990-03-01", "sp_price"] = 0
    with pytest.raises(fm.MarketsError, match="zero or negative"):
        fm.build(s, h, m, start="1990-01")


def test_write_leaves_no_temp_file_and_round_trips(tmp_path):
    df = fm.build(*frames(), start="1990-01")
    out = tmp_path / "markets.csv"
    fm.write_csv(out, df)
    back = pd.read_csv(out, index_col=0, parse_dates=True)
    assert back.shape == df.shape and not list(tmp_path.glob(".*.tmp"))


def test_main_writes_nothing_when_a_source_is_broken(tmp_path, capsys):
    (tmp_path / "s.csv").write_text(SHILLER)
    (tmp_path / "h.csv").write_text("nonsense\n1\n")
    (tmp_path / "m.csv").write_text(MORTGAGE)
    out = tmp_path / "markets.csv"
    code = fm.main(["--shiller", str(tmp_path / "s.csv"), "--homes", str(tmp_path / "h.csv"), "--mortgage", str(tmp_path / "m.csv"), "--out", str(out)])
    assert code == 1 and not out.exists()
    assert "Stopped, nothing was written" in capsys.readouterr().err


def test_main_reports_a_missing_local_file(tmp_path, capsys):
    code = fm.main(["--shiller", str(tmp_path / "nope.csv"), "--out", str(tmp_path / "x.csv")])
    assert code == 1 and "Could not read" in capsys.readouterr().err


# ---- the committed data/markets.csv, checked against values published elsewhere -------------------

@pytest.fixture(scope="module")
def real():
    return pd.read_csv(ROOT / "data" / "markets.csv", index_col=0, parse_dates=True)


def test_real_file_is_complete_and_continuous(real):
    assert real.index[0] == pd.Timestamp("1991-01-01")  # FHFA's monthly index begins in January 1991
    assert len(real) == len(pd.date_range(real.index[0], real.index[-1], freq="MS"))
    assert not real.isna().any().any()


@pytest.mark.parametrize("month,price", [("2007-10-01", 1539.66), ("2009-03-01", 757.13), ("2020-03-01", 2652.39)])
def test_stock_prices_match_an_independent_monthly_table(real, month, price):
    assert real.loc[month, "sp_price"] == pytest.approx(price, abs=0.01)


def test_home_index_is_based_on_january_1991(real):
    assert real.loc["1991-01-01", "home_index"] == 100.0  # FHFA: seasonally adjusted, January 1991 = 100


@pytest.mark.parametrize("month,prior,change,kind", [
    ("2026-07-01", "2025-07-01", 2.6, "year"),   # FHFA's September 2026 report: up 2.6 percent from July 2025
    ("2026-08-01", "2025-08-01", 2.4, "year"),   # FHFA's October 2026 release: up 2.4 percent from last year
    ("2026-07-01", "2026-06-01", 0.3, "month"),  # FHFA: house prices up 0.3 percent in July
    ("2026-09-01", "2026-08-01", 0.0, "month"),  # FHFA: September unchanged from August
])
def test_home_index_changes_match_fhfa_releases(real, month, prior, change, kind):
    got = (real.loc[month, "home_index"] / real.loc[prior, "home_index"] - 1) * 100
    assert round(got, 1) == pytest.approx(change, abs=0.05), f"{kind}-over-{kind} change was {got:.2f}%"


def test_home_price_history_has_the_known_shape(real):
    h = real["home_index"]
    peak = h["2000":"2010"].idxmax()
    trough = h[peak:"2016"].idxmin()
    assert peak.year in (2006, 2007) and trough.year in (2011, 2012)
    assert -0.25 < h[trough] / h[peak] - 1 < -0.17  # the housing bust: FHFA's purchase-only index fell about a fifth


def test_mortgage_and_treasury_levels_are_plausible(real):
    assert real.loc["2009-03-01", "gs10"] == pytest.approx(2.82)
    assert 9.2 < real.loc["1991-01-01", "mortgage30"] < 10.0
    assert real["mortgage30"].min() < 3.5 and real["mortgage30"].max() < 11  # 2021 low, early-1990s high
    assert (real["mortgage30"] > real["gs10"] - 0.5).all()  # mortgages never price far below the 10-year

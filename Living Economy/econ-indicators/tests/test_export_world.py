import json
import math
import sys
from pathlib import Path

import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import export_world as ew  # noqa: E402


def months(start, n):
    return pd.date_range(start, periods=n, freq="MS")


def obs_rows(sid, dates, values, recession=None):
    return pd.DataFrame({
        "date": pd.to_datetime(dates), "series_id": sid, "label": sid, "group": "G",
        "value": values, "yoy": None,
        "recession": recession if recession is not None else [0] * len(dates),
    })


def test_daily_series_is_averaged_per_month():
    rows = obs_rows("T10Y3M", ["2020-01-02", "2020-01-03", "2020-02-03"], [1.0, 3.0, 5.0])
    vals, status = ew.monthly_values(rows, "Daily", months("2020-01-01", 2))
    assert list(vals) == [2.0, 5.0]
    assert list(status) == ["a", "a"]


def test_quarterly_is_held_two_months_then_missing():
    rows = obs_rows("GDPC1", ["2020-01-01", "2020-04-01"], [100.0, 110.0])
    vals, status = ew.monthly_values(rows, "Quarterly", months("2020-01-01", 6))
    assert list(vals) == [100.0, 100.0, 100.0, 110.0, 110.0, 110.0]
    assert "".join(status) == "ohhohh"


def test_quarterly_hold_stops_at_end_of_quarter_when_next_is_missing():
    rows = obs_rows("GDPC1", ["2020-01-01"], [100.0])
    vals, status = ew.monthly_values(rows, "Quarterly", months("2020-01-01", 5))
    assert "".join(status) == "ohhmm"
    assert pd.isna(vals.iloc[3]) and pd.isna(vals.iloc[4])


def test_missing_month_stays_missing_not_filled():
    rows = obs_rows("CPIAUCSL", ["2020-01-01", "2020-03-01"], [1.0, 3.0])
    vals, status = ew.monthly_values(rows, "Monthly", months("2020-01-01", 3))
    assert pd.isna(vals.iloc[1]) and status.iloc[1] == "m"


def test_percentile_rank_bounds_ties_and_nan():
    p = ew.percentile_rank(pd.Series([10.0, 20.0, None, 30.0, 20.0]))
    assert p.iloc[0] == 0.0 and p.iloc[3] == 1.0
    assert p.iloc[1] == p.iloc[4] == pytest.approx(0.5)
    assert pd.isna(p.iloc[2])


def test_percentile_rank_single_value_is_midpoint():
    assert ew.percentile_rank(pd.Series([5.0, None])).iloc[0] == 0.5


def test_yoy_level_and_rate_and_first_year_blank():
    v = pd.Series(range(100, 125), dtype=float)
    lvl = ew.year_over_year(v, "level")
    assert lvl.iloc[:12].isna().all()
    assert lvl.iloc[12] == pytest.approx(12.0)
    assert ew.year_over_year(v, "rate").iloc[12] == pytest.approx(12.0)


def test_yoy_needs_both_months():
    v = pd.Series([1.0] + [None] * 11 + [2.0, 2.0], dtype=float)
    assert ew.year_over_year(v, "level").iloc[12] == pytest.approx(100.0)
    assert pd.isna(ew.year_over_year(v, "level").iloc[13])


def test_recession_flag_blank_when_unpublished():
    idx = months("2020-01-01", 3)
    obs = obs_rows("UNRATE", ["2020-01-01", "2020-02-01", "2020-03-01"], [1, 1, 1], recession=[0, 1, None])
    flag = ew.recession_by_month(obs, idx)
    assert flag.iloc[0] == 0 and flag.iloc[1] == 1 and pd.isna(flag.iloc[2])


def make_inputs():
    """Tiny but complete input set: every series the pipeline knows, 14 months."""
    frames, summ = [], []
    d = months("2020-01-01", 14)
    for sid, label, group, units, kind in ew.fd.SERIES:
        if sid == "GDPC1":
            dates, vals, f = [d[0], d[3], d[6], d[9], d[12]], [100, 101, 102, 103, 104], "Quarterly"
        else:
            dates, vals, f = list(d), [100 + i for i in range(14)], "Monthly"
        r = obs_rows(sid, dates, [float(v) for v in vals])
        r["label"], r["group"] = label, group
        frames.append(r)
        summ.append({"series_id": sid, "frequency": f, "units": units})
    rec = pd.DataFrame({"start": ["2020-03-01"], "end": ["2020-04-30"]})
    return pd.concat(frames, ignore_index=True), pd.DataFrame(summ), rec


def test_build_world_arrays_all_match_month_count():
    obs, summ, rec = make_inputs()
    w = ew.build_world(obs, summ, rec, "2026-12-16")
    n = w["meta"]["month_count"]
    assert n == len(w["months"]) == len(w["recession"]) == 14
    assert set(w["series"]) == {s[0] for s in ew.fd.SERIES}
    for s in w["series"].values():
        assert len(s["value"]) == len(s["pct"]) == len(s["yoy"]) == len(s["status"]) == n
        assert s["fred_url"].startswith("https://fred.stlouisfed.org/series/")


def test_latest_complete_month_skips_months_monthly_series_lack():
    obs, summ, rec = make_inputs()
    obs = obs[~((obs["series_id"] == "UNRATE") & (obs["date"] >= "2021-01-01"))]   # UNRATE ends Dec 2020
    w = ew.build_world(obs, summ, rec, "x")
    assert w["meta"]["latest_complete_month"] == "2020-12-01"
    assert w["meta"]["last_month"] == "2021-02-01"


def test_yoy_percentile_is_exported_and_aligned():
    obs, summ, rec = make_inputs()
    cpi = ew.build_world(obs, summ, rec, "x")["series"]["CPIAUCSL"]
    assert len(cpi["ypct"]) == len(cpi["yoy"])
    assert cpi["ypct"][0] is None                      # no year-over-year in the first year
    assert all((p is None) == (y is None) for p, y in zip(cpi["ypct"], cpi["yoy"]))
    assert all(0.0 <= p <= 1.0 for p in cpi["ypct"] if p is not None)


def test_build_world_gdp_status_and_yoy():
    obs, summ, rec = make_inputs()
    g = ew.build_world(obs, summ, rec, "x")["series"]["GDPC1"]
    assert g["status"][:6] == "ohhohh"
    assert g["yoy"][12] == pytest.approx(4.0)       # 104 vs 100 a year earlier


def test_write_json_has_no_nan_and_is_valid(tmp_path):
    obs, summ, rec = make_inputs()
    w = ew.build_world(obs, summ, rec, "x")
    out = tmp_path / "sub" / "economy.json"
    ew.write_json(out, w)
    text = out.read_text(encoding="utf-8")
    assert "NaN" not in text and "Infinity" not in text
    back = json.loads(text)
    assert back["series"]["UNRATE"]["yoy"][0] is None
    assert not list(out.parent.glob(".*.tmp"))


def test_clean_turns_nan_into_none():
    assert ew.clean(pd.Series([1.23456, float("nan"), math.inf]), 2) == [1.23, None, None]


def test_missing_input_gives_friendly_error(tmp_path):
    with pytest.raises(ew.ExportError, match="fetch_data.py"):
        ew.read_inputs(tmp_path)


def test_main_returns_1_and_writes_nothing_without_data(tmp_path, capsys):
    out = tmp_path / "economy.json"
    assert ew.main(["--data", str(tmp_path), "--out", str(out)]) == 1
    assert not out.exists()
    assert "nothing was written" in capsys.readouterr().err


def test_real_csvs_export_if_present(tmp_path):
    data = Path(__file__).resolve().parent.parent / "data"
    if not (data / "observations.csv").is_file():
        pytest.skip("no data/ folder")
    out = tmp_path / "economy.json"
    assert ew.main(["--data", str(data), "--out", str(out)]) == 0
    w = json.loads(out.read_text(encoding="utf-8"))
    assert w["meta"]["first_month"] == "1990-01-01"
    assert all(len(s["value"]) == w["meta"]["month_count"] for s in w["series"].values())


# ---- the optional markets block --------------------------------------------------------------------

def _markets_csv(path, start="2020-01-01", n=3):
    idx = pd.date_range(start, periods=n, freq="MS")
    pd.DataFrame({
        "date": idx.strftime("%Y-%m-%d"), "sp_price": [3000.0, 3100.0, 3200.0][:n], "sp_dividend": [60.0, 60.5, 61.0][:n],
        "gs10": [1.5, 1.4, 1.3][:n], "home_index": [210.0, 211.0, 212.0][:n], "mortgage30": [3.6, 3.5, 3.4][:n],
    }).to_csv(path, index=False)


def test_markets_block_lines_up_with_the_world_months_and_nulls_the_rest(tmp_path):
    _markets_csv(tmp_path / "markets.csv")
    df = ew.read_markets(tmp_path)
    block = ew.markets_block(df, months("2019-12-01", 6))
    assert block["sp_price"] == [None, 3000.0, 3100.0, 3200.0, None, None]
    assert block["mortgage30"][1] == 3.6 and block["home_index"][3] == 212.0
    assert block["sources"] and all(len(block[c]) == 6 for c in ew.MARKET_COLUMNS)


def test_no_markets_file_means_no_block_and_no_error(tmp_path):
    assert ew.read_markets(tmp_path) is None


def test_markets_file_with_a_missing_column_is_a_friendly_error(tmp_path):
    (tmp_path / "markets.csv").write_text("date,sp_price\n2020-01-01,3000\n")
    with pytest.raises(ew.ExportError, match="no column"):
        ew.read_markets(tmp_path)


def test_real_export_includes_markets_when_the_file_exists(tmp_path):
    data = Path(__file__).resolve().parent.parent / "data"
    if not (data / "markets.csv").is_file():
        pytest.skip("no data/markets.csv")
    out = tmp_path / "economy.json"
    assert ew.main(["--data", str(data), "--out", str(out)]) == 0
    w = json.loads(out.read_text())
    n = len(w["months"])
    assert all(len(w["markets"][c]) == n for c in ew.MARKET_COLUMNS)
    i = w["months"].index("2009-03-01")
    assert w["markets"]["sp_price"][i] == 757.13
    last = w["months"].index(w["meta"]["latest_complete_month"])
    assert all(w["markets"][c][last] is not None for c in ew.MARKET_COLUMNS)

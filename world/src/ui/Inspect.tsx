import { DRIVES_FROM_YOY, formatValue, formatYoy, LEVEL_NAME, monthLabel, RATE_NAME, readAt, STATUS_TEXT, world } from "../data";
import { INDICATORS, INFO } from "../config";
import { useStore } from "../store";
import { Sparkline } from "./Sparkline";

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10 < 4 ? n % 10 : 0]}`;
}

function rankText(p: number): string {
  if (p <= 0) return "Lowest month in the data (used only to size the buildings)";
  if (p >= 1) return "Highest month in the data (used only to size the buildings)";
  return `${ordinal(Math.max(1, Math.round(p * 100)))} percentile (used only to size the buildings)`;
}

export function Inspect() {
  const i = useStore((s) => Math.floor(s.t));
  const selected = useStore((s) => s.selected);
  const select = useStore((s) => s.select);
  const list = (
    <ul className="indicators">
      {INDICATORS.map((ind) => {
        const s = world.series[ind.id];
        return (
          <li key={ind.id}>
            <button className={`chip${selected === ind.id ? " on" : ""}`} onClick={() => select(ind.id)}>
              <span>{s?.label ?? ind.id}</span>
              <small>{ind.district}</small>
            </button>
          </li>
        );
      })}
    </ul>
  );

  if (!selected || !world.series[selected]) {
    return (
      <aside className="inspect panel">
        <h2>Inspect</h2>
        <p className="muted">Click anything in the city, or pick an indicator below.</p>
        {list}
      </aside>
    );
  }

  const s = world.series[selected];
  const info = INFO[selected];
  const r = readAt(selected, i);
  const inflation = DRIVES_FROM_YOY.has(selected);
  return (
    <aside className="inspect panel">
      <div className="row">
        <h2>{s.label}</h2>
        <button className="btn small" onClick={() => select(null)} aria-label="Close">
          Close
        </button>
      </div>
      <div className={`big${r.ghost ? " ghost" : ""}`}>
        {inflation ? (r.yoy === null ? "No reading" : `${r.yoy.toFixed(1)}% ${RATE_NAME[selected] ?? "growth"}`) : formatValue(selected, r.value)}
      </div>
      {inflation && !r.ghost && <div className="muted small">{LEVEL_NAME[selected] ?? "Level"}: {formatValue(selected, r.value)}</div>}
      <div className="muted">{monthLabel(world.months[i])}</div>
      {r.ghost && r.asOf && (
        <p className="warn">
          No reading has been published for this month. The city is showing the last published value, from {monthLabel(r.asOf)}.
        </p>
      )}
      {!r.ghost && !inflation && <div className="yoy">{formatYoy(s.kind, r.yoy)}</div>}
      <Sparkline values={s.value} index={i} />
      <div className="muted small">Last 10 years · {s.units}</div>
      <dl>
        <dt>How this month's value was made</dt>
        <dd>{STATUS_TEXT[r.status]}</dd>
        <dt>Release frequency</dt>
        <dd>{s.frequency}</dd>
        <dt>Rank since 1990</dt>
        <dd>{r.ghost ? "n/a" : rankText(r.pct)}</dd>
      </dl>
      {info && <p className="shows">{info.shows}</p>}
      {info?.caveat && <p className="warn">{info.caveat}</p>}
      <a href={s.fred_url} target="_blank" rel="noreferrer">
        Source: FRED ({selected}) ↗
      </a>
    </aside>
  );
}

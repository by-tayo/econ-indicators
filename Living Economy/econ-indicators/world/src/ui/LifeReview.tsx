import { useState } from "react";
import { monthLabel, world } from "../data";
import { money } from "../life/calc";
import { worldEcon as E } from "../life/econ";
import { useLife } from "../life/lifeStore";
import { explain, hardestMonths, title } from "../life/review";
import type { Life } from "../life/types";
import { useStore } from "../store";

const W = 640;
const H = 220;
const PAD = { l: 52, r: 12, t: 12, b: 24 };

function Chart({ you, auto }: { you: Life; auto: Life }) {
  const hy = you.history;
  const ha = auto.history;
  const m0 = you.startM;
  const m1 = Math.max(hy[hy.length - 1]?.m ?? m0 + 1, m0 + 1);
  const vals = [...hy.map((h) => h.real), ...ha.filter((h) => h.m <= m1).map((h) => h.real), 0];
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const x = (m: number) => PAD.l + ((m - m0) / (m1 - m0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / Math.max(1, hi - lo)) * (H - PAD.t - PAD.b);
  const line = (h: Life["history"]) => h.filter((p) => p.m <= m1).map((p, i) => `${i ? "L" : "M"}${x(p.m).toFixed(1)},${y(p.real).toFixed(1)}`).join(" ");
  const bands: [number, number][] = [];
  let s = -1;
  for (let m = m0; m <= m1; m++) {
    if (E.recession(m) === 1 && s < 0) s = m;
    if ((E.recession(m) !== 1 || m === m1) && s >= 0) {
      bands.push([s, m]);
      s = -1;
    }
  }
  const years: number[] = [];
  for (let m = m0; m <= m1; m++) if ((m - m0) % 60 === 0) years.push(m);
  const last = hy[hy.length - 1];
  const lastAuto = ha.filter((p) => p.m <= m1).pop();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Net worth in start-year dollars. You finished at ${money(last?.real ?? 0)}. The calm default plan on the same seed finished at ${money(lastAuto?.real ?? 0)}.`}>
      {bands.map(([a, b]) => (
        <rect key={a} x={x(a)} y={PAD.t} width={Math.max(2, x(b) - x(a))} height={H - PAD.t - PAD.b} fill="#c0392b" opacity={0.13} />
      ))}
      <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="#8d93a3" strokeDasharray="3 3" />
      <text x={PAD.l - 6} y={y(hi) + 4} textAnchor="end" fontSize="11" fill="#5b6478">{money(hi)}</text>
      <text x={PAD.l - 6} y={y(lo) + 4} textAnchor="end" fontSize="11" fill="#5b6478">{money(lo)}</text>
      {years.map((m) => (
        <text key={m} x={x(m)} y={H - 6} textAnchor="middle" fontSize="11" fill="#5b6478">{world.months[m].slice(0, 4)}</text>
      ))}
      <path d={line(ha)} fill="none" stroke="#8d93a3" strokeWidth="2" strokeDasharray="5 4" />
      <path d={line(hy)} fill="none" stroke="#1d2433" strokeWidth="2.5" />
      {you.events.filter((e) => e.kind === "layoff").map((e) => (
        <circle key={e.m} cx={x(e.m)} cy={H - PAD.b - 4} r={4} fill="#c0392b"><title>Laid off, {monthLabel(world.months[e.m])}</title></circle>
      ))}
    </svg>
  );
}

function Bar({ label, v, max }: { label: string; v: number; max: number }) {
  return (
    <div className="sbar">
      <span>{label}</span>
      <div className="bar"><span style={{ width: `${(v / max) * 100}%` }} /></div>
      <b>{v.toFixed(0)}<small> / {max}</small></b>
    </div>
  );
}

export function LifeReview() {
  const final = useLife((s) => s.final);
  const again = useLife((s) => s.again);
  const setMode = useStore((s) => s.setMode);
  const [copied, setCopied] = useState(false);
  if (!final) return null;
  const { life, auto, score: s, autoScore: a, link } = final;
  const url = `${location.origin}${location.pathname}#run=${link}`;
  const gap = s.total - a.total;
  const why = life.over === "bankrupt" ? explain(life, E) : [];
  const hard = hardestMonths(life, E);
  const years = (life.history.length / 12).toFixed(1);
  const end = life.history[life.history.length - 1];
  const parts: string[] = [];
  if (end) {
    if (end.cash > 0) parts.push(`${money(end.cash)} in cash`);
    if (end.stocks > 0) parts.push(`${money(end.stocks)} in stocks`);
    if (end.bonds > 0) parts.push(`${money(end.bonds)} in bonds`);
    if (life.home) parts.push(`${money(end.equity)} of equity in a home worth ${money(life.home.value)}`);
  }
  const holdings = parts.join(", ");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      window.prompt("Copy this link", url);
    }
  };

  return (
    <div className="review-back">
      <div className="review panel" role="dialog" aria-modal="true" aria-labelledby="rv-title">
        <div className="kicker">
          {life.setup.startYear} to {world.months[Math.max(0, life.m - 1)].slice(0, 4)} · {years} years · seed {life.setup.seed}
        </div>
        <h2 id="rv-title">{title(s, life)}</h2>
        <div className="scorebig">
          <b>{s.total.toFixed(0)}</b>
          <span> / 100</span>
          <p className="muted small">
            {life.over === "bankrupt"
              ? "The run ended in bankruptcy, which caps the score at 20."
              : gap >= 1
                ? `${gap.toFixed(0)} points better than the calm default plan on the same seed (${a.total.toFixed(0)}).`
                : gap <= -1
                  ? `${Math.abs(gap).toFixed(0)} points behind the calm default plan on the same seed (${a.total.toFixed(0)}).`
                  : `About level with the calm default plan on the same seed (${a.total.toFixed(0)}).`}
          </p>
        </div>
        <Bar label="Wealth" v={s.wealth} max={50} />
        <Bar label="Wellbeing" v={s.wellbeing} max={30} />
        <Bar label="Resilience" v={s.resilience} max={20} />

        <h3>Net worth in {life.setup.startYear} dollars</h3>
        <Chart you={life} auto={auto} />
        <p className="legend small">
          <span><i className="sw solid" /> You</span> <span><i className="sw dash" /> Calm default plan, same dice</span> <span><i className="sw rec" /> Recession</span> <span><i className="sw dot" /> Layoff</span>
        </p>

        {why.length > 0 && (
          <>
            <h3>What went wrong</h3>
            <ul className="why">{why.map((w) => <li key={w}>{w}</li>)}</ul>
          </>
        )}

        <h3>Your run</h3>
        <ul className="facts">
          <li>Layoffs: {life.layoffs}. Months out of work: {s.monthsUnemployed}.</li>
          <li>Interest paid on debt: {money(s.interestPaid)}.</li>
          <li>Average wellbeing: {s.avgWb.toFixed(0)} of 100.</li>
          {holdings && <li>At the end you held {holdings}.</li>}
          {hard.map((h) => (
            <li key={h.m}><b>{monthLabel(world.months[h.m], true)}.</b> {h.text}</li>
          ))}
        </ul>

        <div className="row wrap">
          <button className="btn primary" onClick={copy}>{copied ? "Link copied" : "Copy link to this run"}</button>
          <button className="btn" onClick={again}>Play again</button>
          <button className="btn" onClick={() => setMode("explore")}>Back to the city</button>
        </div>
        <p className="muted small">A hypothetical life, not a forecast. The link replays this exact run from its seed and your decisions.</p>
      </div>
    </div>
  );
}

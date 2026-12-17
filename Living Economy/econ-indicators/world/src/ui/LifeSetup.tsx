import { useMemo, useState } from "react";
import { monthLabel } from "../data";
import { money, priceIndex } from "../life/calc";
import { worldEcon as E } from "../life/econ";
import { useLife } from "../life/lifeStore";
import { ARCHETYPES, HORIZONS, RULE_NOTES, START_YEARS } from "../life/rules";
import type { Archetype } from "../life/types";
import { useStore } from "../store";

const newSeed = () => Math.floor(Math.random() * 1_000_000_000);

export function LifeSetup() {
  const prefill = useLife((s) => s.prefill);
  const begin = useLife((s) => s.begin);
  const setMode = useStore((s) => s.setMode);
  const [year, setYear] = useState(prefill?.startYear ?? 2000);
  const [arch, setArch] = useState<Archetype>(prefill?.arch ?? "office");
  const [horizon, setHorizon] = useState<number>(prefill?.horizonYears ?? 15);
  const [seed, setSeed] = useState(prefill?.seed ?? newSeed());

  const m = E.monthIndex(`${year}-01`);
  const ctx = useMemo(
    () => ({
      ur: E.unrate(m),
      infl: E.inflation(m),
      ff: E.fedfunds(m),
      rec: E.recession(m),
      pr: priceIndex(E, m),
    }),
    [m],
  );

  return (
    <div className="splash life-setup" role="dialog" aria-modal="true" aria-label="Time Machine setup">
      <div className="setup-card">
        <h1>Time Machine</h1>
        <p>
          You are 22. Pick the year you start, then live your money forward month by month through the real US economy. Recessions, rate hikes and inflation are the ones that actually happened.
        </p>

        <div className="field">
          <label htmlFor="year">Start year</label>
          <div className="row center">
            <input id="year" type="range" min={START_YEARS[0]} max={START_YEARS[START_YEARS.length - 1]} value={year} onChange={(e) => setYear(Number(e.target.value))} />
            <b className="yearbig">{year}</b>
          </div>
          <p className="muted small">
            {monthLabel(E.months[m])}: unemployment {ctx.ur.toFixed(1)}%, inflation {ctx.infl.toFixed(1)}%, federal funds rate {ctx.ff.toFixed(2)}%.
          </p>
        </div>

        <div className="field">
          <span className="lab">Where you start</span>
          <div className="cards">
            {(Object.keys(ARCHETYPES) as Archetype[]).map((id) => {
              const a = ARCHETYPES[id];
              return (
                <button key={id} className={`archcard${arch === id ? " on" : ""}`} aria-pressed={arch === id} onClick={() => setArch(id)}>
                  <b>{a.label}</b>
                  <span>{a.blurb}</span>
                  <span className="nums">
                    Pay {money(a.salary * ctx.pr)} a year
                    <br />
                    {a.loans ? `Student loans ${money(a.loans * ctx.pr)}` : "No student loans"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="muted small">Amounts are in {year} dollars, scaled from today's with CPI.</p>
        </div>

        <div className="row center wrap">
          <label className="inline">
            Length
            <select value={horizon} onChange={(e) => setHorizon(Number(e.target.value))}>
              {HORIZONS.map((h) => (
                <option key={h} value={h}>
                  {h === 0 ? "To the latest data" : `${h} years`}
                </option>
              ))}
            </select>
          </label>
          <label className="inline">
            Seed
            <input className="seed" type="number" min={0} max={999999999} value={seed} onChange={(e) => setSeed(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
          </label>
          <button className="btn small" onClick={() => setSeed(newSeed())}>
            Roll new
          </button>
        </div>
        <p className="muted small">The seed decides which car breaks down and when. The same seed gives the same dice to anyone, so you can compare choices.</p>

        <div className="row center">
          <button className="btn primary big" onClick={() => begin({ seed, startYear: year, arch, horizonYears: horizon })}>
            Start living
          </button>
          <button className="btn big ghost" onClick={() => setMode("explore")}>
            Back to the city
          </button>
        </div>

        <details className="how">
          <summary>How this works: what is real and what is a game rule</summary>
          <ul>
            {RULE_NOTES.map((n) => (
              <li key={n.title}>
                <span className={`tagk ${n.kind}`}>{n.kind === "data" ? "Real data" : "Game rule"}</span> <b>{n.title}.</b> {n.text}
              </li>
            ))}
          </ul>
          <p className="muted small">Hypothetical lives, not forecasts. Nothing here predicts what will happen to anyone.</p>
        </details>
      </div>
    </div>
  );
}

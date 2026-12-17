import { useMemo } from "react";
import { INDICATORS } from "../config";
import { findAnalogs, formatDriver, monthLabel, quantileRaw, world } from "../data";
import { useStore } from "../store";

export function Sandbox() {
  const dials = useStore((s) => s.dials);
  const rain = useStore((s) => s.sandboxRain);
  const { setDial, resetDials, setSandboxRain, setMode } = useStore.getState();
  const analogs = useMemo(() => findAnalogs(dials), [dials]);

  return (
    <aside className="sandbox panel">
      <div className="hypo-flag">HYPOTHETICAL</div>
      <h2>Sandbox</h2>
      <p className="muted small">
        Move the dials to build a city that never happened. There is no model behind this: nothing here is a forecast, and the dials do not cause one another to move.
      </p>
      <div className="dials">
        {INDICATORS.map((ind) => {
          const p = dials[ind.id] ?? 0.5;
          return (
            <label key={ind.id} className="dial">
              <span className="dl">
                {world.series[ind.id].label}
                <b>{formatDriver(ind.id, quantileRaw(ind.id, p))}</b>
              </span>
              <input type="range" min={0} max={1} step={0.01} value={p} onChange={(e) => setDial(ind.id, Number(e.target.value))} aria-label={world.series[ind.id].label} />
            </label>
          );
        })}
      </div>
      <label className="check">
        <input type="checkbox" checked={rain} onChange={(e) => setSandboxRain(e.target.checked)} /> Recession weather (your choice)
      </label>
      <div className="row">
        <button className="btn" onClick={resetDials}>
          Reset to this month
        </button>
        <button className="btn" onClick={() => setMode("explore")}>
          Back to history
        </button>
      </div>
      <h3>Closest real months</h3>
      <p className="muted small">By rank across all ten dials. This only describes what the past looked like. It says nothing about what happens next.</p>
      <ol className="analogs">
        {analogs.map((a) => (
          <li key={a.month}>
            <b>{monthLabel(a.month)}</b>
            <span>{a.recession === 1 ? "during an NBER recession" : "not in a recession"} · gap {(a.distance * 100).toFixed(0)} pts</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

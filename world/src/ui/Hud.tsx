import { monthLabel, world } from "../data";
import { PRESETS, PRESET_ORDER } from "../camera";
import { useStore } from "../store";

export function Hud() {
  const i = useStore((s) => Math.floor(s.t));
  const mode = useStore((s) => s.mode);
  const flyTo = useStore((s) => s.flyTo);
  const flag = world.recession[i];
  const badge =
    flag === 1
      ? { text: "NBER recession", cls: "rec" }
      : flag === 0
        ? { text: "Not in an NBER recession", cls: "ok" }
        : { text: "NBER has not dated this month yet", cls: "unk" };
  return (
    <div className="hud panel">
      <div className="kicker">The Living Economy</div>
      {mode === "sandbox" ? (
        <>
          <div className="date hypo-title">Hypothetical city</div>
          <div className="badge hypo">You set the dials</div>
        </>
      ) : (
        <>
          <div className="date">{monthLabel(world.months[i])}</div>
          <div className={`badge ${badge.cls}`}>{badge.text}</div>
        </>
      )}
      <div className="fly">
        {PRESET_ORDER.map((k) => (
          <button key={k} className="chip mini" onClick={() => flyTo(k)}>
            {PRESETS[k].label}
          </button>
        ))}
      </div>
      <p className="note">{mode === "sandbox" ? "Nothing here is real data. Hover the labels to see the values you chose." : "An interpretation of FRED data. Click anything to see the real numbers."}</p>
    </div>
  );
}

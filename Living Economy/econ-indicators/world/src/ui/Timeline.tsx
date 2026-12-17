import { lastIndex, monthIndex, monthLabel, world } from "../data";
import { useStore } from "../store";

const SPEEDS = [
  { label: "Slow", value: 4 },
  { label: "Normal", value: 12 },
  { label: "Fast", value: 36 },
];

export function Timeline() {
  const t = useStore((s) => s.t);
  const playing = useStore((s) => s.playing);
  const speed = useStore((s) => s.speed);
  const { setT, setPlaying, setSpeed, jumpToNextRecession } = useStore.getState();

  const i = Math.floor(t);
  const pos = (idx: number) => `${(Math.max(0, Math.min(lastIndex, idx)) / lastIndex) * 100}%`;

  const years = [];
  for (let y = 1990; y <= 2020; y += 10) years.push({ y, idx: monthIndex(`${y}-01`) });

  return (
    <div className="timeline panel">
      <div className="controls">
        <button className="btn primary" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
          {playing ? "Pause" : "Play"}
        </button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Playback speed">
          {SPEEDS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button className="btn" onClick={jumpToNextRecession}>
          Next recession
        </button>
        <span className="hint">Space play · ← → month · Shift + ← → year</span>
      </div>
      <div className="track">
        {world.recessions.map((r) => {
          const a = monthIndex(r.start.slice(0, 7));
          const b = monthIndex(r.end.slice(0, 7));
          if (a < 0 || b < 0) return null;
          return (
            <div
              key={r.start}
              className="band"
              style={{ left: pos(a), width: `calc(${pos(b + 1)} - ${pos(a)})` }}
              title={`Recession ${monthLabel(r.start.slice(0, 7) + "-01", true)} to ${monthLabel(r.end.slice(0, 7) + "-01", true)}`}
            />
          );
        })}
        <input
          type="range"
          min={0}
          max={lastIndex}
          step={1}
          value={Math.min(i, lastIndex)}
          onChange={(e) => {
            setPlaying(false);
            setT(Number(e.target.value));
          }}
          aria-label="Month"
          aria-valuetext={monthLabel(world.months[i])}
        />
      </div>
      <div className="years">
        {years.map(({ y, idx }) => (
          <span key={y} style={{ left: pos(idx) }}>
            {y}
          </span>
        ))}
        <span style={{ left: "100%" }}>{world.meta.latest_complete_month.slice(0, 4)}</span>
      </div>
    </div>
  );
}

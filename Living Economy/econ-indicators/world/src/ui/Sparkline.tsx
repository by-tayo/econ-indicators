/** Last `window` months of one series as a small line, with the current month marked. */
export function Sparkline({ values, index, window = 120 }: { values: (number | null)[]; index: number; window?: number }) {
  const start = Math.max(0, index - window + 1);
  const pts: { x: number; y: number }[] = [];
  for (let k = start; k <= index; k++) {
    const v = values[k];
    if (v !== null && v !== undefined) pts.push({ x: k - start, y: v });
  }
  if (pts.length < 2) return <div className="spark empty">Not enough readings to draw a line</div>;
  const W = 280;
  const H = 56;
  const ys = pts.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const span = hi - lo || 1;
  const X = (x: number) => (x / (index - start || 1)) * (W - 8) + 4;
  const Y = (y: number) => H - 6 - ((y - lo) / span) * (H - 12);
  const d = pts.map((p, n) => `${n === 0 ? "M" : "L"}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
  const cur = pts[pts.length - 1];
  const isCurrent = cur.x === index - start;
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Last ten years of this indicator">
      <path d={d} fill="none" stroke="#1d2433" strokeWidth="1.6" strokeLinejoin="round" />
      {isCurrent && <circle cx={X(cur.x)} cy={Y(cur.y)} r="3.5" fill="#e8a33d" stroke="#1d2433" />}
    </svg>
  );
}

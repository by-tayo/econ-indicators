import { Html } from "@react-three/drei";
import { DRIVES_FROM_YOY, formatDriver, formatValue, monthLabel, quantileRaw, RATE_NAME, readAt } from "../data";
import { useStore } from "../store";

/** Floating label: what this object is, and its actual reading for the month on screen. */
export function Tag({ id, title, position }: { id: string; title: string; position: [number, number, number] }) {
  const i = useStore((s) => Math.floor(s.t));
  const mode = useStore((s) => s.mode);
  const dial = useStore((s) => s.dials[id]);

  if (mode === "sandbox") {
    return (
      <Html position={position} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="tag hypo">
          <b>{title}</b>
          <span>{formatDriver(id, quantileRaw(id, dial ?? 0.5))} · hypothetical</span>
        </div>
      </Html>
    );
  }

  const r = readAt(id, i);
  let ghost = r.ghost;
  let text = r.ghost ? `No reading this month${r.asOf ? ` · last ${monthLabel(r.asOf, true)}` : ""}` : formatValue(id, r.value);
  if (DRIVES_FROM_YOY.has(id)) {
    if (r.yoy === null) {
      ghost = true;
      text = "No year-over-year reading";
    } else {
      ghost = false;
      text = `${r.yoy.toFixed(1)}% ${RATE_NAME[id] ?? "growth"} vs a year earlier`;
    }
  }
  return (
    <Html position={position} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className={`tag${ghost ? " ghost" : ""}`}>
        <b>{title}</b>
        <span>{text}</span>
      </div>
    </Html>
  );
}

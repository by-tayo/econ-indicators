import { INDICATORS } from "../config";
import { DRIVES_FROM_YOY, formatValue, formatYoy, monthLabel, readAt, STATUS_TEXT, world } from "../data";
import { useStore } from "../store";

/** The same readings as the city, as a plain table. Works without WebGL and with a screen reader. */
export function DataTable({ onClose, full }: { onClose?: () => void; full?: boolean }) {
  const i = useStore((s) => Math.floor(s.t));
  const flag = world.recession[i];
  return (
    <section className={`datatable panel${full ? " full" : ""}`} aria-label="Economic indicators for the selected month">
      <div className="row between">
        <h2>
          {monthLabel(world.months[i])}
          <small>{flag === 1 ? " · NBER recession" : flag === 0 ? " · not in an NBER recession" : " · NBER has not dated this month yet"}</small>
        </h2>
        {onClose && (
          <button className="btn small" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Indicator</th>
            <th scope="col">Reading</th>
            <th scope="col">Change vs a year earlier</th>
            <th scope="col">How the value was made</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {INDICATORS.map(({ id }) => {
            const s = world.series[id];
            const r = readAt(id, i);
            return (
              <tr key={id}>
                <th scope="row">{s.label}</th>
                <td>{r.ghost ? `No reading (last: ${r.asOf ? monthLabel(r.asOf, true) : "none"})` : formatValue(id, r.value)}</td>
                <td>{r.ghost ? "n/a" : formatYoy(s.kind, r.yoy)}{DRIVES_FROM_YOY.has(id) && r.yoy !== null ? " (the city draws this rate)" : ""}</td>
                <td>{STATUS_TEXT[r.status]}</td>
                <td>
                  <a href={s.fred_url} target="_blank" rel="noreferrer">
                    FRED {id}
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">An interpretation of FRED data, 1990 to today. Not a forecast.</p>
    </section>
  );
}

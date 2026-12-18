import { useLife } from "../life/lifeStore";
import { useStore, type Mode } from "../store";

const MODES: { id: Mode; label: string }[] = [
  { id: "explore", label: "Explore" },
  { id: "story", label: "Story" },
  { id: "sandbox", label: "Sandbox" },
  { id: "life", label: "Time Machine" },
];

export function ModeBar() {
  const mode = useStore((s) => s.mode);
  const sound = useStore((s) => s.sound);
  const setMode = useStore((s) => s.setMode);
  const setSound = useStore((s) => s.setSound);
  const dataView = useStore((s) => s.dataView);
  const setDataView = useStore((s) => s.setDataView);
  return (
    <div className="modebar panel" role="tablist" aria-label="Mode">
      {MODES.map((m) => (
        <button key={m.id} role="tab" aria-selected={mode === m.id} className={`seg${mode === m.id ? " on" : ""}`} onClick={() => {
            setMode(m.id);
            if (m.id === "life") useLife.getState().enter();
          }}>
          {m.label}
        </button>
      ))}
      <span className="divider" />
      <button className={`seg${dataView ? " on" : ""}`} aria-pressed={dataView} onClick={() => setDataView(!dataView)} title="The same readings as a plain table">
        Data
      </button>
      <button className={`seg${sound ? " on" : ""}`} aria-pressed={sound} onClick={() => setSound(!sound)} title="Ambient sound follows consumer spending growth and rain. Off by default.">
        {sound ? "Sound on" : "Sound off"}
      </button>
    </div>
  );
}

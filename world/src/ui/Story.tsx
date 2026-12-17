import { monthLabel } from "../data";
import { CHAPTERS, renderCaption } from "../story";
import { useStore } from "../store";

export function Story() {
  const chapter = useStore((s) => s.chapter);
  const beat = useStore((s) => s.beat);
  const { startChapter, gotoBeat, setMode } = useStore.getState();
  const ch = CHAPTERS[chapter];
  const b = ch.beats[beat];
  const lastBeat = beat === ch.beats.length - 1;
  const lastChapter = chapter === CHAPTERS.length - 1;

  return (
    <aside className="story panel" aria-live="polite">
      <div className="kicker">Guided story · chapter {chapter + 1} of {CHAPTERS.length}</div>
      <select value={chapter} onChange={(e) => startChapter(Number(e.target.value))} aria-label="Chapter">
        {CHAPTERS.map((c, i) => (
          <option key={c.id} value={i}>
            {c.title}
          </option>
        ))}
      </select>
      <p className="muted small">{ch.blurb}</p>
      <div className="beatdate">{monthLabel(b.month + "-01")}</div>
      <p className="caption">{renderCaption(b.text, b.month)}</p>
      <div className="dots" aria-hidden>
        {ch.beats.map((_, i) => (
          <span key={i} className={i === beat ? "on" : ""} />
        ))}
      </div>
      <div className="row">
        <button className="btn" disabled={beat === 0} onClick={() => gotoBeat(chapter, beat - 1)}>
          Back
        </button>
        {!lastBeat ? (
          <button className="btn primary" onClick={() => gotoBeat(chapter, beat + 1)}>
            Next
          </button>
        ) : !lastChapter ? (
          <button className="btn primary" onClick={() => startChapter(chapter + 1)}>
            Next chapter
          </button>
        ) : (
          <button className="btn primary" onClick={() => setMode("explore")}>
            Explore freely
          </button>
        )}
        <button className="btn" onClick={() => setMode("explore")}>
          Exit
        </button>
      </div>
    </aside>
  );
}

import { Suspense, lazy, useEffect, useState } from "react";
import { world, readDriver } from "./data";
import { useStore } from "./store";
import { gloom } from "./scene/shared";
import { startAudio, stopAudio, updateAudio } from "./audio";
import { ErrorBoundary, webglAvailable } from "./ErrorBoundary";
import { DataTable } from "./ui/DataTable";
import { Hud } from "./ui/Hud";
import { Inspect } from "./ui/Inspect";
import { ModeBar } from "./ui/ModeBar";
import { Sandbox } from "./ui/Sandbox";
import { Story } from "./ui/Story";
import { Timeline } from "./ui/Timeline";
import { LifeMode } from "./ui/LifeMode";
import { useLife } from "./life/lifeStore";

// the 3D code (three.js and friends) loads after the interface, in its own file
const World = lazy(() => import("./scene/World"));

export default function App() {
  const started = useStore((s) => s.started);
  const playing = useStore((s) => s.playing);
  const mode = useStore((s) => s.mode);
  const sound = useStore((s) => s.sound);
  const dataView = useStore((s) => s.dataView);
  const [no3d, setNo3d] = useState(() => !webglAvailable());
  const [reason, setReason] = useState<string | null>(null);

  const fallBack = (why: string) => {
    setReason(why);
    setNo3d(true);
  };

  // playback clock
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      useStore.getState().tick(Math.min(0.1, (now - prev) / 1000));
      prev = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Time Machine clock
  useEffect(() => {
    if (mode !== "life") return;
    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      useLife.getState().tick(Math.min(0.1, (now - prev) / 1000));
      prev = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  // a shared link opens straight to that run's review
  useEffect(() => {
    const hit = window.location.hash.match(/run=([A-Za-z0-9_-]+)/);
    if (!hit) return;
    if (useLife.getState().openLink(hit[1])) {
      const st = useStore.getState();
      st.start();
      st.setMode("life");
    }
  }, []);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.tagName === "SELECT" || (el?.tagName === "INPUT" && (el as HTMLInputElement).type !== "range")) return;
      const st = useStore.getState();
      if (e.key === "Escape") {
        st.select(null);
        st.setDataView(false);
        return;
      }
      if (st.mode === "sandbox" || st.mode === "life") return;
      if (e.code === "Space") {
        e.preventDefault();
        st.setPlaying(!st.playing);
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        st.setPlaying(false);
        st.step((e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 12 : 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ambient sound: mood follows consumer spending growth, rain follows the recession weather
  useEffect(() => {
    if (!sound) {
      stopAudio();
      return;
    }
    startAudio();
    const id = window.setInterval(() => {
      const st = useStore.getState();
      const sentiment = st.mode === "sandbox" ? (st.dials.PCE ?? 0.5) : readDriver("PCE", Math.floor(st.t)).pct;
      updateAudio(sentiment, gloom.value);
    }, 400);
    return () => window.clearInterval(id);
  }, [sound]);

  if (no3d) {
    return (
      <main className="nowebgl">
        <h1>The Living Economy</h1>
        <p className="warn">
          {reason ?? "This browser or device could not start 3D graphics."} Here is the same data as a table. Use the timeline to move through the months.
        </p>
        <DataTable full />
        <Timeline />
      </main>
    );
  }

  return (
    <>
      <ErrorBoundary onError={fallBack}>
        <Suspense fallback={<div className="loading">Building the city…</div>}>
          <World onContextLost={() => fallBack("The graphics context was lost.")} />
        </Suspense>
      </ErrorBoundary>
      {mode === "sandbox" && <div className="hypo-frame" aria-hidden />}
      <Hud />
      <ModeBar />
      {dataView && <DataTable onClose={() => useStore.getState().setDataView(false)} />}
      {mode === "explore" && !dataView && <Inspect />}
      {mode === "story" && (
        <>
          <Story />
          {!dataView && <Inspect />}
        </>
      )}
      {mode === "sandbox" && <Sandbox />}
      {mode === "life" && <LifeMode />}
      {mode !== "sandbox" && mode !== "life" && <Timeline />}
      {!started && (
        <div className="splash">
          <h1>The Living Economy</h1>
          <p>
            A small city built from {Object.keys(world.series).length} US economic indicators from FRED, 1990 to today. Scrub the timeline,
            watch recessions roll in as rain, and click anything to see the real number behind it.
          </p>
          <p className="muted">{world.meta.notes[0]}</p>
          <div className="row center">
            <button
              className="btn primary big"
              onClick={() => {
                const st = useStore.getState();
                st.start();
                st.startChapter(0);
              }}
            >
              Take the guided story
            </button>
            <button className="btn big" onClick={() => useStore.getState().start()}>
              Explore freely
            </button>
            <button
              className="btn big"
              onClick={() => {
                const st = useStore.getState();
                st.start();
                st.setMode("life");
                useLife.getState().enter();
              }}
            >
              Live it: Time Machine
            </button>
          </div>
        </div>
      )}
    </>
  );
}

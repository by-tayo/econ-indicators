import { create } from "zustand";
import { useStore } from "../store";
import { headline, type Headline } from "./headlines";
import { worldEcon as E } from "./econ";
import { autopilot, replay, Session } from "./engine";
import { score, type Score } from "./review";
import { decodeRun, encodeRun } from "./runlog";
import type { Life, Policy, RunLog, Setup } from "./types";

export type Phase = "setup" | "play" | "review";

export interface Final {
  life: Life;
  auto: Life;
  score: Score;
  autoScore: Score;
  log: RunLog;
  link: string;
}

export interface NewsItem extends Headline {
  m: number;
}

const SPEEDS = [2, 5, 12] as const; // months per second
const SKIP_SPEED = 30;

let session: Session | null = null;
let acc = 0;

interface LifeState {
  phase: Phase;
  /** bumps whenever the session changes, so panels re-render */
  version: number;
  running: boolean;
  speedIdx: number;
  skipping: boolean;
  news: NewsItem[];
  final: Final | null;
  /** a setup to prefill when starting over from a shared run */
  prefill: Setup | null;

  enter: () => void;
  begin: (s: Setup) => void;
  tick: (dt: number) => void;
  setRunning: (r: boolean) => void;
  setSpeed: (i: number) => void;
  skipToEvent: () => void;
  decide: (c: number) => void;
  setPolicy: (p: Policy) => void;
  buyHome: () => boolean;
  sellHome: () => boolean;
  finish: () => void;
  openLink: (text: string) => boolean;
  again: () => void;
}

export const getSession = () => session;
export const SPEED_LABELS = ["1x", "2x", "4x"];

function syncCity() {
  if (!session) return;
  const L = session.life;
  const shown = Math.max(L.startM, Math.min(E.lastIndex, L.pending ? L.pending.m : L.m - 1));
  useStore.setState({ t: shown, playing: false, goal: null });
}

function makeFinal(log: RunLog, life: Life): Final {
  const auto = autopilot(log.setup, E);
  return { life, auto, score: score(life), autoScore: score(auto), log, link: encodeRun(log) };
}

export const useLife = create<LifeState>((set, get) => ({
  phase: "setup",
  version: 0,
  running: false,
  speedIdx: 1,
  skipping: false,
  news: [],
  final: null,
  prefill: null,

  enter: () => {
    // coming back to the mode keeps a game in progress; otherwise show the setup screen
    if (!session && get().phase !== "review") set({ phase: "setup" });
  },
  begin: (setup) => {
    session = new Session(setup, E);
    acc = 0;
    set({ phase: "play", final: null, news: [], running: false, skipping: false, version: get().version + 1, prefill: null });
    useStore.setState({ t: session.life.startM, playing: false, goal: null });
    useStore.getState().flyTo("you");
  },
  tick: (dt) => {
    if (!session || get().phase !== "play" || !get().running) return;
    const L = session.life;
    if (L.over) return get().finish();
    acc += dt * (get().skipping ? SKIP_SPEED : SPEEDS[get().speedIdx]);
    let changed = false;
    while (acc >= 1 && !L.pending && !L.over) {
      acc -= 1;
      session.advance();
      changed = true;
      if (!L.pending) {
        const h = headline(E, L.m - 1);
        if (h) set({ news: [{ ...h, m: L.m - 1 }, ...get().news].slice(0, 4) });
      }
    }
    if (L.pending || L.over) {
      acc = 0;
      set({ running: false, skipping: false });
    }
    if (changed || L.pending) {
      syncCity();
      set({ version: get().version + 1 });
      if (L.pending?.kind === "layoff") useStore.getState().flyTo("employment");
    }
    if (L.over) get().finish();
  },
  setRunning: (running) => {
    if (!session || session.life.pending || session.life.over) return;
    acc = 0;
    set({ running, skipping: false });
  },
  setSpeed: (speedIdx) => set({ speedIdx }),
  skipToEvent: () => {
    if (!session || session.life.pending || session.life.over) return;
    acc = 0;
    set({ running: true, skipping: true });
  },
  decide: (c) => {
    if (!session) return;
    session.decide(c);
    syncCity();
    set({ version: get().version + 1 });
    useStore.getState().flyTo("you");
  },
  setPolicy: (p) => {
    if (!session || session.life.pending) return;
    session.setPolicy(p);
    set({ version: get().version + 1 });
  },
  buyHome: () => {
    if (!session || !session.buyHome()) return false;
    set({ version: get().version + 1 });
    return true;
  },
  sellHome: () => {
    if (!session || !session.sellHome()) return false;
    set({ version: get().version + 1 });
    return true;
  },
  finish: () => {
    if (!session) return;
    const life = session.life;
    set({ phase: "review", running: false, skipping: false, final: makeFinal(session.log, life), version: get().version + 1 });
    useStore.getState().flyTo("overview");
  },
  openLink: (text) => {
    const log = decodeRun(text);
    if (!log) return false;
    session = null;
    const life = replay(log.setup, log.decisions, E);
    set({ phase: "review", running: false, final: makeFinal(log, life), prefill: log.setup, version: get().version + 1 });
    useStore.setState({ t: Math.max(0, life.m - 1), playing: false, goal: null });
    return true;
  },
  again: () => {
    const s = get().final?.log.setup ?? null;
    session = null;
    set({ phase: "setup", final: null, running: false, prefill: s, news: [], version: get().version + 1 });
  },
}));

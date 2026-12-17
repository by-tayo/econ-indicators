import { create } from "zustand";
import { PRESETS, type Pose, type PresetKey } from "./camera";
import { CHAPTERS } from "./story";
import { lastIndex, monthIndex, readDriver, world } from "./data";

export type Mode = "explore" | "story" | "sandbox" | "life";

const GOAL_MIN_SPEED = 28; // months per second when the story or a jump is moving time

interface State {
  /** fractional month position; the month shown is Math.floor(t) */
  t: number;
  playing: boolean;
  /** months advanced per second while playing */
  speed: number;
  /** when set, time moves toward this month index and then stops */
  goal: number | null;
  selected: string | null;
  started: boolean;
  mode: Mode;
  chapter: number;
  beat: number;
  focus: Pose | null;
  /** sandbox dials: percentile rank (0..1) per indicator */
  dials: Record<string, number>;
  sandboxRain: boolean;
  sound: boolean;
  dataView: boolean;

  setT: (t: number) => void;
  step: (months: number) => void;
  tick: (dt: number) => void;
  setPlaying: (p: boolean) => void;
  setSpeed: (s: number) => void;
  select: (id: string | null) => void;
  start: () => void;
  jumpToNextRecession: () => void;
  flyTo: (key: PresetKey) => void;
  clearFocus: () => void;
  goToMonth: (month: string) => void;

  setMode: (m: Mode) => void;
  startChapter: (c: number) => void;
  gotoBeat: (c: number, b: number) => void;
  setDial: (id: string, p: number) => void;
  resetDials: () => void;
  setSandboxRain: (r: boolean) => void;
  setSound: (s: boolean) => void;
  setDataView: (v: boolean) => void;
}

const clampT = (t: number) => Math.max(0, Math.min(lastIndex, t));

function dialsFromMonth(i: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of Object.keys(world.series)) out[id] = readDriver(id, i).pct;
  return out;
}

export const useStore = create<State>((set, get) => ({
  t: lastIndex,
  playing: false,
  speed: 12,
  goal: null,
  selected: null,
  started: false,
  mode: "explore",
  chapter: 0,
  beat: 0,
  focus: null,
  dials: dialsFromMonth(lastIndex),
  sandboxRain: false,
  sound: false,
  dataView: false,

  setT: (t) => set({ t: clampT(t), goal: null }),
  step: (months) => get().setT(Math.floor(get().t) + months),
  tick: (dt) => {
    const { t, speed, goal } = get();
    if (goal !== null) {
      const dir = Math.sign(goal - t);
      const next = t + dir * dt * Math.max(speed, GOAL_MIN_SPEED);
      if (dir === 0 || (dir > 0 && next >= goal) || (dir < 0 && next <= goal)) set({ t: goal, goal: null, playing: false });
      else set({ t: next });
      return;
    }
    const next = t + dt * speed;
    if (next >= lastIndex) set({ t: lastIndex, playing: false });
    else set({ t: next });
  },
  setPlaying: (playing) => {
    if (playing && get().t >= lastIndex) set({ t: 0 });
    set({ playing, goal: null });
  },
  setSpeed: (speed) => set({ speed }),
  select: (selected) => set({ selected }),
  start: () => set({ started: true }),
  jumpToNextRecession: () => {
    const here = Math.floor(get().t);
    const starts = world.recessions.map((r) => monthIndex(r.start.slice(0, 7))).filter((i) => i >= 0);
    const next = starts.find((i) => i - 2 > here) ?? starts[0];
    if (next !== undefined) get().goToMonth(world.months[Math.max(0, next - 2)]);
  },
  flyTo: (key) => set({ focus: { pos: PRESETS[key].pos, target: PRESETS[key].target } }),
  clearFocus: () => set({ focus: null }),
  goToMonth: (month) => {
    const i = monthIndex(month);
    if (i < 0) return;
    set({ goal: Math.min(i, lastIndex), playing: true });
  },

  setMode: (mode) => {
    if (mode === "sandbox") {
      set({ mode, playing: false, goal: null, dials: dialsFromMonth(Math.floor(get().t)), sandboxRain: false, selected: null });
    } else if (mode === "life") {
      set({ mode, playing: false, goal: null, selected: null });
    } else if (mode === "story") {
      set({ mode, playing: false, selected: null });
      get().startChapter(get().chapter);
    } else {
      set({ mode, selected: null });
    }
  },
  startChapter: (c) => {
    set({ mode: "story", chapter: c, beat: 0 });
    get().gotoBeat(c, 0);
  },
  gotoBeat: (c, b) => {
    const chapter = CHAPTERS[c];
    const beat = chapter?.beats[b];
    if (!beat) return;
    set({ chapter: c, beat: b, selected: beat.select ?? null, focus: { pos: PRESETS[beat.focus].pos, target: PRESETS[beat.focus].target } });
    get().goToMonth(beat.month);
  },
  setDial: (id, p) => set({ dials: { ...get().dials, [id]: Math.max(0, Math.min(1, p)) } }),
  resetDials: () => set({ dials: dialsFromMonth(Math.floor(get().t)) }),
  setSandboxRain: (sandboxRain) => set({ sandboxRain }),
  setSound: (sound) => set({ sound }),
  setDataView: (dataView) => set({ dataView }),
}));

import { beforeEach, describe, expect, it } from "vitest";
import { lastIndex, monthIndex, readDriver, world } from "../src/data";
import { CHAPTERS } from "../src/story";
import { useStore } from "../src/store";

const st = () => useStore.getState();
const reset = () => useStore.setState({ t: lastIndex, playing: false, goal: null, mode: "explore", selected: null, focus: null });

describe("timeline", () => {
  beforeEach(reset);

  it("clamps to the published range", () => {
    st().setT(-50);
    expect(st().t).toBe(0);
    st().setT(99999);
    expect(st().t).toBe(lastIndex);
  });

  it("goToMonth moves time to the target and then stops by itself", () => {
    st().goToMonth("2009-04");
    expect(st().playing).toBe(true);
    for (let k = 0; k < 2000 && st().goal !== null; k++) st().tick(0.1);
    expect(st().goal).toBeNull();
    expect(st().playing).toBe(false);
    expect(st().t).toBe(monthIndex("2009-04"));
  });

  it("playing from the end restarts at 1990 and never runs past the last complete month", () => {
    st().setPlaying(true);
    expect(st().t).toBe(0);
    for (let k = 0; k < 5000 && st().playing; k++) st().tick(0.1);
    expect(st().t).toBe(lastIndex);
    expect(st().playing).toBe(false);
  });

  it("jumpToNextRecession lands two months before a recession starts", () => {
    st().setT(monthIndex("1995-01"));
    st().jumpToNextRecession();
    expect(st().goal).toBe(monthIndex("2001-04") - 2);
  });
});

describe("story and sandbox", () => {
  beforeEach(reset);

  it("starting a chapter flies the camera, selects the indicator and heads to the first month", () => {
    st().startChapter(1);
    const b = CHAPTERS[1].beats[0];
    expect(st().mode).toBe("story");
    expect(st().selected).toBe(b.select ?? null);
    expect(st().focus).not.toBeNull();
    expect(st().goal).toBe(monthIndex(b.month));
  });

  it("entering the sandbox starts the dials at the real month's ranks", () => {
    st().setT(monthIndex("2008-09"));
    st().setMode("sandbox");
    for (const id of Object.keys(world.series)) expect(st().dials[id]).toBeCloseTo(readDriver(id, monthIndex("2008-09")).pct, 10);
    expect(st().playing).toBe(false);
  });

  it("dials are clamped to 0..1", () => {
    st().setDial("UNRATE", 7);
    expect(st().dials.UNRATE).toBe(1);
    st().setDial("UNRATE", -3);
    expect(st().dials.UNRATE).toBe(0);
  });
});

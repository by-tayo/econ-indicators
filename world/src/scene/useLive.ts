import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { quantileRaw, readDriver } from "../data";
import { useStore } from "../store";

export interface Live {
  /** smoothed rank 0..1 of the driver across the history; sizes the visuals */
  pct: number;
  /** smoothed driver value in real units (the CPI driver is the inflation rate) */
  raw: number;
  /** true when this month has no reading (history mode only) */
  ghost: boolean;
}

/** Smoothed reading for one indicator. In sandbox mode it follows the player's dial instead of the data. */
export function useLive(id: string) {
  const ref = useRef<Live>({ pct: 0, raw: 0, ghost: false });
  useFrame((_, dt) => {
    const st = useStore.getState();
    let pct: number;
    let raw: number;
    let ghost = false;
    if (st.mode === "sandbox") {
      pct = st.dials[id] ?? 0.5;
      raw = quantileRaw(id, pct);
    } else {
      const d = readDriver(id, Math.floor(st.t));
      pct = d.pct;
      raw = d.raw;
      ghost = d.ghost;
    }
    const k = Math.min(1, dt * 3);
    ref.current.pct += (pct - ref.current.pct) * k;
    ref.current.raw += (raw - ref.current.raw) * k;
    ref.current.ghost = ghost;
  });
  return ref;
}

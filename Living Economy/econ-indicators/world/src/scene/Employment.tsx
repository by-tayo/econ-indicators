import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { People } from "./People";
import { Tag } from "./Tag";
import { useLive } from "./useLive";
import type { MutableRefObject } from "react";

const FLOORS = 10;
const FLOOR_H = 0.7;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

type Live = MutableRefObject<{ pct: number; ghost: boolean }>;

function Floor({ index, live }: { index: number; live: Live }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const g = clamp01(live.current.pct * FLOORS - index);
    if (mat.current) mat.current.emissiveIntensity = 0.05 + g * 1.5;
  });
  const y = FLOOR_H * index + FLOOR_H / 2;
  return (
    <group position={[0, y, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.4, FLOOR_H * 0.92, 2.4]} />
        <meshStandardMaterial color="#c9ced8" />
      </mesh>
      <mesh>
        <boxGeometry args={[2.46, FLOOR_H * 0.4, 2.46]} />
        <meshStandardMaterial ref={mat} color="#2b3345" emissive="#ffd479" emissiveIntensity={0.05} />
      </mesh>
    </group>
  );
}

/** Serpentine queue: 10 people per row, rows alternate direction. */
function queuePositions(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const row = Math.floor(k / 10);
    const col = k % 10;
    const c = row % 2 === 0 ? col : 9 - col;
    out.push([-0.8 + c * 0.42, 1.6 + row * 0.55]);
  }
  return out;
}

function benchPositions(): [number, number][] {
  const out: [number, number][] = [];
  for (let b = 0; b < 3; b++) for (let s = 0; s < 8; s++) out.push([-1.4 + s * 0.4, b * 1.1]);
  return out;
}

export function Employment() {
  const payrolls = useLive("PAYEMS");
  const claims = useLive("ICSA");
  const unrate = useLive("UNRATE");
  const select = useStore((s) => s.select);
  const queue = useMemo(() => queuePositions(40), []);
  const benches = useMemo(benchPositions, []);

  const pick = (id: string) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    select(id);
  };
  const hover = {
    onPointerOver: () => (document.body.style.cursor = "pointer"),
    onPointerOut: () => (document.body.style.cursor = "auto"),
  };

  return (
    <group position={[6, 0, 0]}>
      {/* office tower: nonfarm payrolls */}
      <group position={[0, 0, -3]} onClick={pick("PAYEMS")} {...hover}>
        {Array.from({ length: FLOORS }, (_, i) => (
          <Floor key={i} index={i} live={payrolls} />
        ))}
        <Tag id="PAYEMS" title="Payrolls" position={[0, FLOORS * FLOOR_H + 1, 0]} />
      </group>

      {/* claims office and its queue: initial jobless claims */}
      <group position={[-2.5, 0, 1.2]} {...hover}>
        <mesh position={[0, 0.8, 0]} castShadow receiveShadow onClick={pick("ICSA")}>
          <boxGeometry args={[3.2, 1.6, 1.8]} />
          <meshStandardMaterial color="#b9c3d6" />
        </mesh>
        <mesh position={[0, 1.75, 0.92]}>
          <boxGeometry args={[1.6, 0.25, 0.05]} />
          <meshStandardMaterial color="#274b8a" />
        </mesh>
        <People positions={queue} live={claims} color="#2f5d8a" onClick={() => select("ICSA")} />
        <Tag id="ICSA" title="Jobless claims" position={[0, 2.8, 0]} />
      </group>

      {/* benches outside the jobs center: unemployment rate */}
      <group position={[4.5, 0, 3.5]} {...hover}>
        {[0, 1, 2].map((b) => (
          <mesh key={b} position={[0, 0.18, b * 1.1 + 0.18]} castShadow onClick={pick("UNRATE")}>
            <boxGeometry args={[3.4, 0.12, 0.35]} />
            <meshStandardMaterial color="#7a5c3a" />
          </mesh>
        ))}
        <People positions={benches} live={unrate} color="#8a5a2f" seated onClick={() => select("UNRATE")} />
        <Tag id="UNRATE" title="Unemployment rate" position={[0, 2, 1.1]} />
      </group>
    </group>
  );
}

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { Tag } from "./Tag";
import { useLive } from "./useLive";
import { reducedMotion } from "./shared";
import type { MutableRefObject } from "react";

const COLS = 4;
const ROWS = 2;
const LOTS = COLS * ROWS;
const SPACING = 3.8;
const HEIGHT = 1.8;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

type Live = MutableRefObject<{ pct: number; ghost: boolean }>;

function Lot({ index, x, z, live }: { index: number; x: number; z: number; live: Live }) {
  const frame = useRef<THREE.Mesh>(null);
  const crane = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const g = clamp01(live.current.pct * LOTS - index); // 0 = empty lot, 1 = finished frame
    if (frame.current) {
      frame.current.scale.y = Math.max(0.001, g);
      frame.current.position.y = 0.05 + (HEIGHT / 2) * g;
      frame.current.visible = g > 0.01;
    }
    if (crane.current) crane.current.visible = g > 0.01;
    if (arm.current && !live.current.ghost && !reducedMotion) arm.current.rotation.y += dt * (0.35 + (index % 3) * 0.1);
  });

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[3.2, 0.1, 3.2]} />
        <meshStandardMaterial color="#b9ab8d" />
      </mesh>
      <mesh ref={frame} castShadow>
        <boxGeometry args={[2, HEIGHT, 2]} />
        <meshStandardMaterial color="#efdfc0" />
      </mesh>
      <group ref={crane} position={[1.25, 0, -1.25]}>
        <mesh position={[0, 1.9, 0]} castShadow>
          <boxGeometry args={[0.12, 3.8, 0.12]} />
          <meshStandardMaterial color="#e8b630" />
        </mesh>
        <group ref={arm} position={[0, 3.8, 0]}>
          <mesh position={[-0.9, 0, 0]} castShadow>
            <boxGeometry args={[2.8, 0.1, 0.1]} />
            <meshStandardMaterial color="#e8b630" />
          </mesh>
          <mesh position={[0.7, -0.1, 0]}>
            <boxGeometry args={[0.35, 0.3, 0.3]} />
            <meshStandardMaterial color="#555b66" />
          </mesh>
          <mesh position={[-1.9, -0.45, 0]}>
            <boxGeometry args={[0.02, 0.8, 0.02]} />
            <meshStandardMaterial color="#333" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Housing starts (HOUST): more lots under construction when starts rank higher in the 1990-to-today history. */
export function Housing() {
  const live = useLive("HOUST");
  const select = useStore((s) => s.select);
  const lots = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      lots.push(
        <Lot key={`${r}-${c}`} index={r * COLS + c} x={(c - (COLS - 1) / 2) * SPACING} z={(r - (ROWS - 1) / 2) * SPACING} live={live} />,
      );
    }
  }
  return (
    <group
      position={[-11, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        select("HOUST");
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "auto")}
    >
      {lots}
      <Tag id="HOUST" title="Housing starts" position={[0, 5.2, 0]} />
    </group>
  );
}

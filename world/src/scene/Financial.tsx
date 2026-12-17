import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { Tag } from "./Tag";
import { useLive } from "./useLive";

const SEGMENTS = 16;
const HALF = 2.6; // half span of the bridge in world units
const BASE_Y = 1.4;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * The yield-spread bridge. Its deck arches up when the 10-year minus 3-month spread is positive and sags
 * toward the water, in red, when the spread is negative. The thin white line marks zero.
 */
function Bridge() {
  const live = useLive("T10Y3M");
  const segs = useRef<(THREE.Mesh | null)[]>([]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#7a8aa0" }), []);
  const steel = useMemo(() => new THREE.Color("#7a8aa0"), []);
  const red = useMemo(() => new THREE.Color("#c0392b"), []);

  useFrame(() => {
    const raw = live.current.raw;
    const h = clamp(raw * 0.6, -1.1, 2.0);
    for (let k = 0; k < SEGMENTS; k++) {
      const m = segs.current[k];
      if (!m) continue;
      const u = ((k + 0.5) / SEGMENTS) * 2 - 1;
      const y = BASE_Y + h * (1 - u * u);
      const slope = (h * -2 * u) / HALF;
      m.position.set(u * HALF, y, 0);
      m.rotation.z = Math.atan(slope);
    }
    mat.color.copy(steel).lerp(red, clamp(-raw / 0.6, 0, 1));
  });

  return (
    <group>
      {Array.from({ length: SEGMENTS }, (_, k) => (
        <mesh key={k} ref={(el) => (segs.current[k] = el)} castShadow>
          <boxGeometry args={[(HALF * 2) / SEGMENTS + 0.08, 0.16, 1.3]} />
          <primitive object={mat} attach="material" />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * HALF, BASE_Y / 2 - 0.05, 0]} castShadow>
          <boxGeometry args={[0.45, BASE_Y, 1.5]} />
          <meshStandardMaterial color="#9aa0aa" />
        </mesh>
      ))}
      <mesh position={[0, BASE_Y, 0.78]}>
        <boxGeometry args={[HALF * 2 + 0.6, 0.03, 0.03]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

/** The central bank. The beacon on top stands as tall as the federal funds rate. */
function Bank() {
  const live = useLive("FEDFUNDS");
  const beacon = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = beacon.current;
    if (!m) return;
    const h = 0.25 + live.current.raw * 0.5; // 0% -> 0.25, 8.3% -> about 4.4
    m.scale.y = h;
    m.position.y = 3.6 + h / 2;
  });
  return (
    <group>
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[5, 0.4, 3.4]} />
        <meshStandardMaterial color="#d7d2c4" />
      </mesh>
      <mesh position={[0, 1.7, 0]} castShadow>
        <boxGeometry args={[4.2, 2.6, 2.6]} />
        <meshStandardMaterial color="#e8e4d8" />
      </mesh>
      {[-1.8, -1.08, -0.36, 0.36, 1.08, 1.8].map((x) => (
        <mesh key={x} position={[x, 1.7, 1.55]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 2.6, 12]} />
          <meshStandardMaterial color="#f4f1e8" />
        </mesh>
      ))}
      <mesh position={[0, 3.35, 0]} castShadow>
        <boxGeometry args={[4.6, 0.3, 3]} />
        <meshStandardMaterial color="#cfc9b8" />
      </mesh>
      <mesh position={[0, 3.55, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.2, 18]} />
        <meshStandardMaterial color="#8a7a3a" />
      </mesh>
      <mesh ref={beacon} position={[0, 4, 0]}>
        <cylinderGeometry args={[0.09, 0.14, 1, 12]} />
        <meshStandardMaterial color="#ffcc5c" emissive="#ffb21e" emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

/** Financial district: federal funds rate (bank beacon) and the 10-year minus 3-month spread (bridge). */
export function Financial() {
  const select = useStore((s) => s.select);
  const hover = {
    onPointerOver: () => (document.body.style.cursor = "pointer"),
    onPointerOut: () => (document.body.style.cursor = "auto"),
  };
  return (
    <group position={[8, 0, -16]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[14, 9]} />
        <meshStandardMaterial color="#d8cdb4" />
      </mesh>
      {/* the river under the bridge */}
      <mesh rotation-x={-Math.PI / 2} position={[3.4, 0.05, 0]}>
        <planeGeometry args={[3.2, 9]} />
        <meshStandardMaterial color="#4a7fa8" roughness={0.25} metalness={0.15} />
      </mesh>
      <group
        position={[-3.2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          select("FEDFUNDS");
        }}
        {...hover}
      >
        <Bank />
        <Tag id="FEDFUNDS" title="Federal funds rate" position={[0, 8.6, 0]} />
      </group>
      <group
        position={[3.4, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          select("T10Y3M");
        }}
        {...hover}
      >
        <Bridge />
        <Tag id="T10Y3M" title="Yield spread (10y - 3m)" position={[0, 4.6, 0]} />
      </group>
    </group>
  );
}

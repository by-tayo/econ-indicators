import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { Tag } from "./Tag";
import { useLive } from "./useLive";

const RINGS = 14;
const RING_H = 0.26;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Real GDP: a stack of rings that rises with output. GDP is quarterly, so it moves in steps. */
export function Output() {
  const live = useLive("GDPC1");
  const select = useStore((s) => s.select);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const cap = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const filled = live.current.pct * RINGS;
    for (let k = 0; k < RINGS; k++) {
      const m = rings.current[k];
      if (!m) continue;
      const g = clamp01(filled - k);
      m.visible = g > 0.01;
      m.scale.y = Math.max(0.01, g);
      m.position.y = 0.2 + k * RING_H + (RING_H * g) / 2;
    }
    if (cap.current) {
      cap.current.position.y = 0.3 + filled * RING_H + 0.12;
    }
  });

  return (
    <group
      position={[-0.5, 0, -8.5]}
      onClick={(e) => {
        e.stopPropagation();
        select("GDPC1");
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "auto")}
    >
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[2.3, 2.4, 0.12, 40]} />
        <meshStandardMaterial color="#d9d3c2" />
      </mesh>
      {Array.from({ length: RINGS }, (_, k) => (
        <mesh key={k} ref={(el) => (rings.current[k] = el)} castShadow>
          <cylinderGeometry args={[1.0 - k * 0.012, 1.05 - k * 0.012, RING_H, 32]} />
          <meshStandardMaterial color={new THREE.Color("#7b8ba3").lerp(new THREE.Color("#e8b630"), k / (RINGS - 1))} />
        </mesh>
      ))}
      <mesh ref={cap}>
        <sphereGeometry args={[0.28, 20, 16]} />
        <meshStandardMaterial color="#ffd479" emissive="#ffb21e" emissiveIntensity={1.2} />
      </mesh>
      <Tag id="GDPC1" title="Real GDP" position={[0, 5.2, 0]} />
    </group>
  );
}

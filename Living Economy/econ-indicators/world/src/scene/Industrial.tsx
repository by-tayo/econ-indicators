import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { Tag } from "./Tag";
import { useLive, type Live } from "./useLive";
import { reducedMotion } from "./shared";
import type { MutableRefObject } from "react";

const CRATES = 14;
const PUFFS = 24;
const BELT_LEN = 9;

/** Crates ride the belt: faster and more of them when industrial production ranks higher. */
function Belt({ live, z }: { live: MutableRefObject<Live>; z: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const phase = useRef(0);
  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const p = live.current.pct;
    const n = Math.round(p * CRATES);
    m.count = n;
    if (!live.current.ghost && !reducedMotion) phase.current = (phase.current + dt * (0.15 + p * 1.6)) % 1;
    for (let k = 0; k < n; k++) {
      const u = (k / CRATES + phase.current) % 1;
      dummy.position.set(-BELT_LEN / 2 + u * BELT_LEN, 0.62, z);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh position={[0, 0.4, z]} receiveShadow castShadow>
        <boxGeometry args={[BELT_LEN + 0.6, 0.2, 0.7]} />
        <meshStandardMaterial color="#454b57" />
      </mesh>
      <instancedMesh ref={mesh} args={[undefined, undefined, CRATES]} frustumCulled={false} castShadow>
        <boxGeometry args={[0.45, 0.4, 0.45]} />
        <meshStandardMaterial color="#c58b3c" />
      </instancedMesh>
    </>
  );
}

/** Smoke rising from the stacks. Thicker and more frequent when production is high. */
function Smoke({ live, x, y, z }: { live: MutableRefObject<Live>; x: number; y: number; z: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const p = live.current.pct;
    const n = Math.round(p * PUFFS);
    m.count = n;
    const t = reducedMotion || live.current.ghost ? 0.3 : clock.elapsedTime * (0.12 + p * 0.25);
    for (let k = 0; k < n; k++) {
      const u = (k / PUFFS + t) % 1;
      const s = 0.25 + u * 0.9 * (0.5 + p);
      dummy.position.set(x + Math.sin(k * 2.3) * 0.2 + u * 1.6, y + u * 4.2, z + Math.cos(k * 1.7) * 0.2);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (mat.current) mat.current.opacity = 0.35 + p * 0.25;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, PUFFS]} frustumCulled={false}>
      <icosahedronGeometry args={[0.5, 1]} />
      <meshBasicMaterial ref={mat} color="#c9ccd3" transparent opacity={0.5} depthWrite={false} />
    </instancedMesh>
  );
}

/** Industrial production (INDPRO): two factories, a belt, and smokestacks. */
export function Industrial() {
  const live = useLive("INDPRO");
  const select = useStore((s) => s.select);
  return (
    <group
      position={[-28, 0, 2]}
      onClick={(e) => {
        e.stopPropagation();
        select("INDPRO");
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "auto")}
    >
      {[-3, 3].map((x, i) => (
        <group key={x} position={[x, 0, -2]}>
          <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[4, 2.4, 3]} />
            <meshStandardMaterial color="#b6b9c2" />
          </mesh>
          {/* saw-tooth roof */}
          {[-1.2, 0, 1.2].map((rx) => (
            <mesh key={rx} position={[rx, 2.65, 0]} rotation={[0, 0, 0]} castShadow>
              <boxGeometry args={[1.1, 0.5, 3.1]} />
              <meshStandardMaterial color="#8b6a5a" />
            </mesh>
          ))}
          <mesh position={[1.4, 3.4, -0.8]} castShadow>
            <cylinderGeometry args={[0.28, 0.36, 4, 14]} />
            <meshStandardMaterial color="#9a4a3a" />
          </mesh>
          <Smoke live={live} x={1.4 + (i ? 0 : 0)} y={5.4} z={-0.8} />
        </group>
      ))}
      <group position={[0, 0, 2.2]}>
        <Belt live={live} z={0} />
      </group>
      <Tag id="INDPRO" title="Industrial production" position={[0, 7.4, -2]} />
    </group>
  );
}

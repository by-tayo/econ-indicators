import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { Tag } from "./Tag";
import { useLive, type Live } from "./useLive";
import { reducedMotion } from "./shared";
import type { MutableRefObject } from "react";

const STALLS = 6;
const WALKERS = 44;
const COOL = new THREE.Color("#2f8f9d");
const HOT = new THREE.Color("#d8392b");
const SAD = new THREE.Color("#8b909a");
const HAPPY = new THREE.Color("#e8803a");

function Stall({ x, live, sentiment }: { x: number; live: MutableRefObject<Live>; sentiment: MutableRefObject<Live> }) {
  const board = useRef<THREE.MeshStandardMaterial>(null);
  const awning = useRef<THREE.MeshStandardMaterial>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    if (board.current) {
      tmp.copy(COOL).lerp(HOT, live.current.pct);
      board.current.color.copy(tmp);
      board.current.emissive.copy(tmp);
      board.current.emissiveIntensity = 0.25 + live.current.pct * 0.9;
    }
    if (awning.current) awning.current.color.copy(SAD).lerp(HAPPY, sentiment.current.pct);
  });
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 1, 1.1]} />
        <meshStandardMaterial color="#d9ccb0" />
      </mesh>
      <mesh position={[0, 1.25, 0.45]} rotation={[-0.35, 0, 0]} castShadow>
        <boxGeometry args={[1.8, 0.08, 1.3]} />
        <meshStandardMaterial ref={awning} color="#8b909a" />
      </mesh>
      <mesh position={[0, 2.05, -0.2]}>
        <boxGeometry args={[1.5, 0.55, 0.08]} />
        <meshStandardMaterial ref={board} color="#2f8f9d" emissive="#2f8f9d" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

/** A thermometer for the inflation rate: the red column is as tall as the rate ranks in the history. */
function Thermometer({ live }: { live: MutableRefObject<Live> }) {
  const fill = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (fill.current) {
      const h = 0.1 + live.current.pct * 3.3;
      fill.current.scale.y = h;
      fill.current.position.y = 0.3 + h / 2;
    }
  });
  return (
    <group position={[0, 0, 2.2]}>
      <mesh position={[0, 2, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 3.8, 16]} />
        <meshStandardMaterial color="#e8eef5" transparent opacity={0.55} />
      </mesh>
      <mesh ref={fill}>
        <cylinderGeometry args={[0.13, 0.13, 1, 12]} />
        <meshStandardMaterial color="#d8392b" emissive="#d8392b" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[0.4, 16, 12]} />
        <meshStandardMaterial color="#d8392b" emissive="#d8392b" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

/** Shoppers circling the square. More of them, and faster, when consumer spending growth ranks higher. */
function Crowd({ live }: { live: MutableRefObject<Live> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const phase = useRef(0);
  const seeds = useMemo(() => Array.from({ length: WALKERS }, (_, k) => ({ off: (k * 0.6180339) % 1, rad: 3 + ((k * 7) % 5) * 0.55, dir: k % 2 ? 1 : -1 })), []);
  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const p = live.current.pct;
    const n = 4 + Math.round(p * (WALKERS - 4));
    m.count = n;
    if (!live.current.ghost && !reducedMotion) phase.current += dt * (0.03 + p * 0.1);
    for (let k = 0; k < n; k++) {
      const s = seeds[k];
      const a = (s.off + phase.current * s.dir) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * s.rad * 1.5, 0.3, 2.2 + Math.sin(a) * s.rad * 0.55 + 3.4);
      dummy.rotation.y = -a * s.dir;
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, WALKERS]} frustumCulled={false} castShadow>
      <capsuleGeometry args={[0.11, 0.36, 4, 8]} />
      <meshStandardMaterial color="#5c4a7a" />
    </instancedMesh>
  );
}

/** Market square: price boards and a thermometer follow inflation (CPI); awnings and the crowd follow consumer spending growth (PCE). */
export function Market() {
  const cpi = useLive("CPIAUCSL");
  const sentiment = useLive("PCE");
  const select = useStore((s) => s.select);
  const pick = (id: string) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    select(id);
  };
  const hover = {
    onPointerOver: () => (document.body.style.cursor = "pointer"),
    onPointerOut: () => (document.body.style.cursor = "auto"),
  };
  return (
    <group position={[-11, 0, -16]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 2]} receiveShadow>
        <planeGeometry args={[13, 9]} />
        <meshStandardMaterial color="#d8cdb4" />
      </mesh>
      <group position={[0, 0, -1.8]} onClick={pick("CPIAUCSL")} {...hover}>
        {Array.from({ length: STALLS }, (_, i) => (
          <Stall key={i} x={(i - (STALLS - 1) / 2) * 2} live={cpi} sentiment={sentiment} />
        ))}
        <Tag id="CPIAUCSL" title="Prices (inflation rate)" position={[0, 3.4, 0]} />
      </group>
      <group onClick={pick("CPIAUCSL")} {...hover}>
        <Thermometer live={cpi} />
      </group>
      <group onClick={pick("PCE")} {...hover}>
        <Crowd live={sentiment} />
        <Tag id="PCE" title="Consumer spending" position={[0, 2.2, 5.2]} />
      </group>
    </group>
  );
}

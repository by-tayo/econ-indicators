import { useRef } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { money, netWorth } from "../life/calc";
import { getSession, useLife } from "../life/lifeStore";

const POS: [number, number, number] = [-3.2, 0, 4.8];

/** Your home. The ring and the windows show how you are doing. */
export function You() {
  const v = useLife((s) => s.version);
  const phase = useLife((s) => s.phase);
  const ring = useRef<THREE.Mesh>(null);
  const L = getSession()?.life ?? useLife.getState().final?.life ?? null;
  void v;
  const wb = L?.wb ?? 70;
  const employed = !!L?.job;
  const broke = (L?.cash ?? 0) < 0;
  const color = broke ? "#c0392b" : wb >= 65 ? "#3f9d6a" : wb >= 40 ? "#d9a334" : "#c0392b";
  const net = L ? netWorth(L) : 0;

  useFrame(({ clock }) => {
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2) * 0.03);
  });

  if (!L || phase === "setup") return null;
  return (
    <group position={POS}>
      <mesh ref={ring} position={[0, 0.06, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.9, 2.15, 40]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[2, 1.4, 1.7]} />
        <meshStandardMaterial color="#f2e6cf" />
      </mesh>
      <mesh position={[0, 1.8, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[1.75, 0.9, 4]} />
        <meshStandardMaterial color={broke ? "#9e3b30" : "#b5533c"} />
      </mesh>
      <mesh position={[0.55, 0.6, 0.86]}>
        <boxGeometry args={[0.4, 0.45, 0.03]} />
        <meshStandardMaterial color="#ffe08a" emissive="#ffcf5a" emissiveIntensity={employed || wb > 50 ? 0.9 : 0.05} />
      </mesh>
      <mesh position={[-0.45, 0.45, 0.86]}>
        <boxGeometry args={[0.4, 0.8, 0.03]} />
        <meshStandardMaterial color="#6b4a32" />
      </mesh>
      <mesh position={[0.9, 2.05, -0.3]} castShadow>
        <boxGeometry args={[0.25, 0.7, 0.25]} />
        <meshStandardMaterial color="#8a5a44" />
      </mesh>
      {/* you */}
      <mesh position={[1.6, 0.34, 1.5]} castShadow>
        <capsuleGeometry args={[0.14, 0.34, 4, 8]} />
        <meshStandardMaterial color={employed ? "#2f5fa8" : "#8a8f99"} />
      </mesh>
      <Html position={[0, 3.2, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="tag you">
          <b>You</b>
          <span>
            {employed ? "Working" : "Out of work"} · {L?.home ? "Owner" : "Renter"} · {money(net)} net worth
          </span>
        </div>
      </Html>
    </group>
  );
}

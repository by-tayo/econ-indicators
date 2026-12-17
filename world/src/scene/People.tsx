import { useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { reducedMotion } from "./shared";

interface Props {
  positions: [number, number][];
  live: MutableRefObject<{ pct: number; ghost: boolean }>;
  color: string;
  seated?: boolean;
  onClick?: () => void;
}

/** A crowd drawn as one instanced mesh. How many people show is the series' percentile times the capacity. */
export function People({ positions, live, color, seated, onClick }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const baseY = seated ? 0.42 : 0.3;

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const n = Math.round(live.current.pct * positions.length);
    m.count = n;
    const frozen = live.current.ghost || reducedMotion;
    for (let k = 0; k < n; k++) {
      const [x, z] = positions[k];
      const bob = frozen ? 0 : Math.sin(clock.elapsedTime * 2 + k * 1.7) * 0.02;
      dummy.position.set(x, baseY + bob, z);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, positions.length]}
      frustumCulled={false}
      castShadow
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
    >
      <capsuleGeometry args={[0.11, seated ? 0.22 : 0.36, 4, 8]} />
      <meshStandardMaterial color={color} />
    </instancedMesh>
  );
}

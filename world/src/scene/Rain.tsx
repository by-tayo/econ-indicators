import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { gloom, reducedMotion } from "./shared";

const N = 1400;
const TOP = 26;
const STREAK = 0.7;

/** Rain streaks during NBER recession months. It follows the recession flag only; it is not a forecast. */
export function Rain() {
  const lines = useRef<THREE.LineSegments>(null);
  const mat = useRef<THREE.LineBasicMaterial>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 70;
      const y = Math.random() * TOP;
      const z = (Math.random() - 0.5) * 50;
      a.set([x, y, z, x, y - STREAK, z], i * 6);
    }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, []);

  useFrame((_, dt) => {
    const g = gloom.value;
    if (lines.current) lines.current.visible = g > 0.03;
    if (mat.current) mat.current.opacity = g * 0.55;
    if (g <= 0.03 || reducedMotion) return;
    const attr = geo.getAttribute("position") as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    for (let i = 0; i < N; i++) {
      let y = a[i * 6 + 1] - dt * 20;
      if (y < 0) y += TOP;
      a[i * 6 + 1] = y;
      a[i * 6 + 4] = y - STREAK;
    }
    attr.needsUpdate = true;
  });

  return (
    <lineSegments ref={lines} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial ref={mat} color="#dbe4f0" transparent opacity={0} depthWrite={false} />
    </lineSegments>
  );
}

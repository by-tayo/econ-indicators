import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PRESETS } from "../camera";
import { useStore } from "../store";

/** Orbit controls plus smooth fly-to moves. Touching the controls cancels a fly-to in progress. */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const goalPos = useRef(new THREE.Vector3());
  const goalTarget = useRef(new THREE.Vector3());

  useFrame(({ camera }, dt) => {
    const c = controls.current;
    const focus = useStore.getState().focus;
    if (!c || !focus) return;
    goalPos.current.set(...focus.pos);
    goalTarget.current.set(...focus.target);
    const k = 1 - Math.exp(-dt * 2.6);
    camera.position.lerp(goalPos.current, k);
    c.target.lerp(goalTarget.current, k);
    if (camera.position.distanceTo(goalPos.current) < 0.08 && c.target.distanceTo(goalTarget.current) < 0.08) {
      useStore.getState().clearFocus();
    }
  });

  const o = PRESETS.overview;
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={o.target}
      enableDamping
      minDistance={8}
      maxDistance={110}
      maxPolarAngle={Math.PI / 2.1}
      onStart={() => useStore.getState().clearFocus()}
    />
  );
}

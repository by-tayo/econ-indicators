import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { world } from "../data";
import { useStore } from "../store";
import { gloom } from "./shared";

const DAY_SKY = new THREE.Color("#bfe3f2");
const GLOOM_SKY = new THREE.Color("#69727f");
const BLUEPRINT_SKY = new THREE.Color("#2a4a7d");

/** Sky, fog and sunlight. Recession months pull the whole city toward grey; the sandbox turns it blueprint blue. */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const tmp = useMemo(() => new THREE.Color(), []);

  useMemo(() => {
    scene.background = DAY_SKY.clone();
    scene.fog = new THREE.Fog(DAY_SKY.clone(), 80, 230);
  }, [scene]);

  useFrame((_, dt) => {
    const st = useStore.getState();
    let target: number;
    if (st.mode === "sandbox") target = st.sandboxRain ? 1 : 0;
    else target = world.recession[Math.floor(st.t)] === 1 ? 1 : 0; // a month NBER has not dated yet stays clear, never guessed
    gloom.value += (target - gloom.value) * Math.min(1, dt * 2);
    const g = gloom.value;
    tmp.copy(DAY_SKY).lerp(GLOOM_SKY, g);
    if (st.mode === "sandbox") tmp.lerp(BLUEPRINT_SKY, 0.65);
    (scene.background as THREE.Color).copy(tmp);
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(tmp);
    fog.near = 80 - g * 40;
    fog.far = 230 - g * 90;
    if (sun.current) sun.current.intensity = 2.4 - g * 1.5;
    if (hemi.current) hemi.current.intensity = 1.0 - g * 0.35;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#8a9a7a", 1]} />
      <directionalLight
        ref={sun}
        position={[18, 40, 20]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-60}
        shadow-camera-right={45}
        shadow-camera-top={30}
        shadow-camera-bottom={-45}
        shadow-camera-near={1}
        shadow-camera-far={130}
      />
    </>
  );
}

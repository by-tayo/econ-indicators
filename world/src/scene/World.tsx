import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { PRESETS } from "../camera";
import { useStore } from "../store";
import { Atmosphere } from "./Atmosphere";
import { CameraRig } from "./CameraRig";
import { Employment } from "./Employment";
import { Financial } from "./Financial";
import { Ground } from "./Ground";
import { Housing } from "./Housing";
import { Industrial } from "./Industrial";
import { Market } from "./Market";
import { Output } from "./Output";
import { Rain } from "./Rain";
import { You } from "./You";

/**
 * The 3D city. Quality adapts: if the frame rate drops, the pixel ratio falls and shadows switch off,
 * and they come back if the device recovers. A lost GL context hands the page to the data view.
 */
export default function World({ onContextLost }: { onContextLost: () => void }) {
  const select = useStore((s) => s.select);
  const mode = useStore((s) => s.mode);
  const [dpr, setDpr] = useState(1.5);
  const [shadows, setShadows] = useState(true);
  return (
    <div
      className={`stage${mode === "sandbox" ? " blueprint" : ""}`}
      role="img"
      aria-label="Interactive 3D city drawn from US economic indicators. The same readings are available as a table through the Data button."
    >
      <Canvas
        shadows={shadows}
        dpr={dpr}
        camera={{ position: PRESETS.overview.pos, fov: 40, near: 0.1, far: 400 }}
        onPointerMissed={() => select(null)}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onContextLost();
          });
        }}
      >
        <PerformanceMonitor
          onDecline={() => {
            setDpr(1);
            setShadows(false);
          }}
          onIncline={() => {
            setDpr(1.5);
            setShadows(true);
          }}
        />
        <Atmosphere />
        <Ground />
        <Housing />
        <Employment />
        <Industrial />
        <Market />
        <Financial />
        <Output />
        <Rain />
        {mode === "life" && <You />}
        <CameraRig />
      </Canvas>
    </div>
  );
}

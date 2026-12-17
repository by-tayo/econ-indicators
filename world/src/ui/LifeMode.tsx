import { useLife } from "../life/lifeStore";
import { LifeEvent, LifeHud } from "./LifeHud";
import { LifeReview } from "./LifeReview";
import { LifeSetup } from "./LifeSetup";

export function LifeMode() {
  const phase = useLife((s) => s.phase);
  return (
    <>
      {phase === "setup" && <LifeSetup />}
      {phase === "play" && (
        <>
          <LifeHud />
          <LifeEvent />
        </>
      )}
      {phase === "review" && <LifeReview />}
    </>
  );
}

// Values shared by scene components. Updated once per frame by <Atmosphere />.

export const gloom = { value: 0 }; // 0 = clear day, 1 = recession weather

export const reducedMotion =
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export type Vec3 = [number, number, number];
export interface Pose {
  pos: Vec3;
  target: Vec3;
}

export type PresetKey = "you" | "overview" | "housing" | "employment" | "market" | "financial" | "industrial" | "output";

export const PRESETS: Record<PresetKey, Pose & { label: string }> = {
  you: { label: "Your home", pos: [-0.5, 7, 14], target: [-3.2, 1, 4.8] },
  overview: { label: "Overview", pos: [2, 42, 58], target: [-8, 0, -7] },
  housing: { label: "Housing", pos: [-6, 9, 12], target: [-11, 1, 0] },
  employment: { label: "Employment", pos: [15, 10, 13], target: [6, 2, 0] },
  industrial: { label: "Industrial", pos: [-22, 10, 15], target: [-28, 1, 2] },
  market: { label: "Market square", pos: [-4, 10, -4], target: [-11, 1, -16] },
  financial: { label: "Financial", pos: [16, 10, -4], target: [8, 1, -16] },
  output: { label: "Output", pos: [6, 9, 1], target: [-0.5, 2, -8.5] },
};

export const PRESET_ORDER: PresetKey[] = ["overview", "housing", "employment", "industrial", "market", "financial", "output"];

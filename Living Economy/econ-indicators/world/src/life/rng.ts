// Seeded dice that do not depend on what the player does.
// rand(seed, month, channel) is a pure function: the same seed always rolls the same number for the same
// month and purpose, whatever the player decided earlier. Integer math only, so every browser agrees.

function mix(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export const CH = {
  LAYOFF: 1,
  HIRE: 2,
  MERIT: 3,
  ASK: 4,
  CAR: 5,
  MEDICAL: 6,
  FAMILY: 7,
  WINDFALL: 8,
  AMOUNT: 9,
  NEGOTIATE: 10,
} as const;

/** A number in [0, 1). */
export function rand(seed: number, month: number, channel: number): number {
  let h = mix(seed | 0);
  h = mix(h ^ Math.imul(month + 1, 0x9e3779b1));
  h = mix(h ^ Math.imul(channel + 1, 0x85ebca77));
  return h / 4294967296;
}

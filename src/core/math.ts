export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sign = (v: number): -1 | 1 => (v < 0 ? -1 : 1);

/** Rapproche `v` de `target` d'au plus `step`. */
export function approach(v: number, target: number, step: number): number {
  if (v < target) return Math.min(target, v + step);
  return Math.max(target, v - step);
}

/** Arrondit un angle (degrés) au multiple de 180 le plus proche. */
export function nearestHalfTurn(deg: number): number {
  return Math.round(deg / 180) * 180;
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

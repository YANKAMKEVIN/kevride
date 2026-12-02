/**
 * Le combo qui claque : quand un combo est encaissé, un grand tampon (« SOLIDE ! », « ÉNORME ! »…) frappe
 * l'écran avec les points, le score défile jusqu'à sa nouvelle valeur, la caméra donne un coup de zoom et le
 * téléphone vibre, d'autant plus fort que le combo est gros. Une gamelle a son tampon à elle.
 * Fonctions pures, testées ; hud.ts, app.ts et camera.ts les appliquent.
 */

export interface Grade {
  word: string;
  /** 1 (petit combo) … 5 (légendaire). */
  tier: number;
}

/** Paliers : en dessous du premier, un simple message suffit (pas de tampon). */
export const GRADES: readonly { min: number; word: string }[] = [
  { min: 300, word: 'PROPRE !' },
  { min: 1000, word: 'SOLIDE !' },
  { min: 2500, word: 'ÉNORME !' },
  { min: 6000, word: 'DINGUE !' },
  { min: 15000, word: 'LÉGENDAIRE !' },
];

export function gradeFor(points: number): Grade | null {
  let g: Grade | null = null;
  GRADES.forEach((x, i) => {
    if (points >= x.min) g = { word: x.word, tier: i + 1 };
  });
  return g;
}

/** Durée (s) du défilement du score : plus long pour un gros gain, entre 0,35 et 0,9 s. */
export function rollDuration(gain: number): number {
  if (gain <= 0) return 0;
  return Math.min(0.9, 0.35 + Math.log10(1 + gain) * 0.13);
}

/** Valeur affichée pendant le défilement (`t` secondes après le début), qui ralentit en arrivant. */
export function rollScore(from: number, to: number, t: number, dur: number): number {
  if (dur <= 0 || t >= dur) return to;
  if (t <= 0) return from;
  const k = t / dur;
  const e = 1 - (1 - k) ** 3;
  return Math.round(from + (to - from) * e);
}

/** Vibration (motif Android) selon le palier ; la gamelle a un motif sec et à part. */
export function vibeFor(tier: number): number[] {
  if (tier <= 0) return [];
  if (tier === 1) return [14];
  if (tier === 2) return [18, 30, 18];
  if (tier === 3) return [22, 30, 22, 30, 40];
  if (tier === 4) return [28, 30, 28, 30, 60];
  return [30, 30, 30, 30, 30, 30, 90];
}
export const BAIL_VIBE = [70, 40, 30];

/** Coup de zoom de la caméra (fraction) selon le palier. */
export function punchFor(tier: number): number {
  return Math.min(0.16, Math.max(0, tier) * 0.035);
}

/** Texte des points du tampon : « +1 218 » (espace fine des milliers). */
export function stampPoints(points: number, bail = false): string {
  const s = Math.round(Math.abs(points)).toLocaleString('fr-FR').replace(/\s/g, ' ');
  return `${bail ? '−' : '+'}${s}`;
}

/** Durée (ms) d'affichage du tampon : un peu plus long pour les grands moments. */
export function stampMs(tier: number): number {
  return 900 + Math.max(0, tier) * 120;
}

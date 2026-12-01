/**
 * Premier geste guidé : pendant la toute première session, une main fantôme montre le bouton SAUT
 * (Espace au clavier) tant que le rider roule au sol et n'a encore jamais fait d'ollie.
 * Module pur : il ne dit que quoi désigner, selon l'état.
 */
import type { Mode } from './skater';

export type GuidePhase = 'menu' | 'attract' | 'countdown' | 'play' | 'paused';
export type GuideStep = 'saut' | null;

export interface GuideState {
  /** Le premier geste a déjà été fait (drapeau de la sauvegarde). */
  done: boolean;
  phase: GuidePhase;
  mode: Mode;
  /** Pilote automatique (tests) : rien à montrer. */
  bot: boolean;
}

export function guideStep(g: GuideState): GuideStep {
  if (g.done || g.bot) return null;
  if (g.phase !== 'countdown' && g.phase !== 'play') return null;
  return g.mode === 'ground' ? 'saut' : null;
}

/** Le geste attendu est-il fait ? Un ollie en session (pas pendant la démo du titre). */
export function isFirstMove(event: { t: string }, phase: GuidePhase): boolean {
  return phase === 'play' && event.t === 'ollie';
}

/** Consigne affichée sous la main, selon la façon de jouer. */
export function guideText(step: Exclude<GuideStep, null>, touch: boolean): string {
  switch (step) {
    case 'saut':
      return touch ? 'Maintiens SAUT, puis relâche : ollie !' : 'Maintiens Espace, puis relâche : ollie !';
  }
}

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64. */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';

import type { RailKind } from './types';

/**
 * Catalogue des figures. La direction est relative au sens de roulage :
 * 'avant' = vers où l'on roule, 'arriere' = l'inverse, 'haut', 'bas', 'neutre'.
 */
export type Dir = 'neutre' | 'haut' | 'bas' | 'avant' | 'arriere';
export type TrickKind = 'flip' | 'grab' | 'grind' | 'manual' | 'spin' | 'gap' | 'air' | 'ollie' | 'special';

export interface FlipDef {
  name: string;
  doubleName: string;
  points: number;
  /** Durée de l'animation : atterrir avant la fin = chute. */
  duration: number;
}

export interface GrabDef {
  name: string;
  points: number;
}

export interface GrindDef {
  name: string;
  points: number;
}

export const FLIPS: Record<Dir, FlipDef> = {
  neutre: { name: 'Kickflip', doubleName: 'Double Kickflip', points: 100, duration: 0.42 },
  bas: { name: 'Heelflip', doubleName: 'Double Heelflip', points: 100, duration: 0.42 },
  haut: { name: 'Pop Shove-it', doubleName: '360 Shove-it', points: 110, duration: 0.36 },
  avant: { name: 'Varial Flip', doubleName: 'Varial Double Flip', points: 250, duration: 0.5 },
  arriere: { name: 'Hardflip', doubleName: 'Double Hardflip', points: 300, duration: 0.55 },
};

export const DOUBLE_FACTOR = 2.2;
export const DOUBLE_EXTRA = 0.26;

export const GRABS: Record<Dir, GrabDef> = {
  neutre: { name: 'Indy', points: 150 },
  bas: { name: 'Melon', points: 150 },
  haut: { name: 'Nosegrab', points: 200 },
  arriere: { name: 'Tailgrab', points: 200 },
  avant: { name: 'Méthode', points: 300 },
};
/** Temps pour attraper et relâcher la planche. */
export const GRAB_IN = 0.18;
export const GRAB_OUT = 0.14;
export const GRAB_HOLD_PPS = 120;

export const RAIL_GRINDS: Record<Dir, GrindDef> = {
  neutre: { name: '50-50', points: 100 },
  haut: { name: 'Nosegrind', points: 150 },
  bas: { name: '5-0', points: 150 },
  avant: { name: 'Crooked', points: 200 },
  arriere: { name: 'Feeble', points: 200 },
};

export const LEDGE_SLIDES: Record<Dir, GrindDef> = {
  neutre: { name: 'Boardslide', points: 100 },
  haut: { name: 'Noseslide', points: 150 },
  bas: { name: 'Tailslide', points: 150 },
  avant: { name: 'Lipslide', points: 200 },
  arriere: { name: 'Bluntslide', points: 250 },
};
export const GRIND_PPS = 90;
export const MANUAL_PPS = 70;

export const SPIN_POINTS_PER_HALF = 140;
export const OLLIE_POINTS = 25;
export const TRANSITION_AIR_POINTS = 150;

/** Lit la direction d'un stick par rapport au sens de roulage. */
export function readDir(x: number, y: number, travel: 1 | -1): Dir {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax < 0.4 && ay < 0.4) return 'neutre';
  if (ay >= ax) return y > 0 ? 'haut' : 'bas';
  return Math.sign(x) === travel ? 'avant' : 'arriere';
}

export function grindFor(kind: RailKind, d: Dir): GrindDef {
  return kind === 'rail' ? RAIL_GRINDS[d] : LEDGE_SLIDES[d];
}

export function spinName(deg: number): string {
  return `Rotation ${deg}°`;
}

/** Nom de figure enrichi par la rotation : « 360 Kickflip ». */
export function withSpin(name: string, deg: number): string {
  return deg >= 180 ? `${deg} ${name}` : name;
}

export const ALL_TRICK_NAMES: string[] = [
  ...Object.values(FLIPS).flatMap((f) => [f.name, f.doubleName]),
  ...Object.values(GRABS).map((g) => g.name),
  ...Object.values(RAIL_GRINDS).map((g) => g.name),
  ...Object.values(LEDGE_SLIDES).map((g) => g.name),
  'Manual',
  'Nose Manual',
];

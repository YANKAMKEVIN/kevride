/** Types partagés de la simulation (unités : mètres, secondes, y vers le haut). */

export interface Pt {
  x: number;
  y: number;
}

export type RailKind = 'rail' | 'ledge';

export interface Rail {
  id: number;
  kind: RailKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface GapZone {
  name: string;
  x1: number;
  x2: number;
  points: number;
}

export interface Tag {
  id: number;
  x: number;
  y: number;
}

export type PropKind = 'cone' | 'lamp' | 'palm' | 'crate' | 'sign' | 'bin' | 'neon' | 'plant';

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  /** Variation visuelle (couleur, taille). */
  v: number;
}

/** Morceau de surface roulable, pour le rendu (matériau). */
export type Surface = 'beton' | 'bois' | 'pave' | 'metal' | 'tuile';

export interface Span {
  x1: number;
  x2: number;
  surface: Surface;
  /** Rampe de transition (quarter) : courbure dessinée différemment. */
  transition?: boolean;
}

/** Point de lancement repéré par le bot et par l'aide visuelle. */
export interface LaunchPoint {
  x: number;
  kind: 'kicker' | 'stairs' | 'pit' | 'box' | 'rail';
  /** Sens de passage utile (1 vers la droite, -1 vers la gauche, 0 les deux). */
  dir: 1 | -1 | 0;
}

export interface Terrain {
  pts: Pt[];
  minX: number;
  maxX: number;
  /** Bords intérieurs des lèvres de quarter (gauche et droite). */
  lipLeft: number;
  lipRight: number;
  rails: Rail[];
  gaps: GapZone[];
  tags: Tag[];
  props: Prop[];
  spans: Span[];
  launches: LaunchPoint[];
  spawnX: number;
}

/** Entrées du joueur (clavier, manette, tactile ou bot), échantillonnées à chaque pas. */
export interface Input {
  /** -1 gauche … 1 droite */
  x: number;
  /** -1 bas … 1 haut */
  y: number;
  jump: boolean;
  flip: boolean;
  grab: boolean;
  grind: boolean;
}

export const NO_INPUT: Input = { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false };

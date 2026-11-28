import { buildTerrain, type Decor, type Piece } from './terrain';
import type { Surface, Terrain } from './types';

export type Objective =
  | { id: string; kind: 'score'; target: number }
  | { id: string; kind: 'combo'; target: number }
  | { id: string; kind: 'tags' }
  | { id: string; kind: 'gap'; gap: string }
  | { id: string; kind: 'grind'; meters: number }
  | { id: string; kind: 'manual'; seconds: number }
  | { id: string; kind: 'spin'; deg: number }
  | { id: string; kind: 'trick'; name: string }
  | { id: string; kind: 'special' };

export interface Palette {
  skyTop: string;
  skyBottom: string;
  sun: string;
  far: string;
  mid: string;
  ground: string;
  groundEdge: string;
  accent: string;
  night: boolean;
}

export interface Spot {
  id: string;
  name: string;
  tagline: string;
  /** Étoiles nécessaires pour débloquer le spot. */
  unlock: number;
  duration: number;
  surface: Surface;
  palette: Palette;
  tempo: number;
  pieces: Piece[];
  decor: Decor;
  objectives: Objective[];
}

const quai: Spot = {
  id: 'quai',
  name: 'Le Quai des Mouettes',
  tagline: "Premier ride à l'aube, entre les filets et les caisses du port.",
  unlock: 0,
  duration: 120,
  surface: 'beton',
  tempo: 86,
  palette: { skyTop: '#2b4a7a', skyBottom: '#f6b98a', sun: '#ffd9a0', far: '#4d5f8c', mid: '#3a4672', ground: '#7d7f91', groundEdge: '#d9d2c4', accent: '#ff7a59', night: false },
  pieces: [
    { k: 'flat', len: 9 },
    { k: 'box', len: 8, h: 0.7, ramp: 2.2, ledge: true },
    { k: 'flat', len: 9 },
    { k: 'kicker', len: 3, h: 1.0 },
    { k: 'flat', len: 10 },
    { k: 'flat', len: 14, rail: { at: 3, len: 8, h: 0.8 } },
    { k: 'flat', len: 5 },
    { k: 'stairs', n: 5, run: 0.7, rise: 0.3, dir: 1, rail: true, gap: { name: 'Les Cinq Marches', points: 350 } },
    { k: 'flat', len: 12, surface: 'bois' },
    { k: 'kicker', len: 3, h: 1.0, dir: -1 },
    { k: 'flat', len: 8 },
  ],
  decor: {
    tags: [
      { x: 13, h: 2.2 },
      { x: 30, h: 3.1 },
      { x: 47, h: 1.9 },
      { x: 62, h: 1.6 },
      { x: 76, h: 2.6 },
    ],
    props: [
      { kind: 'crate', x: 4 },
      { kind: 'lamp', x: 21 },
      { kind: 'cone', x: 36 },
      { kind: 'bin', x: 56 },
      { kind: 'lamp', x: 70 },
      { kind: 'crate', x: 80, v: 1 },
    ],
  },
  objectives: [
    { id: 'quai-s1', kind: 'score', target: 25000 },
    { id: 'quai-s2', kind: 'score', target: 80000 },
    { id: 'quai-c', kind: 'combo', target: 4000 },
    { id: 'quai-t', kind: 'tags' },
    { id: 'quai-g', kind: 'gap', gap: 'Les Cinq Marches' },
  ],
};

const parking: Spot = {
  id: 'parking',
  name: 'Parking Corail',
  tagline: 'Le dernier étage du parking, au soleil couchant. Ne regarde pas en bas.',
  unlock: 3,
  duration: 120,
  surface: 'beton',
  tempo: 90,
  palette: { skyTop: '#3d2c6b', skyBottom: '#ff9d6b', sun: '#ffcf7a', far: '#6b4a7f', mid: '#4a3566', ground: '#8a8296', groundEdge: '#f2e3c9', accent: '#ff5e7e', night: false },
  pieces: [
    { k: 'flat', len: 8 },
    { k: 'canyon', len: 6, depth: 1.4, h: 1.2, ramp: 3.2, gap: { name: 'Le Saut du Toit', points: 600 } },
    { k: 'flat', len: 9, ledge: { at: 2, len: 6, h: 0.5 } },
    { k: 'box', len: 9, h: 0.6, ramp: 2.2, rail: true },
    { k: 'flat', len: 6 },
    { k: 'slope', len: 6, dy: 1.2 },
    { k: 'flat', len: 16, rail: { at: 2, len: 12, h: 0.8 } },
    { k: 'slope', len: 6, dy: -1.2 },
    { k: 'flat', len: 7 },
    { k: 'kicker', len: 3, h: 1.0, dir: -1 },
    { k: 'flat', len: 7 },
  ],
  decor: {
    tags: [
      { x: 14, h: 3.4 },
      { x: 26, h: 1.4 },
      { x: 42, h: 2.5 },
      { x: 64, h: 2.6 },
      { x: 88, h: 2.4 },
    ],
    props: [
      { kind: 'sign', x: 5 },
      { kind: 'cone', x: 24 },
      { kind: 'cone', x: 25.2, v: 1 },
      { kind: 'lamp', x: 40 },
      { kind: 'bin', x: 52 },
      { kind: 'lamp', x: 72 },
      { kind: 'sign', x: 86, v: 1 },
    ],
  },
  objectives: [
    { id: 'parking-s1', kind: 'score', target: 35000 },
    { id: 'parking-s2', kind: 'score', target: 95000 },
    { id: 'parking-c', kind: 'combo', target: 7000 },
    { id: 'parking-t', kind: 'tags' },
    { id: 'parking-g', kind: 'grind', meters: 10 },
  ],
};

const marche: Spot = {
  id: 'marche',
  name: 'Le Marché Couvert',
  tagline: 'Les étals sont fermés, les bancs de marbre glissent comme du savon.',
  unlock: 6,
  duration: 120,
  surface: 'pave',
  tempo: 94,
  palette: { skyTop: '#1f4b5c', skyBottom: '#f2c27b', sun: '#fff0b3', far: '#3f6a6b', mid: '#2f4f55', ground: '#9b8a7a', groundEdge: '#efe0c8', accent: '#ffb347', night: false },
  pieces: [
    { k: 'flat', len: 7, ledge: { at: 1, len: 5, h: 0.45 } },
    { k: 'flat', len: 4 },
    { k: 'stairs', n: 6, run: 0.7, rise: 0.3, dir: 1, rail: true, gap: { name: 'Les Marches du Marché', points: 400 } },
    { k: 'flat', len: 14, ledge: { at: 3, len: 9, h: 0.5 } },
    { k: 'box', len: 9, h: 0.6, ramp: 2.2, rail: true },
    { k: 'flat', len: 5 },
    { k: 'kicker', len: 3, h: 1.1 },
    { k: 'flat', len: 3 },
    { k: 'box', len: 7, h: 0.9, ramp: 2.4, ledge: true },
    { k: 'flat', len: 6 },
    { k: 'stairs', n: 6, run: 0.7, rise: 0.3, dir: -1, rail: true, gap: { name: 'La Montée des Fleurs', points: 400 } },
    { k: 'flat', len: 10, rail: { at: 2, len: 6, h: 0.8 } },
    { k: 'flat', len: 6 },
  ],
  decor: {
    tags: [
      { x: 4, h: 1.6 },
      { x: 14, h: 2.0 },
      { x: 33, h: 1.4 },
      { x: 52, h: 3.3 },
      { x: 80, h: 2.4 },
    ],
    props: [
      { kind: 'plant', x: 2 },
      { kind: 'lamp', x: 12 },
      { kind: 'plant', x: 27, v: 1 },
      { kind: 'bin', x: 45 },
      { kind: 'lamp', x: 60 },
      { kind: 'plant', x: 74 },
      { kind: 'sign', x: 84 },
    ],
  },
  objectives: [
    { id: 'marche-s1', kind: 'score', target: 45000 },
    { id: 'marche-s2', kind: 'score', target: 110000 },
    { id: 'marche-c', kind: 'combo', target: 9000 },
    { id: 'marche-t', kind: 'tags' },
    { id: 'marche-m', kind: 'manual', seconds: 3 },
  ],
};

const bassins: Spot = {
  id: 'bassins',
  name: 'Les Bassins Secs',
  tagline: "Le canal a été vidé pour l'hiver. Ses berges en pente sont à toi.",
  unlock: 9,
  duration: 120,
  surface: 'beton',
  tempo: 98,
  palette: { skyTop: '#28385f', skyBottom: '#9fc6d9', sun: '#f4f1de', far: '#51657f', mid: '#3c4b66', ground: '#7c8a94', groundEdge: '#dfe7e8', accent: '#3fd0c9', night: false },
  pieces: [
    { k: 'flat', len: 8 },
    { k: 'canyon', len: 6.2, depth: 2, h: 1.3, ramp: 3.4, gap: { name: 'Le Grand Bassin', points: 1000 } },
    { k: 'flat', len: 8, rail: { at: 1, len: 6, h: 0.8 } },
    { k: 'flat', len: 5 },
    { k: 'box', len: 10, h: 0.8, ramp: 2.6, ledge: true },
    { k: 'flat', len: 6 },
    { k: 'canyon', len: 5.5, depth: 1.0, h: 1.0, ramp: 3, gap: { name: "L'Écluse", points: 500 } },
    { k: 'flat', len: 12, rail: { at: 2, len: 9, h: 0.9 } },
    { k: 'flat', len: 6 },
  ],
  decor: {
    tags: [
      { x: 16, h: 2.8 },
      { x: 14.6, h: 1.2 },
      { x: 36, h: 1.8 },
      { x: 57, h: 1.8 },
      { x: 72, h: 2.8 },
    ],
    props: [
      { kind: 'sign', x: 3 },
      { kind: 'lamp', x: 30 },
      { kind: 'crate', x: 44 },
      { kind: 'lamp', x: 62 },
      { kind: 'bin', x: 80 },
    ],
  },
  objectives: [
    { id: 'bassins-s1', kind: 'score', target: 50000 },
    { id: 'bassins-s2', kind: 'score', target: 115000 },
    { id: 'bassins-c', kind: 'combo', target: 12000 },
    { id: 'bassins-t', kind: 'tags' },
    { id: 'bassins-sp', kind: 'spin', deg: 540 },
  ],
};

const viaduc: Spot = {
  id: 'viaduc',
  name: 'Le Viaduc Néon',
  tagline: 'Minuit sous les arches. Les néons bourdonnent, les rails brillent.',
  unlock: 12,
  duration: 120,
  surface: 'metal',
  tempo: 102,
  palette: { skyTop: '#0b0d2b', skyBottom: '#3a1f5c', sun: '#ff4fd8', far: '#251a4a', mid: '#1a1438', ground: '#4a4766', groundEdge: '#9ff3ff', accent: '#3ff2ff', night: true },
  pieces: [
    { k: 'flat', len: 7 },
    { k: 'slope', len: 8, dy: 1.6, rail: { at: 1, len: 6, h: 0.8 } },
    { k: 'flat', len: 6 },
    { k: 'stairs', n: 6, run: 0.7, rise: 0.27, dir: 1, rail: true, gap: { name: 'La Descente Néon', points: 450 } },
    { k: 'flat', len: 16, rail: { at: 2, len: 12, h: 0.9 } },
    { k: 'canyon', len: 6.5, depth: 1.6, h: 1.2, ramp: 3.2, gap: { name: 'Le Vide Rose', points: 800 } },
    { k: 'flat', len: 8, ledge: { at: 1, len: 6, h: 0.5 } },
    { k: 'box', len: 10, h: 0.7, ramp: 2.4, rail: true },
    { k: 'flat', len: 7 },
  ],
  decor: {
    tags: [
      { x: 10, h: 2.6 },
      { x: 30, h: 1.8 },
      { x: 46, h: 1.9 },
      { x: 60, h: 3.2 },
      { x: 84, h: 1.9 },
    ],
    props: [
      { kind: 'neon', x: 4 },
      { kind: 'neon', x: 26, v: 1 },
      { kind: 'lamp', x: 40 },
      { kind: 'neon', x: 54, v: 2 },
      { kind: 'neon', x: 74 },
      { kind: 'lamp', x: 88 },
    ],
  },
  objectives: [
    { id: 'viaduc-s1', kind: 'score', target: 55000 },
    { id: 'viaduc-s2', kind: 'score', target: 120000 },
    { id: 'viaduc-c', kind: 'combo', target: 12000 },
    { id: 'viaduc-t', kind: 'tags' },
    { id: 'viaduc-tr', kind: 'trick', name: 'Double Kickflip' },
  ],
};

const cuvette: Spot = {
  id: 'cuvette',
  name: 'La Cuvette',
  tagline: 'Le skatepark mythique de Port-Cobalt. Ici, on entre dans la légende.',
  unlock: 15,
  duration: 120,
  surface: 'beton',
  tempo: 106,
  palette: { skyTop: '#123a6b', skyBottom: '#ffb36b', sun: '#ffe08a', far: '#2f5d8a', mid: '#244a70', ground: '#a1a4b4', groundEdge: '#ffffff', accent: '#ffd23f', night: false },
  pieces: [
    { k: 'flat', len: 6 },
    { k: 'box', len: 9, h: 0.8, ramp: 2.4, rail: true },
    { k: 'flat', len: 5 },
    { k: 'canyon', len: 6.2, depth: 1.8, h: 1.3, ramp: 3.4, gap: { name: 'La Cuvette', points: 1200 } },
    { k: 'flat', len: 10, rail: { at: 1, len: 8, h: 0.85 } },
    { k: 'stairs', n: 5, run: 0.7, rise: 0.3, dir: 1, rail: true, gap: { name: 'Les Gradins', points: 400 } },
    { k: 'flat', len: 8, ledge: { at: 1, len: 6, h: 0.5 } },
    { k: 'stairs', n: 5, run: 0.7, rise: 0.3, dir: -1, rail: true, gap: { name: 'La Tribune', points: 400 } },
    { k: 'flat', len: 6 },
    { k: 'box', len: 10, h: 0.9, ramp: 2.6, ledge: true },
    { k: 'flat', len: 7 },
  ],
  decor: {
    tags: [
      { x: 10, h: 2.4 },
      { x: 28, h: 3.6 },
      { x: 48, h: 2.0 },
      { x: 62, h: 1.6 },
      { x: 79, h: 2.4 },
    ],
    props: [
      { kind: 'palm', x: 3 },
      { kind: 'cone', x: 18 },
      { kind: 'palm', x: 46 },
      { kind: 'bin', x: 58 },
      { kind: 'palm', x: 76 },
      { kind: 'lamp', x: 90 },
    ],
  },
  objectives: [
    { id: 'cuvette-s1', kind: 'score', target: 65000 },
    { id: 'cuvette-s2', kind: 'score', target: 140000 },
    { id: 'cuvette-c', kind: 'combo', target: 16000 },
    { id: 'cuvette-t', kind: 'tags' },
    { id: 'cuvette-sp', kind: 'special' },
  ],
};

export const SPOTS: Spot[] = [quai, parking, marche, bassins, viaduc, cuvette];

export function spotById(id: string): Spot {
  const s = SPOTS.find((x) => x.id === id);
  if (!s) throw new Error(`spot inconnu : ${id}`);
  return s;
}

const cache = new Map<string, Terrain>();
export function terrainFor(spot: Spot): Terrain {
  let t = cache.get(spot.id);
  if (!t) {
    t = buildTerrain(spot.pieces, spot.decor, spot.surface);
    cache.set(spot.id, t);
  }
  return t;
}

export function objectiveLabel(o: Objective): string {
  switch (o.kind) {
    case 'score':
      return `Marquer ${o.target.toLocaleString('fr-FR')} points`;
    case 'combo':
      return `Réussir un combo de ${o.target.toLocaleString('fr-FR')} points`;
    case 'tags':
      return 'Ramasser les 5 bombes de peinture';
    case 'gap':
      return `Franchir le gap « ${o.gap} »`;
    case 'grind':
      return `Grinder ${o.meters} m d'un seul trait`;
    case 'manual':
      return `Tenir un manual ${o.seconds} secondes`;
    case 'spin':
      return `Plaquer une rotation de ${o.deg}°`;
    case 'trick':
      return `Plaquer un ${o.name}`;
    case 'special':
      return 'Plaquer ta figure spéciale';
  }
}

export const TOTAL_STARS = SPOTS.reduce((n, s) => n + s.objectives.length, 0);

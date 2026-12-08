import type { SkaterStats } from '../game/skater';

export type StatKey = keyof SkaterStats;
export const STAT_KEYS: StatKey[] = ['pop', 'speed', 'spin', 'balance'];
export const STAT_LABELS: Record<StatKey, string> = {
  pop: 'Pop',
  speed: 'Vitesse',
  spin: 'Rotation',
  balance: 'Équilibre',
};
export const MAX_UPGRADE = 5;

export interface Rider {
  id: string;
  name: string;
  bio: string;
  price: number;
  /** Niveaux de base 1..5 pour chaque stat. */
  base: Record<StatKey, number>;
  airSpecial: string;
  grindSpecial: string;
  colors: RiderColors;
  /** Coiffure qui dépasse de la casquette. */
  hairStyle: 'boucles' | 'court' | 'queue';
}

export interface RiderColors {
  hoodie: string;
  pants: string;
  skin: string;
  hair: string;
  cap: string;
  shoes: string;
  /** Semelle des baskets. */
  sole: string;
  /** Chaussettes et leurs deux rayures. */
  socks: string;
  stripe: string;
  /** Bracelet au poignet avant (facultatif). */
  wrist?: string;
}

export const RIDERS: Rider[] = [
  {
    id: 'kev',
    name: 'Kev',
    bio: "Gamin du port, il ride depuis qu'il tient debout. Équilibré en tout.",
    price: 0,
    base: { pop: 3, speed: 3, spin: 3, balance: 3 },
    airSpecial: 'La Kevolution',
    grindSpecial: 'Le Fil du Port',
    // Fidèle à l'écran titre : sweat corail, baggy et casquette bleu roi, baskets crème à semelle gomme.
    colors: { hoodie: '#ff6b3d', pants: '#34409c', skin: '#8a5636', hair: '#1b1410', cap: '#3a46b4', shoes: '#f3e6c8', sole: '#c48a52', socks: '#f6f1e6', stripe: '#2d3a8c', wrist: '#3fd0c9' },
    hairStyle: 'boucles',
  },
  {
    id: 'lina',
    name: 'Lina',
    bio: 'Ancienne gymnaste, elle tourne plus vite que tout le monde.',
    price: 2500,
    base: { pop: 3, speed: 3, spin: 5, balance: 2 },
    airSpecial: 'La Pirouette Cobalt',
    grindSpecial: 'Le Ruban',
    colors: { hoodie: '#3fd0c9', pants: '#3b2a4f', skin: '#e0b48f', hair: '#7a2e3a', cap: '#ffd23f', shoes: '#1d1d2b', sole: '#f4f1e8', socks: '#f4f1e8', stripe: '#3fd0c9' },
    hairStyle: 'queue',
  },
  {
    id: 'tobi',
    name: 'Tobi',
    bio: 'Le roi des rambardes. Il grinde une rampe entière sans trembler.',
    price: 4500,
    base: { pop: 2, speed: 3, spin: 2, balance: 5 },
    airSpecial: 'Le Plongeon du Phare',
    grindSpecial: 'Le Grand Fil',
    colors: { hoodie: '#7bc950', pants: '#4a3b2a', skin: '#c68a5e', hair: '#2a1d14', cap: '#ff5e7e', shoes: '#ffd23f', sole: '#3b2f22', socks: '#f4f1e8', stripe: '#7bc950' },
    hairStyle: 'court',
  },
  {
    id: 'mara',
    name: 'Mara',
    bio: 'Elle saute plus haut que les mouettes. Ses airs font taire le quai.',
    price: 7000,
    base: { pop: 5, speed: 4, spin: 3, balance: 2 },
    airSpecial: "L'Envol de la Mouette",
    grindSpecial: 'La Lame',
    colors: { hoodie: '#a06bff', pants: '#1f2a3a', skin: '#5e3b28', hair: '#0f0b08', cap: '#f4f1e8', shoes: '#ff6b3d', sole: '#f4f1e8', socks: '#1d1d2b', stripe: '#a06bff' },
    hairStyle: 'boucles',
  },
];

export interface Board {
  id: string;
  name: string;
  price: number;
  bonus: Partial<Record<StatKey, number>>;
  deck: string;
  grip: string;
  art: string;
}

export const BOARDS: Board[] = [
  { id: 'brique', name: 'La Brique', price: 0, bonus: {}, deck: '#c9773a', grip: '#2a2a2a', art: '#fff2d6' },
  { id: 'mouette', name: 'Mouette', price: 1200, bonus: { pop: 1 }, deck: '#f4f1e8', grip: '#222833', art: '#3f8fd0' },
  { id: 'corail', name: 'Corail', price: 2200, bonus: { speed: 1 }, deck: '#ff5e7e', grip: '#1f1f28', art: '#ffd23f' },
  { id: 'vortex', name: 'Vortex', price: 3800, bonus: { spin: 1 }, deck: '#3fd0c9', grip: '#1a1a22', art: '#0b2b4f' },
  { id: 'ancre', name: "L'Ancre", price: 5000, bonus: { balance: 1, speed: 1 }, deck: '#2d3a5c', grip: '#14141a', art: '#ff6b3d' },
  { id: 'neon', name: 'Néon', price: 9000, bonus: { pop: 1, spin: 1, balance: 1 }, deck: '#1a0f33', grip: '#0b0b10', art: '#3ff2ff' },
];

export function riderById(id: string): Rider {
  return RIDERS.find((r) => r.id === id) ?? RIDERS[0]!;
}

export function boardById(id: string): Board {
  return BOARDS.find((b) => b.id === id) ?? BOARDS[0]!;
}

/** Niveau (1..10) d'une stat : base du rider + améliorations + bonus de planche. */
export function statLevel(r: Rider, b: Board, upgrades: Partial<Record<StatKey, number>>, k: StatKey): number {
  return Math.min(10, r.base[k] + (upgrades[k] ?? 0) + (b.bonus[k] ?? 0));
}

/** Convertit un niveau en multiplicateur de simulation (niveau 3 → 1). */
export function levelToMul(k: StatKey, level: number): number {
  const step: Record<StatKey, number> = { pop: 0.045, speed: 0.035, spin: 0.07, balance: 0.12 };
  return 1 + (level - 3) * step[k];
}

export function computeStats(r: Rider, b: Board, upgrades: Partial<Record<StatKey, number>>): SkaterStats {
  return {
    pop: levelToMul('pop', statLevel(r, b, upgrades, 'pop')),
    speed: levelToMul('speed', statLevel(r, b, upgrades, 'speed')),
    spin: levelToMul('spin', statLevel(r, b, upgrades, 'spin')),
    balance: levelToMul('balance', statLevel(r, b, upgrades, 'balance')),
  };
}

/** Prix de la prochaine amélioration d'une stat. */
export function upgradePrice(current: number): number {
  return 400 + current * 450;
}

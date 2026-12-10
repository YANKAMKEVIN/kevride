import type { Palette } from '../game/levels';
import { groundY } from '../game/terrain';
import type { Terrain } from '../game/types';
import { hexA, mix } from './backdrop';
import type { Camera } from './camera';

/**
 * Le quai peint (version 1.6) : le sol restait une bande grise et unie sous les décors peints.
 * On le repeint en vieux quai de pierre : grandes dalles posées en rangs décalés, joints sombres,
 * chaque dalle avec sa nuance et son arête éclairée par le couchant, une margelle de pierre claire
 * au bord avec un liseré doré, puis l'ombre qui monte vers le bas de l'écran.
 * Les dalles sont calculées dans les coordonnées du monde : elles défilent avec le décor, sans scintiller.
 * Les calculs sont des fonctions pures, testées dans tests/quay.test.ts.
 */

/** Pierre chaude du port, fondue dans la couleur du sol du spot (moins chaude la nuit). */
export const STONE = '#c9a27e';

export interface QuayTones {
  top: string;
  bottom: string;
  coping: string;
  joint: string;
  light: string;
}

export function quayTones(p: Palette): QuayTones {
  const top = mix(p.ground, STONE, p.night ? 0.18 : 0.55);
  return {
    top,
    bottom: mix(top, '#140f24', 0.62),
    coping: mix(top, p.night ? '#c9c4e0' : '#f3e4c8', 0.45),
    joint: p.night ? 'rgba(5,3,20,0.45)' : 'rgba(45,22,24,0.32)',
    light: p.night ? hexA(p.accent, 0.22) : hexA(p.sun, 0.35),
  };
}

/** Rangs de dalles : profondeur (m) sous la surface, du haut et du bas de chaque rang. */
export const ROWS: readonly [number, number][] = [
  [0.46, 1.2],
  [1.2, 2.05],
  [2.05, 3.05],
  [3.05, 4.3],
  [4.3, 5.8],
];

/** Pas moyen (m) d'une dalle et marge de jeu des joints. */
export const CELL = 1.7;
const JITTER = 0.55;

/** Bruit déterministe dans [0, 1[ pour (i, rang). */
export function hash(i: number, row: number): number {
  const s = Math.sin(i * 127.1 + row * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Position du joint `k` du rang `row` (m) : grille régulière, décalée d'un rang sur l'autre, joints irréguliers. */
export function jointX(k: number, row: number): number {
  return k * CELL + (row % 2) * CELL * 0.5 + (hash(k, row) - 0.5) * JITTER;
}

export interface Stone {
  x1: number;
  x2: number;
  /** Nuance de la dalle, de -1 (plus sombre) à 1 (plus claire). */
  shade: number;
}

/** Dalles du rang `row` visibles entre L et R (m) : contiguës, jamais trop étroites. */
export function stoneRow(L: number, R: number, row: number): Stone[] {
  const out: Stone[] = [];
  const k0 = Math.floor(L / CELL) - 2;
  const k1 = Math.ceil(R / CELL) + 1;
  for (let k = k0; k <= k1; k++) {
    const x1 = jointX(k, row);
    const x2 = jointX(k + 1, row);
    if (x2 < L || x1 > R) continue;
    out.push({ x1, x2, shade: hash(k + 0.5, row + 7) * 2 - 1 });
  }
  return out;
}

/** Repeint la masse du sol (déjà tracée par `outline`) en quai de pierre. */
export function drawQuay(c: CanvasRenderingContext2D, t: Terrain, cam: Camera, p: Palette, L: number, R: number, outline: Path2D): void {
  const ppm = cam.ppm;
  const tone = quayTones(p);
  const step = 0.5;
  const under = (x: number, d: number): number => cam.sy(groundY(t, x) - d);
  // Bord haut d'une dalle qui suit le relief (pentes et quarters).
  const edge = (x1: number, x2: number, d: number, back: boolean): [number, number][] => {
    const pts: [number, number][] = [];
    const n = Math.max(1, Math.ceil((x2 - x1) / step));
    for (let i = 0; i <= n; i++) {
      const x = x1 + ((x2 - x1) * i) / n;
      pts.push([cam.sx(x), under(x, d)]);
    }
    return back ? pts.reverse() : pts;
  };
  c.save();
  c.clip(outline);
  const g = c.createLinearGradient(0, cam.sy(0), 0, cam.h);
  g.addColorStop(0, tone.top);
  g.addColorStop(1, tone.bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, cam.w, cam.h + 10);

  c.lineJoin = 'round';
  ROWS.forEach(([d1, d2], row) => {
    const fade = 1 - row / ROWS.length;
    for (const s of stoneRow(Math.max(L, t.minX), Math.min(R, t.maxX), row)) {
      const top = edge(s.x1, s.x2, d1, false);
      const bot = edge(s.x1, s.x2, d2, true);
      c.beginPath();
      [...top, ...bot].forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
      c.closePath();
      // Nuance propre à chaque dalle (claire ou sombre), qui s'efface vers le bas.
      c.fillStyle = s.shade > 0 ? `rgba(255,236,210,${(s.shade * 0.2 * fade).toFixed(3)})` : `rgba(30,14,30,${(-s.shade * 0.2).toFixed(3)})`;
      c.fill();
      c.strokeStyle = tone.joint;
      c.lineWidth = Math.max(1, ppm * 0.05);
      c.stroke();
      // Arête éclairée en haut de la dalle et coup de pinceau d'usure.
      c.strokeStyle = `rgba(255,240,215,${(0.2 * fade).toFixed(3)})`;
      c.lineWidth = Math.max(1, ppm * 0.035);
      c.beginPath();
      top.forEach(([x, y], i) => (i === 0 ? c.moveTo(x + ppm * 0.06, y + ppm * 0.05) : c.lineTo(x - ppm * 0.06, y + ppm * 0.05)));
      c.stroke();
      if (s.shade > 0.35 && row < 3) {
        const mx = (s.x1 + s.x2) / 2;
        const my = (d1 + d2) / 2;
        c.strokeStyle = `rgba(255,240,215,${(0.1 * fade).toFixed(3)})`;
        c.lineWidth = Math.max(1, ppm * 0.08);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cam.sx(mx - 0.35), under(mx - 0.35, my - 0.06));
        c.lineTo(cam.sx(mx + 0.25), under(mx + 0.25, my + 0.04));
        c.stroke();
      }
    }
  });

  // Margelle : bande de pierre claire au bord du quai, avec ses joints et son ombre portée.
  const top = edge(Math.max(L, t.minX), Math.min(R, t.maxX), 0, false);
  const lip = edge(Math.max(L, t.minX), Math.min(R, t.maxX), ROWS[0]![0], true);
  c.beginPath();
  [...top, ...lip].forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
  const cg = c.createLinearGradient(0, cam.sy(0) - ppm * 0.6, 0, cam.sy(0) + ppm * 0.6);
  cg.addColorStop(0, tone.coping);
  cg.addColorStop(1, mix(tone.coping, tone.top, 0.55));
  c.fillStyle = cg;
  c.fill();
  c.strokeStyle = 'rgba(30,14,30,0.35)';
  c.lineWidth = Math.max(1.5, ppm * 0.07);
  c.beginPath();
  lip.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.stroke();
  c.strokeStyle = tone.joint;
  c.lineWidth = Math.max(1, ppm * 0.04);
  for (let x = Math.ceil(L / (CELL * 1.5)) * CELL * 1.5; x < R; x += CELL * 1.5) {
    c.beginPath();
    c.moveTo(cam.sx(x), under(x, 0.04));
    c.lineTo(cam.sx(x), under(x, ROWS[0]![0]));
    c.stroke();
  }
  // Lumière du couchant (ou des néons) qui glisse sur la margelle.
  c.strokeStyle = tone.light;
  c.lineWidth = Math.max(2, ppm * 0.12);
  c.beginPath();
  top.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y + ppm * 0.1) : c.lineTo(x, y + ppm * 0.1)));
  c.stroke();
  c.restore();
}

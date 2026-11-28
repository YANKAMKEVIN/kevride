import { makeRng, type Rng } from '../core/rng';
import type { Palette, Spot } from '../game/levels';

/**
 * Arrière-plans en couches parallaxes, peints procéduralement dans des toiles hors écran
 * (régénérées seulement au redimensionnement). Une illustration peinte, si elle existe,
 * remplace la couche lointaine.
 */
export interface BackdropLayers {
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  w: number;
  h: number;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

type Motif = (c: CanvasRenderingContext2D, x: number, base: number, s: number, rng: Rng, p: Palette) => number;

const house: Motif = (c, x, base, s, rng) => {
  const w = s * (0.6 + rng.next() * 0.7);
  const h = s * (0.7 + rng.next() * 1.3);
  c.fillRect(x, base - h, w, h);
  if (rng.next() < 0.6) {
    c.beginPath();
    c.moveTo(x - s * 0.05, base - h);
    c.lineTo(x + w / 2, base - h - s * 0.35);
    c.lineTo(x + w + s * 0.05, base - h);
    c.fill();
  }
  if (rng.next() < 0.25) c.fillRect(x + w * 0.7, base - h - s * 0.3, s * 0.08, s * 0.3);
  return w + s * 0.05;
};

const tower: Motif = (c, x, base, s, rng) => {
  const w = s * 0.35;
  const h = s * (2.2 + rng.next());
  c.fillRect(x, base - h, w, h);
  c.fillRect(x - w * 0.25, base - h, w * 1.5, s * 0.12);
  c.beginPath();
  c.moveTo(x - w * 0.1, base - h);
  c.lineTo(x + w / 2, base - h - s * 0.4);
  c.lineTo(x + w * 1.1, base - h);
  c.fill();
  return w + s * 0.5;
};

const crane: Motif = (c, x, base, s) => {
  c.fillRect(x, base - s * 2.6, s * 0.12, s * 2.6);
  c.fillRect(x - s * 0.6, base - s * 2.6, s * 1.8, s * 0.1);
  c.fillRect(x + s * 1.1, base - s * 2.5, s * 0.03, s * 0.8);
  return s * 1.6;
};

const palm: Motif = (c, x, base, s) => {
  c.save();
  c.lineWidth = s * 0.09;
  c.strokeStyle = c.fillStyle as string;
  c.beginPath();
  c.moveTo(x, base);
  c.quadraticCurveTo(x + s * 0.2, base - s, x + s * 0.1, base - s * 1.8);
  c.stroke();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    c.beginPath();
    c.moveTo(x + s * 0.1, base - s * 1.8);
    c.quadraticCurveTo(x + s * 0.1 + Math.cos(a) * s * 0.5, base - s * 1.8 + Math.sin(a) * s * 0.5 - s * 0.15, x + s * 0.1 + Math.cos(a) * s * 0.85, base - s * 1.8 + Math.sin(a) * s * 0.4 + s * 0.25);
    c.stroke();
  }
  c.restore();
  return s * 0.9;
};

const arch: Motif = (c, x, base, s) => {
  const w = s * 1.8;
  const h = s * 2.4;
  c.beginPath();
  c.rect(x, base - h, w, h);
  c.moveTo(x + w * 0.2, base);
  c.lineTo(x + w * 0.2, base - h * 0.55);
  c.arc(x + w / 2, base - h * 0.55, w * 0.3, Math.PI, 0);
  c.lineTo(x + w * 0.8, base);
  c.closePath();
  c.fill('evenodd');
  return w;
};

const bridge: Motif = (c, x, base, s) => {
  const w = s * 3;
  c.beginPath();
  c.moveTo(x, base - s * 0.9);
  c.lineTo(x + w, base - s * 0.9);
  c.lineTo(x + w, base);
  c.arc(x + w / 2, base, w * 0.42, 0, Math.PI, true);
  c.lineTo(x, base);
  c.closePath();
  c.fill();
  return w + s * 0.3;
};

const tree: Motif = (c, x, base, s, rng) => {
  c.fillRect(x, base - s * 0.9, s * 0.08, s * 0.9);
  c.beginPath();
  c.ellipse(x + s * 0.04, base - s * 1.2, s * (0.35 + rng.next() * 0.2), s * 0.45, 0, 0, Math.PI * 2);
  c.fill();
  return s * 0.8;
};

const MOTIFS: Record<string, { far: Motif[]; mid: Motif[] }> = {
  quai: { far: [house, house, house, tower], mid: [house, crane, house] },
  parking: { far: [house, house, tower], mid: [house, house, tower] },
  marche: { far: [house, arch, house], mid: [arch, house, tree] },
  bassins: { far: [house, bridge, tree], mid: [tree, house, bridge] },
  viaduc: { far: [house, house, tower], mid: [arch, arch, house] },
  cuvette: { far: [house, palm, tower], mid: [palm, house, palm] },
};

function drawSkyline(c: CanvasRenderingContext2D, w: number, base: number, s: number, motifs: Motif[], rng: Rng, p: Palette): void {
  let x = -s;
  while (x < w + s) {
    const m = motifs[Math.floor(rng.next() * motifs.length)]!;
    x += m(c, x, base, s, rng, p) + rng.next() * s * 0.3;
  }
}

function windows(c: CanvasRenderingContext2D, w: number, base: number, s: number, rng: Rng, color: string): void {
  c.fillStyle = color;
  for (let i = 0; i < w / (s * 0.3); i++) {
    if (rng.next() < 0.55) continue;
    const x = rng.next() * w;
    const y = base - s * (0.25 + rng.next() * 1.4);
    c.fillRect(x, y, s * 0.09, s * 0.12);
  }
}

export function buildBackdrop(spot: Spot, w: number, h: number): BackdropLayers {
  const p = spot.palette;
  const rng = makeRng(spot.id.length * 977 + spot.unlock * 31);
  const tileW = Math.max(w * 1.6, 1200);
  const far = canvas(tileW, h);
  const mid = canvas(tileW, h);
  const motifs = MOTIFS[spot.id] ?? MOTIFS.quai!;
  const s = h * 0.09;

  const fc = far.getContext('2d')!;
  const farBase = h * 0.62;
  // Collines / mer lointaine.
  fc.fillStyle = mix(p.far, p.skyBottom, 0.45);
  fc.beginPath();
  fc.moveTo(0, farBase);
  for (let x = 0; x <= tileW; x += tileW / 12) fc.lineTo(x, farBase - h * (0.08 + 0.06 * Math.sin((x / tileW) * Math.PI * 4 + 1)));
  fc.lineTo(tileW, h);
  fc.lineTo(0, h);
  fc.fill();
  fc.fillStyle = mix(p.far, p.skyBottom, 0.25);
  drawSkyline(fc, tileW, farBase, s * 0.8, motifs.far, rng, p);
  fc.fillRect(0, farBase, tileW, h - farBase);
  if (p.night) windows(fc, tileW, farBase, s * 0.8, rng, '#ffd98a');

  const mc = mid.getContext('2d')!;
  const midBase = h * 0.74;
  mc.fillStyle = p.mid;
  drawSkyline(mc, tileW, midBase, s * 1.25, motifs.mid, rng, p);
  mc.fillRect(0, midBase, tileW, h - midBase);
  windows(mc, tileW, midBase, s * 1.25, rng, p.night ? '#ff8ad8' : mix(p.mid, p.sun, 0.35));
  // Brume au pied de la couche intermédiaire.
  const g = mc.createLinearGradient(0, midBase - s * 2, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, hexA(p.skyBottom, 0.35));
  mc.fillStyle = g;
  mc.fillRect(0, midBase - s * 2, tileW, h);
  return { far, mid, w: tileW, h };
}

export function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Ciel : dégradé, soleil (ou lune et étoiles la nuit). */
export function drawSky(c: CanvasRenderingContext2D, w: number, h: number, p: Palette, t: number, sunX: number): void {
  const g = c.createLinearGradient(0, 0, 0, h * 0.75);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(1, p.skyBottom);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const sy = h * 0.36;
  const r = h * (p.night ? 0.05 : 0.09);
  if (p.night) {
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 137.5) % w;
      const y = ((i * 71.3) % (h * 0.5)) + 4;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      c.globalAlpha = 0.3 + 0.5 * tw;
      c.fillRect(x, y, 1.6, 1.6);
    }
    c.globalAlpha = 1;
  }
  const halo = c.createRadialGradient(sunX, sy, r * 0.4, sunX, sy, r * 5);
  halo.addColorStop(0, hexA(p.sun, 0.55));
  halo.addColorStop(1, hexA(p.sun, 0));
  c.fillStyle = halo;
  c.fillRect(0, 0, w, h);
  c.fillStyle = p.sun;
  c.beginPath();
  c.arc(sunX, sy, r, 0, Math.PI * 2);
  c.fill();
  if (!p.night) {
    // Bandes de nuages peints.
    c.fillStyle = hexA('#ffffff', 0.16);
    for (let i = 0; i < 4; i++) {
      const y = h * (0.12 + i * 0.08);
      const x = ((i * 397 + t * (6 + i * 3)) % (w + 400)) - 200;
      c.beginPath();
      c.ellipse(x, y, 160 + i * 30, 10 + i * 3, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
}

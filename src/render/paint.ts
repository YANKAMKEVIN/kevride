import type { Rng } from '../core/rng';
import type { Palette } from '../game/levels';
import { hexA, mix } from './backdrop';

/**
 * Premier plan peint (version 1.5) : les silhouettes d'immeubles unies juraient avec les décors peints.
 * On les repeint par-dessus (composition « source-atop », seuls les pixels des immeubles sont touchés) :
 * lumière du couchant qui coule du haut, liseré doré sur les toits, coups de pinceau, fenêtres allumées
 * en rangées, puis brume du port au pied. Les calculs sont des fonctions pures, testées dans
 * tests/paint.test.ts.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Fenêtres en rangées régulières (étages), allumées au hasard : pas de confettis jetés sur la façade. */
export function windowGrid(width: number, base: number, s: number, rng: Rng, lit = 0.35): Rect[] {
  const out: Rect[] = [];
  const ww = s * 0.11;
  const wh = s * 0.15;
  const stepX = s * 0.32;
  const stepY = s * 0.34;
  for (let row = 1; row <= 5; row++) {
    const y = base - row * stepY - wh;
    for (let x = s * 0.1; x + ww < width; x += stepX) {
      if (rng.next() < lit) out.push({ x, y, w: ww, h: wh });
    }
  }
  return out;
}

/** Enduits du port (ocre, terre cuite, sable, rose) fondus dans la palette du spot : une façade par immeuble. */
export const STUCCO = ['#e9b98c', '#d98f6b', '#f1d3a1', '#c77d62', '#e6a6a0', '#b9a07c'];

export function facadeColors(p: Palette): string[] {
  return STUCCO.map((c) => mix(p.mid, c, p.night ? 0.3 : 0.8));
}

/** Couleurs du premier plan peint, tirées de la palette du spot. */
export function layerColors(p: Palette): { top: string; base: string; rim: string; window: string; shutter: string; haze: string } {
  return {
    top: mix(p.sun, '#ffffff', 0.35),
    base: mix(p.mid, '#000000', 0.12),
    rim: p.night ? p.accent : mix(p.sun, '#ffffff', 0.2),
    window: p.night ? '#ffd98a' : mix(p.mid, '#1d2a3a', 0.55),
    shutter: '#2f7f86',
    haze: p.skyBottom,
  };
}

/** Repeint une couche de silhouettes déjà dessinée en aplat (`top` : haut des plus hauts toits, `base` : pied). */
export function paintLayer(c: CanvasRenderingContext2D, w: number, h: number, top: number, base: number, s: number, p: Palette, rng: Rng): void {
  const col = layerColors(p);
  const shape = c.canvas;

  // 1. Liseré du couchant : une copie dorée de la silhouette, décalée vers le haut, glissée derrière.
  const rim = document.createElement('canvas');
  rim.width = shape.width;
  rim.height = shape.height;
  const rc = rim.getContext('2d')!;
  rc.drawImage(shape, 0, 0);
  rc.globalCompositeOperation = 'source-in';
  rc.fillStyle = hexA(col.rim, 0.9);
  rc.fillRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = 'destination-over';
  c.drawImage(rim, 1.5, -Math.max(2, s * 0.06));
  c.restore();

  c.save();
  c.globalCompositeOperation = 'source-atop';
  // 2. Lumière qui coule du ciel : façades éclairées en haut, ombrées au pied (les enduits restent visibles).
  const g = c.createLinearGradient(0, top, 0, base);
  g.addColorStop(0, hexA(col.top, 0.1));
  g.addColorStop(0.45, hexA(col.top, 0));
  g.addColorStop(1, hexA(col.base, 0.55));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // 3. Coups de pinceau : traits obliques translucides, clairs et sombres.
  for (let i = 0; i < w / 6; i++) {
    const x = rng.next() * w;
    const y = top + rng.next() * (base - top);
    const len = s * (0.3 + rng.next() * 0.7);
    c.strokeStyle = rng.next() < 0.5 ? hexA('#ffffff', 0.05 + rng.next() * 0.05) : hexA('#000000', 0.05 + rng.next() * 0.06);
    c.lineWidth = s * (0.05 + rng.next() * 0.08);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + len * 0.35, y + len);
    c.stroke();
  }
  // 4. Fenêtres allumées en rangées, avec une petite lueur.
  for (const r of windowGrid(w, base, s, rng, p.night ? 0.45 : 0.3)) {
    if (p.night) {
      c.fillStyle = hexA(col.window, 0.22);
      c.fillRect(r.x - r.w * 0.5, r.y - r.h * 0.35, r.w * 2, r.h * 1.7);
    } else {
      // Volets peints de part et d'autre de la fenêtre.
      c.fillStyle = hexA(col.shutter, 1);
      c.fillRect(r.x - r.w * 0.45, r.y, r.w * 0.4, r.h);
      c.fillRect(r.x + r.w * 1.05, r.y, r.w * 0.4, r.h);
    }
    c.fillStyle = hexA(col.window, p.night ? 0.95 : 0.8);
    c.fillRect(r.x, r.y, r.w, r.h);
  }
  c.restore();

  // 5. Brume du port au pied des immeubles (sur toute la largeur).
  const haze = c.createLinearGradient(0, base - s * 2.4, 0, h);
  haze.addColorStop(0, hexA(col.haze, 0));
  haze.addColorStop(0.6, hexA(col.haze, 0.12));
  haze.addColorStop(1, hexA(col.haze, 0.3));
  c.fillStyle = haze;
  c.fillRect(0, base - s * 2.4, w, h - base + s * 2.4);
}

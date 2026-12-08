import { describe, expect, it } from 'vitest';
import { makeRng } from '../src/core/rng';
import { SPOTS } from '../src/game/levels';
import { facadeColors, layerColors, STUCCO, windowGrid } from '../src/render/paint';

describe('premier plan peint', () => {
  it('les fenêtres tombent en rangées régulières, dans la largeur et au-dessus du pied', () => {
    const s = 80;
    const base = 500;
    const rects = windowGrid(1200, base, s, makeRng(7), 1);
    expect(rects.length).toBeGreaterThan(20);
    const rows = new Set(rects.map((r) => r.y));
    expect(rows.size).toBe(5);
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThan(1200);
      expect(r.y + r.h).toBeLessThan(base);
    }
  });

  it('allume à peu près la part demandée, et rien à zéro', () => {
    const all = windowGrid(2000, 500, 60, makeRng(3), 1).length;
    const some = windowGrid(2000, 500, 60, makeRng(3), 0.35).length;
    expect(some / all).toBeGreaterThan(0.2);
    expect(some / all).toBeLessThan(0.5);
    expect(windowGrid(2000, 500, 60, makeRng(3), 0)).toHaveLength(0);
  });

  it('même graine, même façade (décor stable au redimensionnement)', () => {
    expect(windowGrid(900, 400, 50, makeRng(11))).toEqual(windowGrid(900, 400, 50, makeRng(11)));
  });

  it('chaque spot a des façades éclairées en haut, sombres au pied, et un liseré distinct', () => {
    for (const spot of SPOTS) {
      const c = layerColors(spot.palette);
      for (const v of Object.values(c)) expect(v).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.top).not.toBe(spot.palette.mid);
      expect(c.top).not.toBe(c.base);
      expect(c.rim).not.toBe(c.top);
      const lum = (h: string) => {
        const n = parseInt(h.slice(1), 16);
        return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255);
      };
      expect(lum(c.base)).toBeLessThan(lum(c.top) + 1);
    }
  });

  it('les façades prennent des enduits variés, plus chauds que la silhouette unie', () => {
    for (const spot of SPOTS) {
      const f = facadeColors(spot.palette);
      expect(f).toHaveLength(STUCCO.length);
      expect(new Set(f).size).toBe(STUCCO.length);
      for (const c of f) {
        const n = parseInt(c.slice(1), 16);
        const m = parseInt(spot.palette.mid.slice(1), 16);
        // Plus de rouge que la silhouette d'origine : la façade se réchauffe.
        expect((n >> 16) & 255).toBeGreaterThan((m >> 16) & 255);
      }
    }
  });
});

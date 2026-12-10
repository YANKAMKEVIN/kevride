import { describe, expect, it } from 'vitest';
import { SPOTS } from '../src/game/levels';
import { CELL, ROWS, hash, jointX, quayTones, stoneRow } from '../src/render/quay';

const hex = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const warmth = (c: string): number => hex(c)[0]! - hex(c)[2]!;

describe('le quai peint', () => {
  it('le bruit est déterministe et dans [0, 1[', () => {
    for (let i = -20; i < 20; i++) {
      const v = hash(i, 2);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(hash(i, 2)).toBe(v);
    }
  });

  it('les dalles se suivent sans trou ni chevauchement, et restent larges', () => {
    for (let row = 0; row < ROWS.length; row++) {
      const s = stoneRow(-5, 60, row);
      expect(s[0]!.x1).toBeLessThanOrEqual(-5);
      expect(s[s.length - 1]!.x2).toBeGreaterThanOrEqual(60);
      for (let i = 1; i < s.length; i++) expect(s[i]!.x1).toBeCloseTo(s[i - 1]!.x2, 9);
      for (const st of s) {
        expect(st.x2 - st.x1).toBeGreaterThan(CELL * 0.6);
        expect(Math.abs(st.shade)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('les rangs sont décalés : les joints ne s’alignent pas d’un rang à l’autre', () => {
    let aligned = 0;
    for (let k = 0; k < 30; k++) if (Math.abs(jointX(k, 0) - jointX(k, 1)) < 0.2) aligned++;
    expect(aligned).toBeLessThan(3);
  });

  it('les dalles sont fixées au monde : elles défilent avec la caméra, sans scintiller', () => {
    const a = stoneRow(0, 20, 1);
    const b = stoneRow(7, 30, 1);
    const shared = a.filter((s) => s.x1 >= 7 && s.x2 <= 20);
    for (const s of shared) expect(b).toContainEqual(s);
    expect(shared.length).toBeGreaterThan(3);
  });

  it('les rangs descendent sans trou sous la margelle', () => {
    for (let i = 1; i < ROWS.length; i++) expect(ROWS[i]![0]).toBe(ROWS[i - 1]![1]);
    expect(ROWS[0]![0]).toBeGreaterThan(0.3);
  });

  it('le sol de jour prend la pierre chaude du port ; la margelle est plus claire que les dalles', () => {
    for (const sp of SPOTS) {
      const t = quayTones(sp.palette);
      const lum = (c: string): number => hex(c).reduce((a, v) => a + v, 0);
      expect(lum(t.coping)).toBeGreaterThan(lum(t.top));
      expect(lum(t.bottom)).toBeLessThan(lum(t.top));
      if (!sp.palette.night) expect(warmth(t.top)).toBeGreaterThan(warmth(sp.palette.ground));
    }
  });
});

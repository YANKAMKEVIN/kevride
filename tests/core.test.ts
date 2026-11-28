import { describe, expect, it } from 'vitest';
import { approach, clamp, lerp, nearestHalfTurn, smoothstep } from '../src/core/math';
import { makeRng } from '../src/core/rng';
import { Combo, repetitionFactor } from '../src/game/combo';
import { readDir, spinName, withSpin } from '../src/game/tricks';

describe('maths', () => {
  it('clamp, lerp, approach', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(lerp(0, 10, 0.25)).toBe(2.5);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(10, 0, 3)).toBe(7);
    expect(approach(1, 2, 5)).toBe(2);
  });
  it('arrondit au demi-tour le plus proche', () => {
    expect(nearestHalfTurn(170)).toBe(180);
    expect(nearestHalfTurn(80)).toBe(0);
    expect(nearestHalfTurn(-370)).toBe(-360);
    expect(nearestHalfTurn(500)).toBe(540);
  });
  it('smoothstep borné', () => {
    expect(smoothstep(-1)).toBe(0);
    expect(smoothstep(2)).toBe(1);
    expect(smoothstep(0.5)).toBe(0.5);
  });
});

describe('aléatoire déterministe', () => {
  it('même graine, même suite', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });
  it('valeurs dans [0,1[ et range respecté', () => {
    const r = makeRng(1);
    for (let i = 0; i < 500; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const k = r.range(3, 4);
      expect(k).toBeGreaterThanOrEqual(3);
      expect(k).toBeLessThan(4);
    }
  });
});

describe('lecture des directions', () => {
  it('relative au sens de roulage', () => {
    expect(readDir(0, 0, 1)).toBe('neutre');
    expect(readDir(0, 1, 1)).toBe('haut');
    expect(readDir(0, -1, -1)).toBe('bas');
    expect(readDir(1, 0, 1)).toBe('avant');
    expect(readDir(1, 0, -1)).toBe('arriere');
    expect(readDir(-1, 0.2, -1)).toBe('avant');
  });
  it('noms de rotation', () => {
    expect(spinName(360)).toBe('Rotation 360°');
    expect(withSpin('Kickflip', 180)).toBe('180 Kickflip');
    expect(withSpin('Kickflip', 0)).toBe('Kickflip');
  });
});

describe('combo', () => {
  it('points × nombre de figures, ollie hors multiplicateur', () => {
    const c = new Combo();
    c.add('Ollie', 'ollie', 25);
    c.add('Kickflip', 'flip', 100);
    c.add('50-50', 'grind', 100);
    expect(c.multiplier).toBe(2);
    expect(c.base).toBe(225);
    expect(c.total).toBe(450);
  });
  it('répétition dégressive jusqu’à 25 %', () => {
    expect(repetitionFactor(0)).toBe(1);
    expect(repetitionFactor(1)).toBe(0.75);
    expect(repetitionFactor(5)).toBe(0.25);
    const c = new Combo();
    for (let i = 0; i < 5; i++) c.add('Kickflip', 'flip', 100);
    expect(c.base).toBe(100 + 75 + 50 + 25 + 25);
  });
  it('figures tenues et améliorées', () => {
    const c = new Combo();
    const e = c.add('Indy', 'grab', 150);
    c.addHold(e, 50);
    expect(c.base).toBe(200);
    c.upgrade(e, 'Double Kickflip', 220);
    expect(c.entries[0]!.name).toBe('Double Kickflip');
    expect(c.base).toBe(220);
  });
  it('encaisse et perd', () => {
    const c = new Combo();
    c.add('Kickflip', 'flip', 100);
    c.add('Indy', 'grab', 150);
    expect(c.label()).toBe('Kickflip + Indy');
    expect(c.bank()).toBe(500);
    expect(c.active).toBe(false);
    c.add('Heelflip', 'flip', 100);
    expect(c.bail()).toBe(100);
    expect(c.total).toBe(0);
  });
  it('libellé tronqué pour les longs combos', () => {
    const c = new Combo();
    for (let i = 0; i < 9; i++) c.add(`F${i}`, 'flip', 10);
    expect(c.label(3)).toBe('… + F6 + F7 + F8');
  });
});

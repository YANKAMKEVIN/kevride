import { describe, expect, it } from 'vitest';
import { DT, Skater, type SkaterEvent } from '../src/game/skater';
import { groundY } from '../src/game/terrain';
import { cfg, flatTerrain, inp, place, runSkater } from './helpers';

const types = (ev: SkaterEvent[]): string[] => ev.map((e) => e.t);

/** Saut chargé puis relâché au pas courant. */
function ollie(sk: Skater, hold = 0.3): void {
  runSkater(sk, hold, () => inp({ jump: true }));
  sk.step(inp());
}

describe('roulage', () => {
  it('le rider pousse seul jusqu’à sa vitesse de croisière', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    runSkater(sk, 4);
    expect(sk.mode).toBe('ground');
    expect(sk.v).toBeGreaterThan(6.5);
    expect(sk.v).toBeLessThan(7.6);
    expect(sk.x).toBeGreaterThan(t.spawnX + 10);
  });
  it('pousser accélère, freiner fait demi-tour', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    runSkater(sk, 3, () => inp({ x: 1 }));
    expect(sk.v).toBeGreaterThan(9);
    runSkater(sk, 3, () => inp({ x: -1 }));
    expect(sk.v).toBeLessThan(0);
    expect(sk.travel).toBe(-1);
  });
  it('la statistique de vitesse change la croisière', () => {
    const t = flatTerrain();
    const fast = new Skater(t, cfg({ stats: { pop: 1, speed: 1.2, spin: 1, balance: 1 } }));
    runSkater(fast, 5);
    expect(fast.v).toBeGreaterThan(8);
  });
});

describe('ollie et air', () => {
  it('ollie chargé plus haut qu’un ollie sec', () => {
    const heights: number[] = [];
    for (const hold of [0.02, 0.45]) {
      const t = flatTerrain();
      const sk = new Skater(t, cfg());
      place(sk, t, 20, 8);
      ollie(sk, hold);
      let maxY = 0;
      runSkater(sk, 1.2, (_tt, s) => {
        maxY = Math.max(maxY, s.y);
        return inp();
      });
      heights.push(maxY);
      expect(sk.mode).toBe('ground');
    }
    expect(heights[1]!).toBeGreaterThan(heights[0]! + 0.3);
    expect(heights[1]!).toBeGreaterThan(1);
  });
  it('un ollie seul est encaissé à la réception', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk);
    runSkater(sk, 1.2);
    const bank = sk.events.find((e) => e.t === 'bank');
    expect(bank && bank.t === 'bank' && bank.points).toBe(25);
  });
  it('kickflip plaqué quand il a le temps', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.45);
    runSkater(sk, 0.05);
    runSkater(sk, 0.05, () => inp({ flip: true }));
    runSkater(sk, 1.2);
    expect(types(sk.events)).not.toContain('bail');
    const bank = sk.events.find((e) => e.t === 'bank');
    expect(bank?.t === 'bank' && bank.names).toEqual(['Ollie', 'Kickflip']);
  });
  it('flip lancé trop tard : chute', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.02);
    runSkater(sk, 0.4);
    runSkater(sk, 0.03, () => inp({ flip: true, x: 1 }));
    runSkater(sk, 1);
    const bail = sk.events.find((e) => e.t === 'bail');
    expect(bail?.t === 'bail' && bail.reason).toBe('flip');
  });
  it('double flip en rappuyant pendant le flip', () => {
    const t = flatTerrain([{ k: 'kicker', len: 3, h: 1.2 }]);
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.45);
    runSkater(sk, 0.03, () => inp({ flip: true }));
    runSkater(sk, 0.06);
    runSkater(sk, 0.03, () => inp({ flip: true }));
    runSkater(sk, 1.5);
    const bank = sk.events.find((e) => e.t === 'bank');
    expect(bank?.t === 'bank' && bank.names).toContain('Double Kickflip');
  });
  it('grab tenu : points qui montent, relâcher avant de toucher', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.45);
    runSkater(sk, 0.4, () => inp({ grab: true }));
    const pts = sk.combo.entries[1]!.points;
    expect(sk.combo.entries[1]!.name).toBe('Indy');
    expect(pts).toBeGreaterThan(150);
    runSkater(sk, 1);
    expect(types(sk.events)).not.toContain('bail');
  });
  it('grab gardé jusqu’au sol : chute (sans aide)', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.45);
    runSkater(sk, 1.5, () => inp({ grab: true }));
    expect(types(sk.events)).toContain('bail');
  });
  it('rotation 180 : réception en switch', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.45);
    runSkater(sk, 0.3, () => inp({ x: 1 }));
    runSkater(sk, 1);
    expect(types(sk.events)).toContain('spin');
    expect(sk.stance).toBe(-1);
    const bank = sk.events.find((e) => e.t === 'bank');
    expect(bank?.t === 'bank' && bank.names).toContain('Rotation 180°');
  });
  it('rotation inachevée au contact : chute', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.45);
    runSkater(sk, 0.85, () => inp({ x: 1 }));
    runSkater(sk, 1, (_t, s) => inp({ x: s.mode === 'air' ? 1 : 0 }));
    const bail = sk.events.find((e) => e.t === 'bail');
    // Soit il pose une rotation propre, soit il chute pour rotation : jamais de réception « de travers ».
    if (bail) expect(bail.t === 'bail' && bail.reason).toBe('rotation');
    else expect(Math.abs(sk.yaw)).toBe(0);
  });
});

describe('grind et manual', () => {
  it('grind sur un rail avec la touche, puis sortie en l’air', () => {
    const t = flatTerrain([{ k: 'flat', len: 20, rail: { at: 4, len: 12, h: 0.8 } }]);
    const r = t.rails[0]!;
    const sk = new Skater(t, cfg());
    place(sk, t, r.x1 - 3, 9);
    ollie(sk, 0.4);
    runSkater(sk, 3, (_t, s) => inp({ grind: s.mode === 'air', y: s.mode === 'grind' ? -(s.bal.b * 3 + s.bal.bv * 1.2) : 0 }));
    const ev = types(sk.events);
    expect(ev).toContain('grindStart');
    expect(ev).toContain('grindEnd');
    expect(ev).not.toContain('bail');
    const end = sk.events.find((e) => e.t === 'grindEnd');
    expect(end?.t === 'grindEnd' && end.distance).toBeGreaterThan(5);
  });
  it('sans la touche grind, on passe à travers', () => {
    const t = flatTerrain([{ k: 'flat', len: 20, rail: { at: 4, len: 12, h: 0.8 } }]);
    const sk = new Skater(t, cfg());
    place(sk, t, t.rails[0]!.x1 - 3, 9);
    ollie(sk, 0.4);
    runSkater(sk, 2);
    expect(types(sk.events)).not.toContain('grindStart');
  });
  it('l’aide accroche les rails automatiquement', () => {
    const t = flatTerrain([{ k: 'flat', len: 20, rail: { at: 4, len: 12, h: 0.8 } }]);
    const sk = new Skater(t, cfg({ assist: true }));
    place(sk, t, t.rails[0]!.x1 - 3, 9);
    ollie(sk, 0.4);
    runSkater(sk, 0.8);
    expect(types(sk.events)).toContain('grindStart');
  });
  it('sans équilibrer, le grind finit en chute', () => {
    const t = flatTerrain([{ k: 'flat', len: 40, rail: { at: 4, len: 34, h: 0.8 } }]);
    const sk = new Skater(t, cfg());
    place(sk, t, t.rails[0]!.x1 - 3, 9);
    ollie(sk, 0.4);
    runSkater(sk, 6, () => inp({ grind: true }));
    const bail = sk.events.find((e) => e.t === 'bail');
    expect(bail?.t === 'bail' && bail.reason).toBe('equilibre');
  });
  it('manual à la réception en tenant bas, le combo continue', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.4);
    runSkater(sk, 0.05, () => inp({ flip: true }));
    runSkater(sk, 1.2, (_t, s) => inp({ y: s.mode === 'air' ? -1 : -(s.bal.b * 3 + s.bal.bv * 1.2) }));
    expect(sk.mode).toBe('manual');
    expect(sk.combo.entries.map((e) => e.name)).toContain('Manual');
    expect(types(sk.events)).not.toContain('bank');
  });
  it('balance pilotée : manual tenu plus de 3 s', () => {
    const t = flatTerrain([{ k: 'flat', len: 60 }]);
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 6);
    sk.step(inp({ grind: true, y: -1 }));
    expect(sk.mode).toBe('manual');
    runSkater(sk, 3.5, (_t, s) => inp({ y: Math.max(-1, Math.min(1, -(s.bal.b * 5 + s.bal.bv * 2))) }));
    expect(sk.mode).toBe('manual');
    expect(sk.bal.time).toBeGreaterThan(3.4);
  });
});

describe('quarters, chutes et spécial', () => {
  it('décollage vertical à la lèvre du quarter, puis retour', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, t.lipRight - 12, 10);
    let vert = false;
    runSkater(sk, 4, (_t, s) => {
      if (s.mode === 'air' && s.vertAir) vert = true;
      return inp();
    });
    expect(vert).toBe(true);
    expect(sk.v).toBeLessThan(0);
    expect(sk.x).toBeLessThan(t.lipRight - 3);
  });
  it('après une chute, on se relève et on repart', () => {
    const t = flatTerrain();
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 8);
    ollie(sk, 0.02);
    runSkater(sk, 0.4);
    runSkater(sk, 0.03, () => inp({ flip: true, x: -1 }));
    runSkater(sk, 0.6);
    expect(sk.mode).toBe('bail');
    expect(sk.special).toBe(0);
    runSkater(sk, 1.5);
    expect(sk.mode).toBe('ground');
    expect(types(sk.events)).toContain('respawn');
    expect(sk.y).toBeCloseTo(groundY(t, sk.x), 3);
  });
  it('figure spéciale seulement jauge pleine (flip + grab ensemble)', () => {
    const t = flatTerrain([{ k: 'kicker', len: 3, h: 1.2 }]);
    const sk = new Skater(t, cfg());
    place(sk, t, 20, 9);
    ollie(sk, 0.45);
    sk.step(inp({ flip: true, grab: true }));
    expect(sk.trick?.kind).not.toBe('special');
    const sk2 = new Skater(t, cfg());
    place(sk2, t, 20, 9);
    sk2.special = 1;
    ollie(sk2, 0.45);
    sk2.step(inp({ flip: true, grab: true }));
    expect(sk2.trick?.kind).toBe('special');
    expect(types(sk2.events)).toContain('special');
  });
  it('déterminisme : mêmes entrées, même trajectoire', () => {
    const run = (): number[] => {
      const t = flatTerrain([{ k: 'flat', len: 20, rail: { at: 4, len: 12, h: 0.8 } }]);
      const sk = new Skater(t, cfg({ seed: 11 }));
      runSkater(sk, 6, (tt) => inp({ jump: Math.floor(tt / DT) % 150 < 40, grind: true, y: Math.sin(tt * 3) }));
      return [sk.x, sk.y, sk.v, sk.combo.total];
    };
    expect(run()).toEqual(run());
  });
});

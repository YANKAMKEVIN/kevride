import { describe, expect, it } from 'vitest';
import { SPOTS, terrainFor } from '../src/game/levels';
import { QP_MAX_DEG, QP_RADIUS, buildTerrain, groundY, onTransition, railLength, railPoint, railYAt, segmentIndex, slopeAngle } from '../src/game/terrain';

describe('construction du terrain', () => {
  const t = buildTerrain(
    [
      { k: 'flat', len: 10 },
      { k: 'kicker', len: 3, h: 1 },
      { k: 'stairs', n: 4, run: 0.5, rise: 0.25, dir: 1, rail: true, gap: { name: 'Marches', points: 300 } },
      { k: 'canyon', len: 6, depth: 1.5, h: 1.2, ramp: 3, gap: { name: 'Trou', points: 500 } },
      { k: 'box', len: 8, h: 0.6, ramp: 2, rail: true },
    ],
    { tags: [{ x: 5, h: 2 }], props: [{ kind: 'lamp', x: 3 }] },
  );

  it('abscisses croissantes (marches verticales autorisées)', () => {
    for (let i = 1; i < t.pts.length; i++) expect(t.pts[i]!.x).toBeGreaterThanOrEqual(t.pts[i - 1]!.x - 1e-9);
  });
  it('quarters aux deux bouts, à la bonne hauteur', () => {
    const qpH = QP_RADIUS * (1 - Math.cos((QP_MAX_DEG * Math.PI) / 180));
    expect(groundY(t, t.lipLeft + 0.001)).toBeCloseTo(qpH, 1);
    expect(groundY(t, t.lipRight - 0.001)).toBeCloseTo(qpH, 1);
    expect(onTransition(t, t.lipLeft + 1)).toBe(-1);
    expect(onTransition(t, t.lipRight - 1)).toBe(1);
    expect(onTransition(t, t.spawnX)).toBe(0);
  });
  it('revient au niveau 0 avant le quarter droit', () => {
    const w = QP_RADIUS * Math.sin((QP_MAX_DEG * Math.PI) / 180);
    expect(groundY(t, t.lipRight - w - 0.01)).toBeCloseTo(0, 1);
  });
  it('les marches descendent et portent une rampe', () => {
    const r = t.rails.find((x) => x.kind === 'rail' && x.y2 < x.y1);
    expect(r).toBeDefined();
    expect(railLength(r!)).toBeGreaterThan(1);
    expect(railYAt(r!, (r!.x1 + r!.x2) / 2)).toBeCloseTo((r!.y1 + r!.y2) / 2, 5);
    expect(railYAt(r!, r!.x2 + 1)).toBeNull();
    expect(railPoint(r!, 1).x).toBeCloseTo(r!.x2);
  });
  it('zones de gap déclarées', () => {
    expect(t.gaps.map((g) => g.name)).toEqual(['Marches', 'Trou']);
    const trou = t.gaps[1]!;
    expect(groundY(t, (trou.x1 + trou.x2) / 2)).toBeCloseTo(-2.5, 3);
  });
  it('décor posé sur le sol, bombes au-dessus', () => {
    expect(t.props[0]!.y).toBeCloseTo(groundY(t, t.props[0]!.x));
    expect(t.tags[0]!.y).toBeGreaterThan(groundY(t, t.tags[0]!.x));
  });
  it('segmentIndex et pentes', () => {
    const i = segmentIndex(t, t.spawnX);
    expect(t.pts[i]!.x).toBeLessThanOrEqual(t.spawnX);
    expect(slopeAngle(t, t.spawnX)).toBeCloseTo(0);
    const k = t.launches.find((l) => l.kind === 'kicker')!;
    expect(slopeAngle(t, k.x - 0.1)).toBeGreaterThan(0.3);
  });
  it('points de lancement triés', () => {
    for (let i = 1; i < t.launches.length; i++) expect(t.launches[i]!.x).toBeGreaterThanOrEqual(t.launches[i - 1]!.x);
  });
});

describe('les six spots', () => {
  it('six spots, 5 objectifs chacun, identifiants uniques', () => {
    expect(SPOTS).toHaveLength(6);
    const ids = SPOTS.flatMap((s) => s.objectives.map((o) => o.id));
    expect(new Set(ids).size).toBe(30);
    for (const s of SPOTS) expect(s.objectives).toHaveLength(5);
  });
  it('déblocages croissants et réalisables', () => {
    for (let i = 1; i < SPOTS.length; i++) {
      expect(SPOTS[i]!.unlock).toBeGreaterThan(SPOTS[i - 1]!.unlock);
      // Il faut pouvoir débloquer le spot avec les étoiles des spots précédents.
      expect(SPOTS[i]!.unlock).toBeLessThanOrEqual(i * 5);
    }
  });
  for (const s of SPOTS) {
    it(`${s.name} : 5 bombes au-dessus du sol, rails cohérents, gaps nommés`, () => {
      const t = terrainFor(s);
      expect(t.tags).toHaveLength(5);
      for (const tag of t.tags) {
        expect(tag.x).toBeGreaterThan(t.lipLeft + 2);
        expect(tag.x).toBeLessThan(t.lipRight - 2);
        expect(tag.y - groundY(t, tag.x)).toBeGreaterThan(0.5);
      }
      for (const r of t.rails) {
        expect(r.x2).toBeGreaterThan(r.x1);
        expect(r.y1 - groundY(t, r.x1 + 0.01)).toBeGreaterThan(0.3);
      }
      for (const o of s.objectives) if (o.kind === 'gap') expect(t.gaps.some((g) => g.name === o.gap)).toBe(true);
      expect(t.lipRight - t.lipLeft).toBeGreaterThan(70);
    });
  }
});

import { describe, expect, it } from 'vitest';
import { SPOTS, terrainFor, type Spot } from '../src/game/levels';
import { onTransition } from '../src/game/terrain';
import { botSession, tryLine } from './helpers';

/**
 * Faisabilité : chaque objectif des 30 est prouvé réalisable par la simulation,
 * soit par le bot pilote sur une session complète, soit par une ligne jouée à la main.
 */
const bots = new Map<string, ReturnType<typeof botSession>>();
const bot = (id: string): ReturnType<typeof botSession> => {
  let s = bots.get(id);
  if (!s) {
    s = botSession(id);
    bots.set(id, s);
  }
  return s;
};

/** Cherche un départ / saut qui atteint un but (bombe, gap…). */
type Extra = Parameters<typeof tryLine>[6];
const grindAssist: Extra = (_tt, ss) => {
  const k = ss.skater;
  return k.mode === 'grind' ? { y: Math.max(-1, Math.min(1, -(k.bal.b * 5 + k.bal.bv * 2))) } : { grind: k.mode === 'air' };
};

function search(spot: Spot, x: number, ok: (s: ReturnType<typeof tryLine>) => boolean, seconds = 3.2, extra: Extra = grindAssist): boolean {
  const t = terrainFor(spot);
  for (const dir of [1, -1] as const) {
    for (let d = 3; d <= 18; d += 1.5) {
      const x0 = x - dir * d;
      if (x0 < t.lipLeft + 1 || x0 > t.lipRight - 1 || onTransition(t, x0) !== 0) continue;
      for (const v of [8, 10, 12]) {
        for (let rel = 0.05; rel <= 2.0; rel += 0.12) {
          for (const hold of [0.05, 0.45]) {
            const s = tryLine(spot, x0, dir * v, rel, hold, seconds, extra);
            if (ok(s)) return true;
          }
        }
      }
    }
  }
  return false;
}

describe('faisabilité des 30 objectifs', () => {
  for (const spot of SPOTS) {
    describe(spot.name, () => {
      it('le bot traverse tout le spot et atteint les deux quarters', () => {
        const s = bot(spot.id);
        expect(s.finished).toBe(true);
        expect(s.stats.combos).toBeGreaterThan(10);
      });
      for (const o of spot.objectives) {
        it(`réalisable : ${o.id}`, () => {
          switch (o.kind) {
            case 'score':
            case 'combo':
              expect(bot(spot.id).isDone(o)).toBe(true);
              break;
            case 'tags': {
              const t = terrainFor(spot);
              for (const tag of t.tags) expect(search(spot, tag.x, (s) => s.tags.has(tag.id)), `bombe ${tag.id} à x=${tag.x.toFixed(1)}`).toBe(true);
              break;
            }
            case 'gap': {
              const g = terrainFor(spot).gaps.find((x) => x.name === o.gap)!;
              expect(search(spot, (g.x1 + g.x2) / 2, (s) => s.stats.gaps.has(o.gap) || s.skater.combo.entries.some((e) => e.name === o.gap), 4)).toBe(true);
              break;
            }
            case 'manual': {
              // Ligne jouée à la main : manual depuis le sol (grind + bas), équilibre corrigé.
              const t = terrainFor(spot);
              let best = 0;
              for (let x = t.lipLeft + 5; x < t.lipRight - 5 && best < o.seconds; x += 2) {
                for (const v of [6, -6]) {
                  const s = tryLine(spot, x, v, 99, 0, o.seconds + 1, (tt, ss) => {
                    const b = ss.skater.bal;
                    return tt < 0.05 ? { grind: true, y: -1 } : { y: Math.max(-1, Math.min(1, -(b.b * 5 + b.bv * 2))), jump: ss.skater.mode === 'manual' && tt > o.seconds + 0.3 };
                  });
                  best = Math.max(best, s.stats.longestManual, s.skater.bal.time);
                }
              }
              expect(best).toBeGreaterThanOrEqual(o.seconds);
              break;
            }
            case 'grind': {
              const t = terrainFor(spot);
              const ok = t.rails.some((r) => search(spot, r.x1 + 0.5, (s) => s.stats.longestGrind >= o.meters, 4) || search(spot, r.x2 - 0.5, (s) => s.stats.longestGrind >= o.meters, 4));
              expect(ok).toBe(true);
              break;
            }
            case 'spin': {
              // Air de transition : on tient la rotation jusqu'à l'angle voulu, puis on lâche.
              const t = terrainFor(spot);
              const spin: Extra = (_tt, ss) => ({ x: ss.skater.mode === 'air' && Math.abs(ss.skater.yaw) < o.deg - 45 ? 1 : 0 });
              const ok = search(spot, t.lipRight - 1, (s) => s.stats.maxSpin >= o.deg, 4, spin) || search(spot, t.lipLeft + 1, (s) => s.stats.maxSpin >= o.deg, 4, spin);
              expect(ok).toBe(true);
              break;
            }
            default: {
              // Figure imposée et spécial : le bot les réussit au fil de sessions.
              let done = false;
              for (const seed of [5, 6, 7, 8]) {
                const s: ReturnType<typeof botSession> = seed === 5 ? bot(spot.id) : botSession(spot.id, { seed });
                if (s.isDone(o)) {
                  done = true;
                  break;
                }
              }
              expect(done).toBe(true);
            }
          }
        });
      }
    });
  }
});

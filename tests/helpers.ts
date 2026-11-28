import { BOARDS, RIDERS, computeStats } from '../src/career/riders';
import { Bot } from '../src/game/bot';
import { spotById, type Spot } from '../src/game/levels';
import { Session } from '../src/game/session';
import { DT, Skater, type SkaterConfig } from '../src/game/skater';
import { buildTerrain, groundY, type Piece } from '../src/game/terrain';
import { NO_INPUT, type Input, type Terrain } from '../src/game/types';

export const BASE_STATS = computeStats(RIDERS[0]!, BOARDS[0]!, {});

export function cfg(over: Partial<SkaterConfig> = {}): SkaterConfig {
  return { stats: BASE_STATS, airSpecial: 'Spé Air', grindSpecial: 'Spé Grind', assist: false, seed: 3, ...over };
}

/** Terrain plat simple, avec rail optionnel, pour les tests unitaires de physique. */
export function flatTerrain(extra: Piece[] = []): Terrain {
  return buildTerrain([{ k: 'flat', len: 60 }, ...extra, { k: 'flat', len: 40 }], { tags: [], props: [] });
}

export function inp(o: Partial<Input> = {}): Input {
  return { ...NO_INPUT, ...o };
}

/** Fait tourner un skater avec une fonction d'entrée en fonction du temps. */
export function runSkater(sk: Skater, seconds: number, f: (t: number, sk: Skater) => Input = () => NO_INPUT): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) sk.step(f(i * DT, sk));
}

export function place(sk: Skater, t: Terrain, x: number, v: number): void {
  sk.x = x;
  sk.y = groundY(t, x);
  sk.v = v;
  sk.mode = 'ground';
  sk.facing = v >= 0 ? 1 : -1;
}

export function botSession(spotId: string, opts: { skill?: number; chain?: number; seconds?: number; seed?: number } = {}): Session {
  const s = new Session(spotById(spotId), cfg({ seed: opts.seed ?? 5 }));
  const bot = new Bot({ skill: opts.skill, chain: opts.chain });
  s.run(opts.seconds ?? 135, (ss) => bot.decide(ss));
  return s;
}

/**
 * Recherche une ligne jouable : on part à `x0` lancé à `v0`, on charge le saut puis
 * on le relâche à `releaseAt` secondes ; `extra` complète les entrées (grind, figure…).
 * Renvoie la session après `seconds`.
 */
export function tryLine(spot: Spot, x0: number, v0: number, releaseAt: number, hold: number, seconds: number, extra: (t: number, s: Session) => Partial<Input> = () => ({})): Session {
  const s = new Session(spot, cfg());
  place(s.skater, s.terrain, x0, v0);
  let t = 0;
  s.run(seconds, (ss) => {
    t += DT;
    const jump = t >= releaseAt - hold && t < releaseAt;
    return { ...NO_INPUT, jump, ...extra(t, ss) };
  });
  return s;
}

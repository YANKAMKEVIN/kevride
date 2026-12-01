import { SPOTS, type Spot } from '../game/levels';
import type { Session } from '../game/session';
import { BOARDS, MAX_UPGRADE, RIDERS, boardById, riderById, upgradePrice, type StatKey } from './riders';

export interface Totals {
  sessions: number;
  bails: number;
  combos: number;
  bestCombo: number;
  playTime: number;
  tags: number;
}

export interface Profile {
  cash: number;
  /** Objectifs réussis (identifiants). */
  completed: string[];
  best: Record<string, number>;
  riders: string[];
  rider: string;
  boards: string[];
  board: string;
  upgrades: Record<string, Partial<Record<StatKey, number>>>;
  totals: Totals;
  /** Figures déjà plaquées au moins une fois (carnet). */
  trickBook: string[];
  seenTutorial: boolean;
  /** Premier geste guidé fait (la main fantôme ne revient plus). */
  firstMove: boolean;
}

export function newProfile(): Profile {
  return {
    cash: 0,
    completed: [],
    best: {},
    riders: ['kev'],
    rider: 'kev',
    boards: ['brique'],
    board: 'brique',
    upgrades: {},
    totals: { sessions: 0, bails: 0, combos: 0, bestCombo: 0, playTime: 0, tags: 0 },
    trickBook: [],
    seenTutorial: false,
    firstMove: false,
  };
}

export function starCount(p: Profile): number {
  return p.completed.length;
}

export function spotStars(p: Profile, spot: Spot): number {
  return spot.objectives.filter((o) => p.completed.includes(o.id)).length;
}

export function isUnlocked(p: Profile, spot: Spot): boolean {
  return starCount(p) >= spot.unlock;
}

/** Le spot que l'accueil propose : le premier jamais ridé, sinon le plus avancé qui a encore
 * des objectifs, sinon le dernier ouvert. */
export function nextSpot(p: Profile): Spot {
  const open = SPOTS.filter((s) => isUnlocked(p, s));
  return open.find((s) => !p.best[s.id]) ?? [...open].reverse().find((s) => s.objectives.some((o) => !p.completed.includes(o.id))) ?? open[open.length - 1]!;
}

/** Un joueur tout neuf : ni session jouée ni premier geste fait. */
export function isNewPlayer(p: Profile): boolean {
  return p.totals.sessions === 0 && !p.firstMove;
}

export interface Rewards {
  cash: number;
  scoreCash: number;
  objectiveCash: number;
  newObjectives: string[];
  newBest: boolean;
  unlockedSpots: string[];
  newTricks: string[];
}

export const CASH_PER_OBJECTIVE = 400;
export const SCORE_PER_CASH = 50;

/** Applique le résultat d'une session au profil (argent, étoiles, records, carnet). */
export function applySession(p: Profile, s: Session): Rewards {
  const before = new Set(SPOTS.filter((sp) => isUnlocked(p, sp)).map((sp) => sp.id));
  const newObjectives = s.spot.objectives.map((o) => o.id).filter((id) => s.completed.has(id) && !p.completed.includes(id));
  p.completed.push(...newObjectives);
  const prevBest = p.best[s.spot.id] ?? 0;
  const newBest = s.score > prevBest;
  if (newBest) p.best[s.spot.id] = s.score;
  const scoreCash = Math.floor(s.score / SCORE_PER_CASH);
  const objectiveCash = newObjectives.length * CASH_PER_OBJECTIVE;
  p.cash += scoreCash + objectiveCash;
  const t = p.totals;
  t.sessions++;
  t.bails += s.stats.bails;
  t.combos += s.stats.combos;
  t.bestCombo = Math.max(t.bestCombo, s.stats.bestCombo);
  t.playTime += s.time;
  t.tags += s.tags.size;
  const newTricks: string[] = [];
  for (const name of s.stats.tricks) {
    if (!p.trickBook.includes(name)) {
      p.trickBook.push(name);
      newTricks.push(name);
    }
  }
  const unlockedSpots = SPOTS.filter((sp) => isUnlocked(p, sp) && !before.has(sp.id)).map((sp) => sp.id);
  return { cash: scoreCash + objectiveCash, scoreCash, objectiveCash, newObjectives, newBest, unlockedSpots, newTricks };
}

export type BuyResult = { ok: true } | { ok: false; reason: string };

export function buyRider(p: Profile, id: string): BuyResult {
  const r = RIDERS.find((x) => x.id === id);
  if (!r) return { ok: false, reason: 'Rider inconnu' };
  if (p.riders.includes(id)) return { ok: false, reason: 'Déjà dans ta bande' };
  if (p.cash < r.price) return { ok: false, reason: 'Pas assez de pièces' };
  p.cash -= r.price;
  p.riders.push(id);
  p.rider = id;
  return { ok: true };
}

export function buyBoard(p: Profile, id: string): BuyResult {
  const b = BOARDS.find((x) => x.id === id);
  if (!b) return { ok: false, reason: 'Planche inconnue' };
  if (p.boards.includes(id)) return { ok: false, reason: 'Déjà achetée' };
  if (p.cash < b.price) return { ok: false, reason: 'Pas assez de pièces' };
  p.cash -= b.price;
  p.boards.push(id);
  p.board = id;
  return { ok: true };
}

export function upgradeLevel(p: Profile, riderId: string, k: StatKey): number {
  return p.upgrades[riderId]?.[k] ?? 0;
}

export function buyUpgrade(p: Profile, riderId: string, k: StatKey): BuyResult {
  if (!p.riders.includes(riderId)) return { ok: false, reason: 'Rider pas encore recruté' };
  const lvl = upgradeLevel(p, riderId, k);
  if (lvl >= MAX_UPGRADE) return { ok: false, reason: 'Déjà au maximum' };
  const price = upgradePrice(lvl);
  if (p.cash < price) return { ok: false, reason: 'Pas assez de pièces' };
  p.cash -= price;
  p.upgrades[riderId] = { ...(p.upgrades[riderId] ?? {}), [k]: lvl + 1 };
  return { ok: true };
}

export function select(p: Profile, kind: 'rider' | 'board', id: string): boolean {
  if (kind === 'rider' && p.riders.includes(id)) {
    p.rider = id;
    return true;
  }
  if (kind === 'board' && p.boards.includes(id)) {
    p.board = id;
    return true;
  }
  return false;
}

/** Remet un profil chargé dans un état cohérent (ids inconnus, valeurs hors bornes). */
export function sanitize(p: Profile): Profile {
  const d = newProfile();
  const out: Profile = { ...d, ...p, totals: { ...d.totals, ...(p.totals ?? {}) } };
  out.cash = Number.isFinite(out.cash) ? Math.max(0, Math.floor(out.cash)) : 0;
  const objIds = new Set(SPOTS.flatMap((s) => s.objectives.map((o) => o.id)));
  out.completed = [...new Set((out.completed ?? []).filter((id) => objIds.has(id)))];
  out.riders = [...new Set(['kev', ...(out.riders ?? []).filter((id) => RIDERS.some((r) => r.id === id))])];
  out.boards = [...new Set(['brique', ...(out.boards ?? []).filter((id) => BOARDS.some((b) => b.id === id))])];
  if (!out.riders.includes(out.rider)) out.rider = 'kev';
  if (!out.boards.includes(out.board)) out.board = 'brique';
  riderById(out.rider);
  boardById(out.board);
  out.best = { ...(out.best ?? {}) };
  out.upgrades = { ...(out.upgrades ?? {}) };
  out.firstMove = out.firstMove === true;
  out.seenTutorial = out.seenTutorial === true;
  out.trickBook = Array.isArray(out.trickBook) ? out.trickBook.filter((x) => typeof x === 'string') : [];
  return out;
}

import { describe, expect, it } from 'vitest';
import { applySession, buyBoard, buyRider, buyUpgrade, isUnlocked, newProfile, sanitize, select, spotStars, starCount } from '../src/career/profile';
import { BOARDS, RIDERS, computeStats, levelToMul, statLevel, upgradePrice } from '../src/career/riders';
import { SPOTS, objectiveLabel, spotById } from '../src/game/levels';
import { Session } from '../src/game/session';
import { DT } from '../src/game/skater';
import { NO_INPUT } from '../src/game/types';
import { cfg } from './helpers';

describe('session chronométrée', () => {
  it('se termine à la sirène', () => {
    const s = new Session(spotById('quai'), cfg());
    s.run(125, () => NO_INPUT);
    expect(s.finished).toBe(true);
    expect(s.time).toBeGreaterThanOrEqual(120);
    expect(s.time).toBeLessThan(120 + 6.1);
    expect(s.remaining).toBe(0);
  });
  it('prolongation tant que le rider est en l’air', () => {
    const s = new Session(spotById('quai'), cfg());
    s.run(119.9, () => NO_INPUT);
    s.skater.mode = 'air';
    s.skater.vy = 8;
    s.skater.y += 0.5;
    s.run(0.2, () => NO_INPUT);
    expect(s.finished).toBe(false);
    expect(s.overtime).toBe(true);
    s.run(3, () => NO_INPUT);
    expect(s.finished).toBe(true);
  });
  it('ramasse une bombe de peinture en passant dessus', () => {
    const s = new Session(spotById('quai'), cfg());
    const tag = s.terrain.tags[0]!;
    s.skater.x = tag.x;
    s.skater.y = tag.y - 0.9;
    s.step(NO_INPUT);
    expect(s.tags.has(tag.id)).toBe(true);
    expect(s.feed.some((f) => f.kind === 'tag')).toBe(true);
  });
  it('objectif de score validé une seule fois', () => {
    const s = new Session(spotById('quai'), cfg());
    s.skater.combo.add('Test', 'flip', 30000);
    s.skater.combo.add('Test2', 'flip', 0);
    s.finish();
    expect(s.score).toBe(60000);
    expect(s.completed.has('quai-s1')).toBe(true);
    expect(s.completed.has('quai-c')).toBe(true);
    expect(s.newlyCompleted.filter((x) => x === 'quai-s1')).toHaveLength(1);
  });
  it('les objectifs déjà acquis ne sont pas « nouveaux »', () => {
    const s = new Session(spotById('quai'), cfg(), ['quai-s1']);
    s.skater.combo.add('Test', 'flip', 30000);
    s.finish();
    expect(s.newlyCompleted).not.toContain('quai-s1');
  });
  it('chaque objectif a un libellé', () => {
    for (const sp of SPOTS) for (const o of sp.objectives) expect(objectiveLabel(o).length).toBeGreaterThan(8);
  });
  it('pas de temps fixe', () => {
    expect(DT).toBeCloseTo(1 / 120);
  });
});

describe('carrière', () => {
  it('récompenses : pièces, étoiles, record, carnet, déblocage', () => {
    const p = newProfile();
    const s = new Session(spotById('quai'), cfg());
    s.skater.combo.add('Kickflip', 'flip', 20000);
    s.skater.combo.add('Indy', 'grab', 0);
    s.finish();
    const r = applySession(p, s);
    expect(r.newObjectives).toEqual(expect.arrayContaining(['quai-s1', 'quai-c']));
    expect(r.newBest).toBe(true);
    expect(p.best.quai).toBe(40000);
    expect(r.cash).toBe(Math.floor(40000 / 50) + r.newObjectives.length * 400);
    expect(p.trickBook).toEqual(expect.arrayContaining(['Kickflip', 'Indy']));
    expect(p.totals.sessions).toBe(1);
    expect(starCount(p)).toBe(r.newObjectives.length);
    // Deuxième session identique : plus de nouvel objectif, pas de nouveau record.
    const r2 = applySession(p, s);
    expect(r2.newObjectives).toEqual([]);
    expect(r2.newBest).toBe(false);
  });
  it('déblocage des spots par étoiles', () => {
    const p = newProfile();
    expect(isUnlocked(p, spotById('quai'))).toBe(true);
    expect(isUnlocked(p, spotById('parking'))).toBe(false);
    p.completed = ['quai-s1', 'quai-s2', 'quai-c'];
    expect(isUnlocked(p, spotById('parking'))).toBe(true);
    expect(spotStars(p, spotById('quai'))).toBe(3);
  });
  it('achats : rider, planche, entraînement', () => {
    const p = newProfile();
    expect(buyRider(p, 'lina')).toEqual({ ok: false, reason: 'Pas assez de pièces' });
    p.cash = 100000;
    expect(buyRider(p, 'lina').ok).toBe(true);
    expect(p.rider).toBe('lina');
    expect(buyRider(p, 'lina').ok).toBe(false);
    expect(buyRider(p, 'zorro').ok).toBe(false);
    expect(buyBoard(p, 'neon').ok).toBe(true);
    expect(p.board).toBe('neon');
    expect(buyBoard(p, 'neon').ok).toBe(false);
    for (let i = 0; i < 5; i++) expect(buyUpgrade(p, 'lina', 'pop').ok).toBe(true);
    expect(buyUpgrade(p, 'lina', 'pop')).toEqual({ ok: false, reason: 'Déjà au maximum' });
    expect(buyUpgrade(p, 'mara', 'pop').ok).toBe(false);
    expect(select(p, 'rider', 'kev')).toBe(true);
    expect(select(p, 'rider', 'mara')).toBe(false);
    expect(select(p, 'board', 'brique')).toBe(true);
    const spent = 2500 + 9000 + [0, 1, 2, 3, 4].reduce((a, l) => a + upgradePrice(l), 0);
    expect(p.cash).toBe(100000 - spent);
  });
  it('stats : niveaux bornés et multiplicateurs', () => {
    const kev = RIDERS[0]!;
    const neon = BOARDS.find((b) => b.id === 'neon')!;
    expect(statLevel(kev, neon, { pop: 5 }, 'pop')).toBe(9);
    expect(statLevel(RIDERS[3]!, neon, { pop: 5 }, 'pop')).toBe(10);
    expect(levelToMul('pop', 3)).toBe(1);
    const st = computeStats(kev, BOARDS[0]!, {});
    expect(st).toEqual({ pop: 1, speed: 1, spin: 1, balance: 1 });
    const lina = computeStats(RIDERS[1]!, BOARDS[0]!, {});
    expect(lina.spin).toBeGreaterThan(1.1);
  });
  it('sanitize répare un profil bancal', () => {
    const p = sanitize({ ...newProfile(), totals: undefined as never, trickBook: 'x' as never });
    expect(p.totals.sessions).toBe(0);
    expect(p.trickBook).toEqual([]);
  });
});

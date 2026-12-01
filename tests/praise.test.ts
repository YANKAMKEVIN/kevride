import { describe, expect, it } from 'vitest';
import { newProfile, nextSpot, isNewPlayer } from '../src/career/profile';
import { FAIL_TITLE, WIN_TITLES, isWin, nextReward, performanceLine, sessionTitle, type SessionSummary } from '../src/career/praise';
import { SPOTS, spotById } from '../src/game/levels';

const quai = spotById('quai');
const sum = (o: Partial<SessionSummary> = {}): SessionSummary => ({
  spot: quai,
  score: 12000,
  bestCombo: 2400,
  bails: 0,
  tags: 2,
  tagsTotal: 5,
  newObjectives: ['quai-s1'],
  newBest: true,
  prevBest: 0,
  ...o,
});
const none = (): boolean => false;

describe('bilan de session', () => {
  it('entre 6 et 8 titres de victoire, tous différents, qui varient', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => sessionTitle(i, sum())));
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });
  it('victoire = étoile ou record ; sinon un titre d’échec court', () => {
    expect(isWin(sum())).toBe(true);
    expect(isWin(sum({ newObjectives: [], newBest: true }))).toBe(true);
    const fail = sum({ newObjectives: [], newBest: false, prevBest: 20000 });
    expect(isWin(fail)).toBe(false);
    expect(sessionTitle(3, fail)).toBe(FAIL_TITLE);
  });
  it('la phrase nomme la performance', () => {
    const line = performanceLine(sum(), none);
    expect(line).toContain('1 étoile décrochée');
    expect(line).toContain((2400).toLocaleString('fr-FR'));
    expect(line).toContain('sans une seule chute');
    expect(performanceLine(sum({ newObjectives: ['a', 'b'], tags: 5 }), none)).toMatch(/2 étoiles décrochées.*les 5 bombes/);
    expect(performanceLine(sum({ newObjectives: ['a'], prevBest: 9000 }), none)).toContain(`record battu de ${(3000).toLocaleString('fr-FR')} points`);
  });
  it('l’échec dit pourquoi : l’objectif manqué et la règle des chutes', () => {
    const fail = sum({ newObjectives: [], newBest: false, prevBest: 20000, score: 6000, bails: 3 });
    const line = performanceLine(fail, none);
    const first = quai.objectives.find((o) => o.kind === 'score')!;
    expect(first.kind === 'score' && line).toContain(`${(first.kind === 'score' ? first.target - 6000 : 0).toLocaleString('fr-FR')} points`);
    expect(line).toContain('3 chutes ont effacé tes combos');
    const allScores = (id: string): boolean => quai.objectives.some((o) => o.id === id && o.kind === 'score');
    expect(performanceLine(sum({ newObjectives: [], newBest: false, prevBest: 20000, score: 15000, bails: 1 }), allScores)).toContain('pour battre ton record : 1 chute a effacé');
    expect(performanceLine(sum({ newObjectives: [], newBest: false, prevBest: 15000, score: 15000 }), allScores)).toContain('Record égalé');
  });
  it('la prochaine récompense : spot à ouvrir, puis rider, puis planche', () => {
    const p = newProfile();
    expect(nextReward(p)).toMatch(/^Encore \d+ étoiles? pour ouvrir /);
    p.completed = SPOTS.flatMap((s) => s.objectives.map((o) => o.id));
    expect(nextReward(p)).toMatch(/pour recruter|peut rejoindre/);
  });
  it('accueil : un joueur neuf part sur le premier spot, puis le spot qui attend', () => {
    const p = newProfile();
    expect(isNewPlayer(p)).toBe(true);
    expect(nextSpot(p).id).toBe('quai');
    p.firstMove = true;
    expect(isNewPlayer(p)).toBe(false);
    p.best.quai = 30000;
    p.completed = quai.objectives.map((o) => o.id);
    expect(nextSpot(p).id).toBe('parking');
  });
});

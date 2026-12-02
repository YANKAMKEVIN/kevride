// Le combo qui claque : tampon par palier, score qui défile, vibration et coup de zoom gradués.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BAIL_VIBE, GRADES, gradeFor, punchFor, rollDuration, rollScore, stampMs, stampPoints, vibeFor } from '../src/ui/stamp';

describe('paliers du tampon', () => {
  it('pas de tampon pour un petit combo', () => {
    expect(gradeFor(0)).toBeNull();
    expect(gradeFor(299)).toBeNull();
  });

  it('cinq paliers croissants, mots tous différents, qui finissent par « ! »', () => {
    expect(GRADES).toHaveLength(5);
    expect(new Set(GRADES.map((g) => g.word)).size).toBe(5);
    for (let i = 1; i < GRADES.length; i++) expect(GRADES[i]!.min).toBeGreaterThan(GRADES[i - 1]!.min);
    for (const g of GRADES) expect(g.word.endsWith(' !')).toBe(true);
  });

  it('chaque seuil donne son palier', () => {
    expect(gradeFor(300)).toEqual({ word: 'PROPRE !', tier: 1 });
    expect(gradeFor(1218)).toEqual({ word: 'SOLIDE !', tier: 2 });
    expect(gradeFor(2500)?.tier).toBe(3);
    expect(gradeFor(5999)?.tier).toBe(3);
    expect(gradeFor(6000)?.word).toBe('DINGUE !');
    expect(gradeFor(1e6)).toEqual({ word: 'LÉGENDAIRE !', tier: 5 });
  });
});

describe('score qui défile', () => {
  it('part de l’ancienne valeur et arrive pile sur la nouvelle', () => {
    const d = rollDuration(1200);
    expect(rollScore(100, 1300, 0, d)).toBe(100);
    expect(rollScore(100, 1300, d, d)).toBe(1300);
    expect(rollScore(100, 1300, d * 10, d)).toBe(1300);
  });

  it('monte sans jamais redescendre, et ralentit en arrivant', () => {
    const d = 0.6;
    let prev = 0;
    const steps: number[] = [];
    for (let t = 0; t <= d; t += 0.05) {
      const v = rollScore(0, 1000, t, d);
      expect(v).toBeGreaterThanOrEqual(prev);
      steps.push(v - prev);
      prev = v;
    }
    expect(steps[1]!).toBeGreaterThan(steps[steps.length - 1]!);
  });

  it('durée entre 0,35 et 0,9 s, plus longue pour un gros gain', () => {
    expect(rollDuration(0)).toBe(0);
    expect(rollDuration(10)).toBeGreaterThanOrEqual(0.35);
    expect(rollDuration(1e7)).toBeLessThanOrEqual(0.9);
    expect(rollDuration(5000)).toBeGreaterThan(rollDuration(100));
    expect(rollScore(5, 9, 0.1, 0)).toBe(9);
  });
});

describe('vibration et coup de zoom', () => {
  it('plus le palier est haut, plus ça vibre et plus la caméra bouge', () => {
    expect(vibeFor(0)).toEqual([]);
    for (let t = 1; t < 5; t++) {
      expect(vibeFor(t + 1).reduce((a, b) => a + b, 0)).toBeGreaterThan(vibeFor(t).reduce((a, b) => a + b, 0));
      expect(punchFor(t + 1)).toBeGreaterThan(punchFor(t));
    }
    expect(punchFor(99)).toBeLessThanOrEqual(0.16);
    expect(punchFor(-1)).toBe(0);
  });

  it('la gamelle a son motif à elle', () => {
    expect(BAIL_VIBE.length).toBeGreaterThan(1);
    expect(BAIL_VIBE).not.toEqual(vibeFor(2));
  });

  it('les grands moments restent un peu plus longtemps à l’écran', () => {
    expect(stampMs(5)).toBeGreaterThan(stampMs(1));
    expect(stampMs(0)).toBe(900);
  });
});

describe('texte des points', () => {
  it('signe et espace fine des milliers', () => {
    expect(stampPoints(1218)).toBe('+1 218');
    expect(stampPoints(450, true)).toBe('−450');
    expect(stampPoints(-12000, true)).toBe('−12 000');
  });
});

describe('téléphone en paysage', () => {
  it('le bouton pause fait 44 px et ne chevauche plus la jauge du spécial', () => {
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const block = css.slice(css.indexOf('@media (max-height: 500px)'));
    const pause = /\.pause-btn \{([^}]*)\}/.exec(block)?.[1] ?? '';
    expect(pause).toMatch(/width: 44px/);
    expect(pause).toMatch(/height: 44px/);
    expect(css).toMatch(/\.hud-right \{\s*margin-right: 52px;/);
  });
});

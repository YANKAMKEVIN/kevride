import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, deltaE, hex, simulate, type Deficiency, type Rgb } from './support/vision';

const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
const token = (name: string): Rgb => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css);
  if (!m) throw new Error(`jeton --${name} introuvable`);
  return hex(m[1]!);
};
const ink = token('ink');
const cream = token('cream');
const coral = token('coral');
const teal = token('teal');
const saffron = token('saffron');
const cobalt = token('cobalt');
/** Une couleur à opacité a posée sur un fond. */
const over = (c: Rgb, a: number, bg: Rgb): Rgb => c.map((v, i) => v * a + bg[i]! * (1 - a)) as Rgb;

describe('palette : contrastes mesurés', () => {
  it('texte d’encre sur les boutons de couleur (action, tactiles)', () => {
    for (const bg of [coral, teal, saffron, cream]) expect(contrast(ink, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('texte crème et safran sur les fonds sombres', () => {
    expect(contrast(cream, ink)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(saffron, ink)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(cream, cobalt)).toBeGreaterThanOrEqual(4.5);
    // Étoile creuse (crème à 78 %) sur la carte la plus sombre.
    expect(contrast(over(cream, 0.78, ink), ink)).toBeGreaterThanOrEqual(4.5);
    // Boutons discrets de l'accueil : crème sur verre d'encre à 78 % posé sur un ciel crème.
    expect(contrast(cream, over(ink, 0.78, cream))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme', () => {
  const rules: [string, Rgb][] = [
    ['SAUT', coral],
    ['FLIP', teal],
    ['GRAB', saffron],
    ['GRIND', cream],
  ];
  const kinds: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];
  it('les quatre boutons de figure restent distincts (ΔE ≥ 10)', () => {
    for (const d of kinds)
      for (let i = 0; i < rules.length; i++)
        for (let j = i + 1; j < rules.length; j++) {
          const e = deltaE(simulate(rules[i]![1], d), simulate(rules[j]![1], d));
          expect(e, `${rules[i]![0]} / ${rules[j]![0]} en ${d}`).toBeGreaterThanOrEqual(10);
        }
  });
  it('étoile gagnée et étoile creuse : ΔE ≥ 10 en plus de la forme (★ / ☆)', () => {
    for (const d of kinds) expect(deltaE(simulate(saffron, d), simulate(over(cream, 0.78, ink), d))).toBeGreaterThanOrEqual(10);
  });
});

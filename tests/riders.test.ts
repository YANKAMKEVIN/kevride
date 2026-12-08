import { describe, expect, it } from 'vitest';
import { RIDERS, riderById } from '../src/career/riders';

const HEX = /^#[0-9a-f]{6}$/i;

describe('riders : tenues', () => {
  it('chaque rider a toutes ses couleurs en hexadécimal et une coiffure connue', () => {
    for (const r of RIDERS) {
      for (const [k, v] of Object.entries(r.colors)) expect(v, `${r.id}.${k}`).toMatch(HEX);
      expect(['boucles', 'court', 'queue']).toContain(r.hairStyle);
    }
  });

  it('Kev porte la tenue de l’écran titre', () => {
    const kev = riderById('kev').colors;
    expect(kev.hoodie).toBe('#ff6b3d');
    expect(kev.cap).toBe('#3a46b4');
    expect(kev.pants).toBe('#34409c');
    expect(kev.wrist).toBe('#3fd0c9');
    expect(riderById('kev').hairStyle).toBe('boucles');
  });
});

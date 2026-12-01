import { describe, expect, it } from 'vitest';
import { HAND_PATH, guideStep, guideText, isFirstMove, type GuideState } from '../src/game/guide';

const base: GuideState = { done: false, phase: 'play', mode: 'ground', bot: false };

describe('premier geste guidé', () => {
  it('montre SAUT au sol, pendant le compte à rebours et la session', () => {
    expect(guideStep(base)).toBe('saut');
    expect(guideStep({ ...base, phase: 'countdown' })).toBe('saut');
  });
  it('se tait une fois le geste fait, en l’air, en pause, au menu, en démo ou sous le bot', () => {
    expect(guideStep({ ...base, done: true })).toBeNull();
    expect(guideStep({ ...base, mode: 'air' })).toBeNull();
    expect(guideStep({ ...base, mode: 'bail' })).toBeNull();
    expect(guideStep({ ...base, phase: 'paused' })).toBeNull();
    expect(guideStep({ ...base, phase: 'menu' })).toBeNull();
    expect(guideStep({ ...base, phase: 'attract' })).toBeNull();
    expect(guideStep({ ...base, bot: true })).toBeNull();
  });
  it('seul un ollie en session compte comme premier geste', () => {
    expect(isFirstMove({ t: 'ollie' }, 'play')).toBe(true);
    expect(isFirstMove({ t: 'ollie' }, 'attract')).toBe(false);
    expect(isFirstMove({ t: 'land' }, 'play')).toBe(false);
  });
  it('consigne adaptée au doigt et au clavier, main dessinée', () => {
    expect(guideText('saut', true)).toContain('SAUT');
    expect(guideText('saut', false)).toContain('Espace');
    expect(HAND_PATH.startsWith('M')).toBe(true);
  });
});

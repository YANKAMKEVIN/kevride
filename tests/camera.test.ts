import { describe, expect, it } from 'vitest';
import { Camera } from '../src/render/camera';

/** Hauteur du skateur à l'écran (environ 1,2 m debout), en pixels CSS. */
const riderPx = (w: number, h: number): number => {
  const cam = new Camera();
  cam.resize(w, h);
  return 1.2 * cam.ppm;
};

describe('caméra', () => {
  it('cadre le skateur assez grand sur un téléphone en portrait (au moins 48 px)', () => {
    expect(riderPx(390, 844)).toBeGreaterThanOrEqual(48);
    expect(riderPx(375, 667)).toBeGreaterThanOrEqual(48);
  });

  it('garde le cadrage large en paysage et sur ordinateur', () => {
    const cam = new Camera();
    cam.resize(1280, 720);
    expect(cam.right - cam.left).toBeGreaterThanOrEqual(15.5);
  });

  it('en portrait, garde au moins 5 m visibles devant le skateur lancé', () => {
    const cam = new Camera();
    cam.resize(390, 844);
    cam.snap(0, 0);
    for (let i = 0; i < 600; i++) cam.follow(0, 0, 0, 1, 12, 1 / 60);
    expect(cam.right).toBeGreaterThanOrEqual(5);
    expect(cam.left).toBeLessThan(-1);
  });
});

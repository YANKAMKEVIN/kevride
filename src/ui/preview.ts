import type { Board, Rider } from '../career/riders';
import { drawRider } from '../render/rider';

/** Dessine un rider en pose « ollie » dans une petite toile (sélection, briefing). */
export function riderPreview(rider: Rider, board: Board, w = 180, h = 220, pose: 'stand' | 'air' = 'stand'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const ppm = h / (pose === 'air' ? 2.4 : 2.05);
  drawRider(
    ctx,
    {
      x: w / 2,
      y: h * 0.93 - (pose === 'air' ? ppm * 0.25 : 0),
      ppm,
      angle: 0,
      facing: 1,
      yaw: 0,
      crouch: pose === 'air' ? 0.45 : 0.18,
      mode: pose === 'air' ? 'air' : 'ground',
      trick: pose === 'air' ? { kind: 'grab', dir: 'neutre', p: 1, doubled: false } : { kind: null, dir: 'neutre', p: 0, doubled: false },
      balance: 0,
      manualNose: false,
      bail: 0,
      time: 0,
      speed: 0,
      glow: false,
    },
    rider,
    board,
  );
  return c;
}

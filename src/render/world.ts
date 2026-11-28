import type { Palette } from '../game/levels';
import { groundY } from '../game/terrain';
import type { Prop, Rail, Span, Terrain } from '../game/types';
import { hexA, mix } from './backdrop';
import type { Camera } from './camera';

const OUTLINE = '#1b1530';

/** Terrain, modules, rails, décor et bombes de peinture. */
export function drawWorld(c: CanvasRenderingContext2D, t: Terrain, cam: Camera, p: Palette, time: number, collected: Set<number>): void {
  const L = cam.left - 2;
  const R = cam.right + 2;
  for (const pr of t.props) if (pr.x > L - 3 && pr.x < R + 3) drawProp(c, pr, cam, p, time);
  drawGround(c, t, cam, p, L, R);
  for (const r of t.rails) if (r.x2 > L && r.x1 < R) drawRail(c, r, t, cam, p);
  for (const tag of t.tags) {
    if (collected.has(tag.id) || tag.x < L || tag.x > R) continue;
    drawTag(c, cam.sx(tag.x), cam.sy(tag.y + Math.sin(time * 3 + tag.id) * 0.12), cam.ppm, p, time + tag.id);
  }
}

function profile(t: Terrain, x1: number, x2: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [{ x: x1, y: groundY(t, x1) }];
  for (const pt of t.pts) if (pt.x > x1 && pt.x < x2) out.push(pt);
  out.push({ x: x2, y: groundY(t, x2) });
  return out;
}

const SURF: Record<Span['surface'], { body: string; line: string }> = {
  beton: { body: '#8b8ea3', line: 'rgba(0,0,0,0.08)' },
  pave: { body: '#a08c7b', line: 'rgba(40,20,10,0.18)' },
  bois: { body: '#c08a52', line: 'rgba(70,35,10,0.35)' },
  metal: { body: '#6f7690', line: 'rgba(255,255,255,0.12)' },
  tuile: { body: '#c06a4a', line: 'rgba(60,20,10,0.25)' },
};

function drawGround(c: CanvasRenderingContext2D, t: Terrain, cam: Camera, p: Palette, L: number, R: number): void {
  const bottom = cam.h + 10;
  const ppm = cam.ppm;
  // Masse du sol principale.
  const pts = profile(t, Math.max(t.minX, L), Math.min(t.maxX, R));
  const g = c.createLinearGradient(0, cam.sy(0), 0, bottom);
  g.addColorStop(0, p.ground);
  g.addColorStop(1, mix(p.ground, '#140f24', 0.65));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(cam.sx(pts[0]!.x), bottom);
  for (const q of pts) c.lineTo(cam.sx(q.x), cam.sy(q.y));
  c.lineTo(cam.sx(pts[pts.length - 1]!.x), bottom);
  c.closePath();
  c.fill();

  // Matériaux par tronçon (bois des modules, pavés, métal des fosses).
  for (const sp of t.spans) {
    if (sp.x2 < L || sp.x1 > R) continue;
    const pr = profile(t, Math.max(sp.x1, L), Math.min(sp.x2, R));
    const s = SURF[sp.surface];
    const base = sp.surface === 'bois' ? Math.min(...pr.map((q) => q.y)) : null;
    c.beginPath();
    c.moveTo(cam.sx(pr[0]!.x), base === null ? bottom : cam.sy(base));
    for (const q of pr) c.lineTo(cam.sx(q.x), cam.sy(q.y));
    c.lineTo(cam.sx(pr[pr.length - 1]!.x), base === null ? bottom : cam.sy(base));
    c.closePath();
    if (sp.surface !== 'beton' || sp.transition) {
      c.fillStyle = sp.transition ? mix(p.ground, '#ffffff', 0.12) : mix(s.body, p.ground, 0.35);
      c.fill();
    }
    c.save();
    c.clip();
    c.strokeStyle = s.line;
    c.lineWidth = Math.max(1, ppm * 0.03);
    if (sp.surface === 'pave' || sp.surface === 'metal') {
      const step = sp.surface === 'pave' ? 0.6 : 1.2;
      for (let x = Math.ceil(sp.x1 / step) * step; x < sp.x2; x += step) {
        if (x < L || x > R) continue;
        c.beginPath();
        c.moveTo(cam.sx(x), cam.sy(groundY(t, x)));
        c.lineTo(cam.sx(x), bottom);
        c.stroke();
      }
    } else if (sp.surface === 'bois') {
      for (let k = 1; k < 6; k++) {
        c.beginPath();
        for (let i = 0; i < pr.length; i++) {
          const q = pr[i]!;
          const yy = cam.sy(q.y) + k * ppm * 0.18;
          if (i === 0) c.moveTo(cam.sx(q.x), yy);
          else c.lineTo(cam.sx(q.x), yy);
        }
        c.stroke();
      }
    } else if (sp.transition) {
      for (let k = 1; k < 5; k++) {
        c.beginPath();
        for (let i = 0; i < pr.length; i++) {
          const q = pr[i]!;
          if (i === 0) c.moveTo(cam.sx(q.x), cam.sy(q.y) + k * ppm * 0.4);
          else c.lineTo(cam.sx(q.x), cam.sy(q.y) + k * ppm * 0.4);
        }
        c.stroke();
      }
    }
    c.restore();
  }

  // Bordure de trottoir et joints du béton, pour donner de la matière au sol.
  c.strokeStyle = 'rgba(10,5,30,0.16)';
  c.lineWidth = ppm * 0.14;
  c.beginPath();
  pts.forEach((q, i) => (i === 0 ? c.moveTo(cam.sx(q.x), cam.sy(q.y) + ppm * 0.42) : c.lineTo(cam.sx(q.x), cam.sy(q.y) + ppm * 0.42)));
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.07)';
  c.lineWidth = ppm * 0.05;
  c.beginPath();
  pts.forEach((q, i) => (i === 0 ? c.moveTo(cam.sx(q.x), cam.sy(q.y) + ppm * 0.3) : c.lineTo(cam.sx(q.x), cam.sy(q.y) + ppm * 0.3)));
  c.stroke();
  c.strokeStyle = 'rgba(10,5,30,0.1)';
  c.lineWidth = Math.max(1, ppm * 0.03);
  for (let x = Math.ceil(L / 3) * 3; x < R; x += 3) {
    const y = groundY(t, x);
    c.beginPath();
    c.moveTo(cam.sx(x), cam.sy(y) + ppm * 0.49);
    c.lineTo(cam.sx(x), cam.sy(y) + ppm * 1.6);
    c.stroke();
  }

  // Liseré clair du dessus + contour.
  c.lineJoin = 'round';
  c.strokeStyle = OUTLINE;
  c.lineWidth = Math.max(2, ppm * 0.09);
  c.beginPath();
  pts.forEach((q, i) => (i === 0 ? c.moveTo(cam.sx(q.x), cam.sy(q.y)) : c.lineTo(cam.sx(q.x), cam.sy(q.y))));
  c.stroke();
  c.strokeStyle = p.groundEdge;
  c.lineWidth = Math.max(1.5, ppm * 0.045);
  c.beginPath();
  pts.forEach((q, i) => (i === 0 ? c.moveTo(cam.sx(q.x), cam.sy(q.y) + ppm * 0.03) : c.lineTo(cam.sx(q.x), cam.sy(q.y) + ppm * 0.03)));
  c.stroke();

  // Coping métallique aux lèvres des quarters.
  for (const lx of [t.lipLeft, t.lipRight]) {
    if (lx < L || lx > R) continue;
    const y = groundY(t, lx === t.lipLeft ? lx + 0.01 : lx - 0.01);
    c.fillStyle = '#dfe6f0';
    c.strokeStyle = OUTLINE;
    c.lineWidth = Math.max(1.5, ppm * 0.04);
    c.beginPath();
    c.arc(cam.sx(lx), cam.sy(y), ppm * 0.1, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

function drawRail(c: CanvasRenderingContext2D, r: Rail, t: Terrain, cam: Camera, p: Palette): void {
  const ppm = cam.ppm;
  const x1 = cam.sx(r.x1);
  const y1 = cam.sy(r.y1);
  const x2 = cam.sx(r.x2);
  const y2 = cam.sy(r.y2);
  if (r.kind === 'ledge') {
    // Banc / muret : bloc jusqu'au sol, dessus marbré à l'accent du spot.
    const gy1 = cam.sy(groundY(t, r.x1 + 0.05));
    const gy2 = cam.sy(groundY(t, r.x2 - 0.05));
    c.fillStyle = mix('#b9b3c9', p.ground, 0.3);
    c.strokeStyle = OUTLINE;
    c.lineWidth = Math.max(1.5, ppm * 0.05);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.lineTo(x2, gy2);
    c.lineTo(x1, gy1);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = p.accent;
    c.fillRect(Math.min(x1, x2), Math.min(y1, y2) - ppm * 0.02, Math.abs(x2 - x1), ppm * 0.09);
    c.fillStyle = 'rgba(0,0,0,0.15)';
    c.fillRect(Math.min(x1, x2), Math.min(y1, y2) + ppm * 0.07, Math.abs(x2 - x1), ppm * 0.05);
    return;
  }
  // Rail : tube et poteaux.
  c.strokeStyle = OUTLINE;
  c.lineWidth = Math.max(2, ppm * 0.06);
  const len = r.x2 - r.x1;
  const posts = Math.max(2, Math.round(len / 2.2) + 1);
  for (let i = 0; i < posts; i++) {
    const u = (i + 0.0) / (posts - 1);
    const wx = r.x1 + len * (0.05 + 0.9 * u);
    const wy = r.y1 + (r.y2 - r.y1) * (0.05 + 0.9 * u);
    c.beginPath();
    c.moveTo(cam.sx(wx), cam.sy(wy));
    c.lineTo(cam.sx(wx), cam.sy(groundY(t, wx)));
    c.stroke();
  }
  c.lineCap = 'round';
  c.lineWidth = Math.max(4, ppm * 0.13);
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
  c.strokeStyle = '#d7dde8';
  c.lineWidth = Math.max(2, ppm * 0.07);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.lineWidth = Math.max(1, ppm * 0.02);
  c.beginPath();
  c.moveTo(x1, y1 - ppm * 0.02);
  c.lineTo(x2, y2 - ppm * 0.02);
  c.stroke();
  c.lineCap = 'butt';
}

export function drawTag(c: CanvasRenderingContext2D, x: number, y: number, ppm: number, p: Palette, t: number): void {
  const s = ppm * 0.5;
  const glow = c.createRadialGradient(x, y, 0, x, y, s * 1.4);
  glow.addColorStop(0, hexA(p.accent, 0.55));
  glow.addColorStop(1, hexA(p.accent, 0));
  c.fillStyle = glow;
  c.fillRect(x - s * 1.5, y - s * 1.5, s * 3, s * 3);
  c.save();
  c.translate(x, y);
  c.rotate(Math.sin(t * 2) * 0.25);
  c.strokeStyle = OUTLINE;
  c.lineWidth = Math.max(1.5, ppm * 0.04);
  c.fillStyle = p.accent;
  c.beginPath();
  c.roundRect(-s * 0.28, -s * 0.45, s * 0.56, s * 0.95, s * 0.12);
  c.fill();
  c.stroke();
  c.fillStyle = '#f6ead2';
  c.fillRect(-s * 0.28, -s * 0.12, s * 0.56, s * 0.22);
  c.fillStyle = '#1d2b4f';
  c.beginPath();
  c.roundRect(-s * 0.16, -s * 0.66, s * 0.32, s * 0.22, s * 0.05);
  c.fill();
  c.stroke();
  c.restore();
  // Étincelle.
  const k = (Math.sin(t * 5) + 1) / 2;
  c.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * k})`;
  c.beginPath();
  c.arc(x + s * 0.35, y - s * 0.4, s * 0.06 * (1 + k), 0, Math.PI * 2);
  c.fill();
}

function drawProp(c: CanvasRenderingContext2D, pr: Prop, cam: Camera, p: Palette, time: number): void {
  const x = cam.sx(pr.x);
  const y = cam.sy(pr.y);
  const s = cam.ppm;
  c.strokeStyle = OUTLINE;
  c.lineWidth = Math.max(1.5, s * 0.045);
  c.lineJoin = 'round';
  switch (pr.kind) {
    case 'cone':
      c.fillStyle = '#ff7a2f';
      c.beginPath();
      c.moveTo(x - s * 0.22, y);
      c.lineTo(x, y - s * 0.7);
      c.lineTo(x + s * 0.22, y);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#fff';
      c.fillRect(x - s * 0.1, y - s * 0.42, s * 0.2, s * 0.09);
      break;
    case 'lamp': {
      c.fillStyle = '#2a2540';
      c.fillRect(x - s * 0.05, y - s * 3.4, s * 0.1, s * 3.4);
      c.strokeRect(x - s * 0.05, y - s * 3.4, s * 0.1, s * 3.4);
      c.beginPath();
      c.moveTo(x, y - s * 3.4);
      c.quadraticCurveTo(x + s * 0.5, y - s * 3.7, x + s * 0.7, y - s * 3.3);
      c.stroke();
      const lit = p.night ? 0.75 : 0.25;
      const gl = c.createRadialGradient(x + s * 0.7, y - s * 3.2, 0, x + s * 0.7, y - s * 3.2, s * 1.6);
      gl.addColorStop(0, `rgba(255,220,140,${lit})`);
      gl.addColorStop(1, 'rgba(255,220,140,0)');
      c.fillStyle = gl;
      c.fillRect(x - s, y - s * 4.8, s * 3.4, s * 3.2);
      c.fillStyle = '#ffe7a8';
      c.beginPath();
      c.arc(x + s * 0.7, y - s * 3.22, s * 0.12, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      break;
    }
    case 'palm': {
      c.strokeStyle = '#3b2a22';
      c.lineWidth = s * 0.22;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + s * 0.4, y - s * 2, x + s * 0.2, y - s * 3.8);
      c.stroke();
      c.strokeStyle = mix('#2f7a4f', p.mid, 0.25);
      c.lineWidth = s * 0.16;
      c.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.5 + Math.sin(time + i) * 0.04;
        c.beginPath();
        c.moveTo(x + s * 0.2, y - s * 3.8);
        c.quadraticCurveTo(x + s * 0.2 + Math.cos(a) * s, y - s * 3.8 + Math.sin(a) * s - s * 0.3, x + s * 0.2 + Math.cos(a) * s * 1.6, y - s * 3.8 + Math.sin(a) * s * 0.7 + s * 0.5);
        c.stroke();
      }
      c.lineCap = 'butt';
      break;
    }
    case 'crate':
      c.fillStyle = pr.v ? '#4f8fbf' : '#b77a45';
      c.fillRect(x - s * 0.45, y - s * 0.9, s * 0.9, s * 0.9);
      c.strokeRect(x - s * 0.45, y - s * 0.9, s * 0.9, s * 0.9);
      c.beginPath();
      c.moveTo(x - s * 0.45, y - s * 0.9);
      c.lineTo(x + s * 0.45, y);
      c.stroke();
      break;
    case 'sign':
      c.fillStyle = '#2a2540';
      c.fillRect(x - s * 0.04, y - s * 2, s * 0.08, s * 2);
      c.fillStyle = pr.v ? '#3fd0c9' : '#ffd23f';
      c.beginPath();
      c.roundRect(x - s * 0.5, y - s * 2.4, s * 1, s * 0.6, s * 0.08);
      c.fill();
      c.stroke();
      c.fillStyle = OUTLINE;
      c.beginPath();
      c.moveTo(x - s * 0.25, y - s * 2.1);
      c.lineTo(x + s * 0.15, y - s * 2.1);
      c.lineTo(x + s * 0.15, y - s * 2.22);
      c.lineTo(x + s * 0.32, y - s * 2.08);
      c.lineTo(x + s * 0.15, y - s * 1.94);
      c.lineTo(x + s * 0.15, y - s * 2.04);
      c.lineTo(x - s * 0.25, y - s * 2.04);
      c.fill();
      break;
    case 'bin':
      c.fillStyle = '#2f6b5a';
      c.beginPath();
      c.roundRect(x - s * 0.3, y - s * 0.95, s * 0.6, s * 0.95, s * 0.06);
      c.fill();
      c.stroke();
      c.fillStyle = '#244f43';
      c.fillRect(x - s * 0.34, y - s * 1.02, s * 0.68, s * 0.14);
      break;
    case 'neon': {
      const cols = ['#ff4fd8', '#3ff2ff', '#ffd23f'];
      const col = cols[pr.v % cols.length]!;
      const flick = 0.75 + 0.25 * Math.sin(time * 9 + pr.x);
      c.fillStyle = '#1a1438';
      c.fillRect(x - s * 0.04, y - s * 2.2, s * 0.08, s * 2.2);
      c.save();
      c.shadowColor = col;
      c.shadowBlur = s * 0.5 * flick;
      c.strokeStyle = col;
      c.globalAlpha = flick;
      c.lineWidth = s * 0.08;
      c.beginPath();
      c.roundRect(x - s * 0.7, y - s * 3.4, s * 1.4, s * 1.1, s * 0.25);
      c.stroke();
      c.beginPath();
      c.arc(x, y - s * 2.85, s * 0.28, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      break;
    }
    case 'plant':
      c.fillStyle = '#c4673e';
      c.beginPath();
      c.moveTo(x - s * 0.35, y - s * 0.6);
      c.lineTo(x + s * 0.35, y - s * 0.6);
      c.lineTo(x + s * 0.25, y);
      c.lineTo(x - s * 0.25, y);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = pr.v ? '#ff7a9a' : '#4f9a5a';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.ellipse(x + (i - 2) * s * 0.14, y - s * 0.85 - Math.abs(i - 2) * -s * 0.05, s * 0.13, s * 0.3, (i - 2) * 0.3, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      break;
  }
}

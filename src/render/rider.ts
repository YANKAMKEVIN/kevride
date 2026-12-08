import type { Board, Rider } from '../career/riders';
import type { Dir } from '../game/tricks';

/** Ce dont le rendu a besoin pour poser le rider (indépendant de la simulation). */
export interface RiderPose {
  /** Position écran des pieds et échelle (pixels par mètre). */
  x: number;
  y: number;
  ppm: number;
  /** Angle du support (radians, sens trigonométrique monde). */
  angle: number;
  /** 1 = regarde à droite. */
  facing: 1 | -1;
  yaw: number;
  crouch: number;
  mode: 'ground' | 'air' | 'grind' | 'manual' | 'bail';
  trick: { kind: 'flip' | 'grab' | 'special' | null; dir: Dir; p: number; doubled: boolean };
  balance: number;
  manualNose: boolean;
  /** 0..1 progression de la chute. */
  bail: number;
  time: number;
  speed: number;
  glow: boolean;
}

const OUT = '#1b1530';

interface V {
  x: number;
  y: number;
}

/** Genou par IK à deux segments, plié vers l'avant (+x). */
function knee(hip: V, foot: V, l1: number, l2: number, forward: number): V {
  const dx = foot.x - hip.x;
  const dy = foot.y - hip.y;
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-4);
  const a = Math.atan2(dy, dx);
  const cosK = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const k = Math.acos(Math.max(-1, Math.min(1, cosK)));
  const ang = a + k * forward;
  return { x: hip.x + Math.cos(ang) * l1, y: hip.y + Math.sin(ang) * l1 };
}

function limb(c: CanvasRenderingContext2D, pts: V[], w: number, color: string): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
  c.strokeStyle = OUT;
  c.lineWidth = w + 0.05;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

function drawBoard(c: CanvasRenderingContext2D, b: Board, roll: number, spin: number, tilt: number): void {
  // Planche vue de côté : roll = rotation autour de l'axe long (flip), spin = shove-it.
  const len = 0.82 * Math.max(0.12, Math.abs(Math.cos(spin)));
  const th = Math.cos(roll);
  c.save();
  c.rotate(tilt);
  const h = 0.05 + 0.16 * Math.abs(Math.sin(roll));
  const showGrip = th >= 0;
  c.fillStyle = showGrip ? b.grip : b.deck;
  c.strokeStyle = OUT;
  c.lineWidth = 0.035;
  c.beginPath();
  c.roundRect(-len / 2, -h / 2, len, h, Math.min(h / 2, 0.06));
  c.fill();
  c.stroke();
  if (!showGrip || Math.abs(Math.sin(roll)) > 0.4) {
    c.fillStyle = b.art;
    c.fillRect(-len * 0.2, -h * 0.25, len * 0.4, h * 0.5);
  }
  // Tranche colorée du plateau.
  c.fillStyle = b.deck;
  c.fillRect(-len / 2 + 0.03, h / 2 - 0.022, len - 0.06, 0.02);
  // Roues du côté visible.
  const wy = th >= 0 ? h / 2 + 0.035 : -h / 2 - 0.035;
  c.fillStyle = '#f2e9d8';
  for (const wx of [-len * 0.32, len * 0.32]) {
    c.beginPath();
    c.arc(wx, wy, 0.04, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  c.restore();
}

export function drawRider(c: CanvasRenderingContext2D, pose: RiderPose, rider: Rider, board: Board): void {
  const col = rider.colors;
  const s = pose.ppm;
  c.save();
  c.translate(pose.x, pose.y);
  c.scale(s, -s);
  c.rotate(pose.angle);
  if (pose.glow) {
    const g = c.createRadialGradient(0, 0.9, 0.1, 0, 0.9, 1.3);
    g.addColorStop(0, 'rgba(255,210,63,0.45)');
    g.addColorStop(1, 'rgba(255,210,63,0)');
    c.fillStyle = g;
    c.fillRect(-1.4, -0.5, 2.8, 2.8);
  }
  const cy = Math.cos((pose.yaw * Math.PI) / 180);
  const sx = pose.facing * Math.sign(cy || 1) * Math.max(0.22, Math.abs(cy));
  c.scale(sx, 1);

  const tr = pose.trick;
  const t = pose.time;
  let crouch = pose.crouch;
  let boardLift = 0;
  let roll = 0;
  let spin = 0;
  let tilt = 0;
  let bodyArch = 0;
  if (pose.mode === 'air') crouch = Math.max(crouch, 0.35);
  if (tr.kind === 'flip') {
    const turns = tr.doubled ? 2 : 1;
    const sh = tr.dir === 'haut' ? 1 : tr.dir === 'avant' ? 1 : 0;
    const fl = tr.dir === 'haut' ? 0 : 1;
    roll = fl * tr.p * Math.PI * 2 * turns * (tr.dir === 'bas' || tr.dir === 'arriere' ? -1 : 1);
    spin = sh * tr.p * Math.PI * (tr.dir === 'haut' && tr.doubled ? 2 : 1);
    boardLift = Math.sin(tr.p * Math.PI) * 0.32;
    crouch = Math.max(crouch, 0.55 + 0.35 * Math.sin(tr.p * Math.PI));
  } else if (tr.kind === 'grab') {
    crouch = Math.max(crouch, 0.5 + 0.45 * tr.p);
    bodyArch = tr.dir === 'avant' ? tr.p * 0.6 : 0;
    tilt = (tr.dir === 'haut' ? -0.25 : tr.dir === 'arriere' ? 0.3 : 0) * tr.p;
    boardLift = 0.18 * tr.p;
  } else if (tr.kind === 'special') {
    roll = tr.p * Math.PI * 4;
    spin = tr.p * Math.PI * 2;
    boardLift = Math.sin(tr.p * Math.PI) * 0.45;
    crouch = 0.7;
    bodyArch = Math.sin(tr.p * Math.PI) * 0.8;
  }
  if (pose.mode === 'manual') tilt = pose.manualNose ? -0.28 : 0.28;
  if (pose.mode === 'grind') crouch = Math.max(crouch, 0.3);
  if (pose.mode === 'ground' && pose.speed > 0.5) crouch = Math.max(crouch, 0.12 + Math.sin(t * 9) * 0.03);

  // Chute : le corps bascule et la planche file.
  if (pose.mode === 'bail') {
    const k = Math.min(1, pose.bail * 2.5);
    c.save();
    c.translate(0.9 * pose.bail, 0.05);
    drawBoard(c, board, 0, 0, pose.bail * 6);
    c.restore();
    c.translate(0, 0.25 * (1 - k));
    c.rotate(-k * 1.45);
    crouch = 0.4;
  }

  const boardY = 0.1 + boardLift;
  const footLift = pose.mode === 'air' ? boardLift * 0.6 : 0;
  const hip: V = { x: -0.04 + (pose.mode === 'manual' ? (pose.manualNose ? 0.12 : -0.12) : 0), y: 0.98 - 0.42 * crouch + footLift * 0.3 };
  const lean = 0.12 + 0.35 * crouch + bodyArch * 0.3 + (pose.mode === 'grind' || pose.mode === 'manual' ? pose.balance * 0.35 : 0);
  const shoulder: V = { x: hip.x + Math.sin(lean) * 0.56, y: hip.y + Math.cos(lean) * 0.56 };
  const head: V = { x: shoulder.x + Math.sin(lean) * 0.22, y: shoulder.y + Math.cos(lean) * 0.2 };
  const footY = (pose.mode === 'bail' ? 0.1 : boardY + 0.045) + footLift;
  const ffoot: V = { x: 0.22, y: footY + (tilt !== 0 ? Math.sin(tilt) * 0.2 : 0) };
  const bfoot: V = { x: -0.24, y: footY - (tilt !== 0 ? Math.sin(tilt) * 0.22 : 0) };
  const fknee = knee(hip, ffoot, 0.47, 0.47, -1);
  const bknee = knee({ x: hip.x - 0.04, y: hip.y }, bfoot, 0.47, 0.47, -1);

  // Bras : équilibre, ou main qui attrape la planche.
  const wave = pose.mode === 'grind' || pose.mode === 'manual' ? pose.balance : Math.sin(t * 3) * 0.05;
  let fHand: V = { x: shoulder.x + 0.42, y: shoulder.y - 0.18 + wave * 0.35 };
  let bHand: V = { x: shoulder.x - 0.38, y: shoulder.y - 0.12 - wave * 0.35 };
  if (pose.mode === 'air' && tr.kind !== 'grab') {
    fHand = { x: shoulder.x + 0.4, y: shoulder.y + 0.05 };
    bHand = { x: shoulder.x - 0.42, y: shoulder.y + 0.12 };
  }
  if (tr.kind === 'grab' && tr.p > 0) {
    const target: Record<Dir, V> = {
      neutre: { x: 0.02, y: boardY },
      bas: { x: -0.05, y: boardY },
      haut: { x: 0.38, y: boardY },
      arriere: { x: -0.38, y: boardY },
      avant: { x: -0.1, y: boardY },
    };
    const g = target[tr.dir];
    const hand = tr.dir === 'arriere' || tr.dir === 'avant' ? 'b' : 'f';
    const from = hand === 'f' ? fHand : bHand;
    const p = tr.p;
    const to = { x: from.x + (g.x - from.x) * p, y: from.y + (g.y - from.y) * p };
    if (hand === 'f') fHand = to;
    else bHand = to;
  }
  const elbow = (sh: V, h: V, out: number): V => ({ x: (sh.x + h.x) / 2 + out * 0.06, y: (sh.y + h.y) / 2 - 0.08 });

  // Planche (derrière les pieds).
  if (pose.mode !== 'bail') {
    c.save();
    c.translate(0, boardY);
    drawBoard(c, board, roll, spin, tilt);
    c.restore();
  }

  // Jambe et bras arrière.
  leg(c, { x: hip.x - 0.04, y: hip.y }, bknee, bfoot, col, true);
  limb(c, [shoulder, elbow(shoulder, bHand, -1), bHand], 0.12, shade(col.hoodie));
  hand(c, bHand, col.skin);
  // Capuche rabattue dans le dos.
  c.save();
  c.translate(hip.x, hip.y);
  c.rotate(-lean);
  c.fillStyle = shade(col.hoodie);
  c.strokeStyle = OUT;
  c.lineWidth = 0.035;
  c.beginPath();
  c.ellipse(-0.14, 0.54, 0.12, 0.09, -0.5, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.restore();
  // Torse (sweat à capuche).
  c.save();
  c.translate(hip.x, hip.y);
  c.rotate(-lean);
  c.fillStyle = col.hoodie;
  c.strokeStyle = OUT;
  c.lineWidth = 0.035;
  // Sweat ample : plus large en bas, poche kangourou, cordons.
  c.beginPath();
  c.moveTo(-0.21, -0.06);
  c.lineTo(0.22, -0.06);
  c.quadraticCurveTo(0.25, 0.3, 0.17, 0.6);
  c.lineTo(-0.16, 0.62);
  c.quadraticCurveTo(-0.25, 0.3, -0.21, -0.06);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.14)';
  c.fillRect(-0.2, -0.05, 0.41, 0.08);
  c.beginPath();
  c.roundRect(-0.02, 0.06, 0.21, 0.17, 0.05);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 0.02;
  c.beginPath();
  c.moveTo(0.1, 0.58);
  c.lineTo(0.12, 0.4);
  c.moveTo(0.15, 0.57);
  c.lineTo(0.17, 0.42);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.fillRect(0.06, 0.3, 0.1, 0.06);
  c.restore();
  // Jambe avant.
  leg(c, hip, fknee, ffoot, col, false);
  // Tête et casquette.
  c.fillStyle = col.skin;
  c.strokeStyle = OUT;
  c.lineWidth = 0.035;
  // Boucles qui dépassent de la casquette, derrière la tête.
  c.fillStyle = col.hair;
  for (const [dx, dy] of [[-0.15, 0.0], [-0.13, -0.08], [-0.07, -0.12], [-0.17, 0.07]] as const) {
    c.beginPath();
    c.arc(head.x + dx, head.y + dy, 0.055, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  c.fillStyle = col.skin;
  c.beginPath();
  c.arc(head.x, head.y, 0.145, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = col.hair;
  c.beginPath();
  c.arc(head.x - 0.02, head.y + 0.01, 0.145, Math.PI * 0.55, Math.PI * 1.15);
  c.fill();
  c.fillStyle = col.skin;
  c.beginPath();
  c.arc(head.x - 0.075, head.y - 0.035, 0.035, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = col.cap;
  c.beginPath();
  c.arc(head.x, head.y + 0.02, 0.15, -0.15, Math.PI + 0.15);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(head.x + 0.1, head.y + 0.05);
  c.lineTo(head.x + 0.3, head.y + 0.03);
  c.lineTo(head.x + 0.28, head.y + 0.0);
  c.lineTo(head.x + 0.08, head.y + 0.01);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = OUT;
  c.beginPath();
  c.arc(head.x + 0.08, head.y - 0.03, 0.022, 0, Math.PI * 2);
  c.fill();
  // Bras avant.
  const fElbow = elbow(shoulder, fHand, 1);
  limb(c, [shoulder, fElbow, fHand], 0.13, col.hoodie);
  // Bracelet au poignet.
  const wr = { x: fHand.x + (fElbow.x - fHand.x) * 0.28, y: fHand.y + (fElbow.y - fHand.y) * 0.28 };
  limb(c, [wr, { x: wr.x + (fHand.x - fElbow.x) * 0.06, y: wr.y + (fHand.y - fElbow.y) * 0.06 }], 0.075, col.accent);
  hand(c, fHand, col.skin);
  c.restore();
}

/** Jambe : pantalon large jusqu'à la cheville, chaussette rayée, basket épaisse. */
function leg(c: CanvasRenderingContext2D, hip: V, k: V, foot: V, col: Rider['colors'], back: boolean): void {
  const top = { x: foot.x - 0.01, y: foot.y + 0.05 };
  // Cheville : au-dessus de la basket, légèrement tirée vers le genou.
  const kd = Math.hypot(k.x - top.x, k.y - top.y) || 1;
  const ankle = { x: top.x + ((k.x - top.x) / kd) * 0.05, y: top.y + 0.15 };
  const pants = back ? shade(col.pants) : col.pants;
  limb(c, [hip, k, { x: ankle.x, y: ankle.y + 0.03 }], back ? 0.19 : 0.2, pants);
  limb(c, [ankle, top], 0.095, back ? shade(col.socks) : col.socks);
  // Rayure de la chaussette.
  c.strokeStyle = col.cap;
  c.lineWidth = 0.022;
  c.beginPath();
  c.moveTo(ankle.x - 0.04, ankle.y - 0.06);
  c.lineTo(ankle.x + 0.04, ankle.y - 0.06);
  c.stroke();
  // Ourlet large qui retombe sur la chaussette.
  limb(c, [{ x: ankle.x - 0.07, y: ankle.y + 0.02 }, { x: ankle.x + 0.07, y: ankle.y + 0.02 }], 0.045, pants);
  shoe(c, foot, back ? shade(col.shoes) : col.shoes, col.sole);
}

function shoe(c: CanvasRenderingContext2D, f: V, color: string, sole: string): void {
  c.strokeStyle = OUT;
  c.lineWidth = 0.03;
  c.fillStyle = sole;
  c.beginPath();
  c.roundRect(f.x - 0.11, f.y - 0.045, 0.24, 0.04, 0.02);
  c.fill();
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(f.x - 0.1, f.y - 0.01, 0.22, 0.085, [0.03, 0.06, 0.02, 0.02]);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(27,21,48,0.45)';
  c.lineWidth = 0.015;
  c.beginPath();
  c.moveTo(f.x + 0.0, f.y + 0.06);
  c.lineTo(f.x + 0.06, f.y + 0.03);
  c.stroke();
}

function hand(c: CanvasRenderingContext2D, h: V, skin: string): void {
  c.fillStyle = skin;
  c.strokeStyle = OUT;
  c.lineWidth = 0.025;
  c.beginPath();
  c.arc(h.x, h.y, 0.055, 0, Math.PI * 2);
  c.fill();
  c.stroke();
}

function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = 0.72;
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

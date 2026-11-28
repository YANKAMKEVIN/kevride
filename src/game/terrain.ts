import type { GapZone, LaunchPoint, Prop, PropKind, Pt, Rail, RailKind, Span, Surface, Tag, Terrain } from './types';

/** Description d'un spot sous forme de morceaux enchaînés de gauche à droite. */
export type Piece =
  | { k: 'flat'; len: number; surface?: Surface; rail?: RailSpec; ledge?: RailSpec }
  | { k: 'slope'; len: number; dy: number; surface?: Surface; rail?: RailSpec }
  | { k: 'kicker'; len: number; h: number; dir?: 1 | -1 }
  | { k: 'box'; len: number; h: number; ramp: number; rail?: boolean; ledge?: boolean }
  | { k: 'stairs'; n: number; run: number; rise: number; dir: 1 | -1; rail?: boolean; gap?: GapSpec }
  | { k: 'canyon'; len: number; depth: number; h: number; ramp: number; gap?: GapSpec };

export interface RailSpec {
  at: number;
  len: number;
  h: number;
}

export interface GapSpec {
  name: string;
  points: number;
}

export interface Decor {
  tags: { x: number; h: number }[];
  props: { kind: PropKind; x: number; v?: number }[];
}

export const QP_RADIUS = 3.4;
export const QP_MAX_DEG = 82;
/** Plateformes au-delà des quarters (décor uniquement, jamais atteintes). */
const QP_DECK = 30;

/** Construit le profil complet : quarter gauche, morceaux, quarter droite. */
export function buildTerrain(pieces: Piece[], decor: Decor, baseSurface: Surface = 'beton'): Terrain {
  const pts: Pt[] = [];
  const rails: Rail[] = [];
  const gaps: GapZone[] = [];
  const spans: Span[] = [];
  const launches: LaunchPoint[] = [];
  const push = (x: number, y: number): void => {
    const last = pts[pts.length - 1];
    if (last && Math.abs(last.x - x) < 1e-9 && Math.abs(last.y - y) < 1e-9) return;
    pts.push({ x, y });
  };
  const addRail = (kind: RailKind, x1: number, y1: number, x2: number, y2: number): void => {
    rails.push({ id: rails.length, kind, x1, y1, x2, y2 });
  };

  // Quarter gauche : pont, puis arc qui descend jusqu'au sol (y = 0).
  const R = QP_RADIUS;
  const maxA = (QP_MAX_DEG * Math.PI) / 180;
  const qpW = R * Math.sin(maxA);
  const qpH = R * (1 - Math.cos(maxA));
  push(-QP_DECK, qpH + 0.4);
  push(0, qpH + 0.4);
  push(0, qpH);
  const steps = 22;
  for (let i = steps; i >= 0; i--) {
    const a = (maxA * i) / steps;
    push(qpW - R * Math.sin(a), R * (1 - Math.cos(a)));
  }
  const lipLeft = 0;
  spans.push({ x1: 0, x2: qpW, surface: 'beton', transition: true });

  let x = qpW;
  let y = 0;
  const startX = x;
  for (const p of pieces) {
    const x0 = x;
    switch (p.k) {
      case 'flat': {
        x += p.len;
        push(x, y);
        spans.push({ x1: x0, x2: x, surface: p.surface ?? baseSurface });
        if (p.rail) addRail('rail', x0 + p.rail.at, y + p.rail.h, x0 + p.rail.at + p.rail.len, y + p.rail.h);
        if (p.ledge) addRail('ledge', x0 + p.ledge.at, y + p.ledge.h, x0 + p.ledge.at + p.ledge.len, y + p.ledge.h);
        break;
      }
      case 'slope': {
        const y0 = y;
        x += p.len;
        y += p.dy;
        push(x, y);
        spans.push({ x1: x0, x2: x, surface: p.surface ?? baseSurface });
        if (p.rail) {
          const k = p.dy / p.len;
          const a = x0 + p.rail.at;
          const b = a + p.rail.len;
          addRail('rail', a, y0 + k * p.rail.at + p.rail.h, b, y0 + k * (p.rail.at + p.rail.len) + p.rail.h);
        }
        break;
      }
      case 'kicker': {
        // Rampe courbe montante puis dos incliné (dir 1 : décolle vers la droite).
        const dir = p.dir ?? 1;
        const n = 8;
        const back = p.h * 0.9;
        if (dir === 1) {
          for (let i = 1; i <= n; i++) {
            const t = i / n;
            push(x0 + p.len * t, y + p.h * t * t);
          }
          push(x0 + p.len + back, y);
          launches.push({ x: x0 + p.len, kind: 'kicker', dir });
        } else {
          push(x0 + back, y + p.h);
          for (let i = 1; i <= n; i++) {
            const t = 1 - i / n;
            push(x0 + back + p.len * (i / n), y + p.h * t * t);
          }
          launches.push({ x: x0 + back, kind: 'kicker', dir });
        }
        x = x0 + p.len + back;
        spans.push({ x1: x0, x2: x, surface: 'bois' });
        break;
      }
      case 'box': {
        const top = y + p.h;
        push(x0 + p.ramp, top);
        push(x0 + p.len - p.ramp, top);
        push(x0 + p.len, y);
        x = x0 + p.len;
        spans.push({ x1: x0, x2: x, surface: 'bois' });
        if (p.rail) addRail('rail', x0 + p.ramp + 0.3, top + 0.55, x - p.ramp - 0.3, top + 0.55);
        if (p.ledge) addRail('ledge', x0 + p.ramp + 0.2, top + 0.45, x - p.ramp - 0.2, top + 0.45);
        launches.push({ x: x0 + p.ramp, kind: 'box', dir: 1 });
        launches.push({ x: x - p.ramp, kind: 'box', dir: -1 });
        break;
      }
      case 'stairs': {
        // dir 1 : on descend vers la droite ; dir -1 : on monte vers la droite (donc descente vers la gauche).
        const yTop = p.dir === 1 ? y : y + p.n * p.rise;
        if (p.dir === -1) {
          // Les marches montantes se prennent par une rampe douce cachée sous les marches.
          for (let i = 1; i <= p.n; i++) {
            push(x0 + (i - 1) * p.run, y + i * p.rise);
            push(x0 + i * p.run, y + i * p.rise);
          }
          y += p.n * p.rise;
        } else {
          for (let i = 1; i <= p.n; i++) {
            push(x0 + i * p.run, y - (i - 1) * p.rise);
            push(x0 + i * p.run, y - i * p.rise);
          }
          y -= p.n * p.rise;
        }
        x = x0 + p.n * p.run;
        push(x, y);
        spans.push({ x1: x0, x2: x, surface: 'pave' });
        if (p.rail) {
          const yBot = yTop - p.n * p.rise;
          if (p.dir === 1) addRail('rail', x0 + 0.2, yTop + 0.9, x - 0.2, yBot + 0.9 + p.rise);
          else addRail('rail', x0 + 0.2, yBot + 0.9 + p.rise, x - 0.2, yTop + 0.9);
        }
        if (p.gap) gaps.push({ name: p.gap.name, x1: x0 + 0.3, x2: x - 0.3, points: p.gap.points });
        launches.push({ x: p.dir === 1 ? x0 : x, kind: 'stairs', dir: p.dir });
        break;
      }
      case 'canyon': {
        // Tremplin courbe, fosse en V à fond plat, tremplin miroir : on saute de lèvre à lèvre.
        const n = 8;
        for (let i = 1; i <= n; i++) {
          const u = i / n;
          push(x0 + p.ramp * u, y + p.h * u * u);
        }
        const lipA = x0 + p.ramp;
        const side = (p.depth + p.h) * 0.9;
        const bottom = Math.max(0.4, p.len - 2 * side);
        const lipB = lipA + 2 * side + bottom;
        push(lipA + side, y - p.depth);
        push(lipA + side + bottom, y - p.depth);
        push(lipB, y + p.h);
        for (let i = 1; i <= n; i++) {
          const u = 1 - i / n;
          push(lipB + p.ramp * (i / n), y + p.h * u * u);
        }
        x = lipB + p.ramp;
        spans.push({ x1: x0, x2: lipA, surface: 'bois' }, { x1: lipA, x2: lipB, surface: 'metal' }, { x1: lipB, x2: x, surface: 'bois' });
        if (p.gap) gaps.push({ name: p.gap.name, x1: lipA, x2: lipB, points: p.gap.points });
        launches.push({ x: lipA, kind: 'pit', dir: 1 });
        launches.push({ x: lipB, kind: 'pit', dir: -1 });
        break;
      }
    }
  }
  // Retour au niveau 0 si besoin avant le quarter droit.
  if (Math.abs(y) > 1e-6) {
    const x0 = x;
    x += Math.max(4, Math.abs(y) * 3);
    push(x, 0);
    spans.push({ x1: x0, x2: x, surface: baseSurface });
    y = 0;
  }
  const qpStart = x;
  for (let i = 1; i <= steps; i++) {
    const a = (maxA * i) / steps;
    push(qpStart + R * Math.sin(a), R * (1 - Math.cos(a)));
  }
  const lipRight = qpStart + qpW;
  push(lipRight, qpH + 0.4);
  push(lipRight + QP_DECK, qpH + 0.4);
  spans.push({ x1: qpStart, x2: lipRight, surface: 'beton', transition: true });

  const t: Terrain = {
    pts,
    minX: -QP_DECK,
    maxX: lipRight + QP_DECK,
    lipLeft,
    lipRight,
    rails,
    gaps,
    tags: [],
    props: [],
    spans,
    launches,
    spawnX: startX + 3,
  };
  t.tags = decor.tags.map((d, i): Tag => ({ id: i, x: startX + d.x, y: groundY(t, startX + d.x) + d.h }));
  t.props = decor.props.map((d): Prop => ({ kind: d.kind, x: startX + d.x, y: groundY(t, startX + d.x), v: d.v ?? 0 }));
  for (const r of rails) launches.push({ x: r.x1, kind: 'rail', dir: 1 }, { x: r.x2, kind: 'rail', dir: -1 });
  launches.sort((a, b) => a.x - b.x);
  return t;
}

/** Indice du segment [i, i+1] contenant x (segments de largeur nulle ignorés). */
export function segmentIndex(t: Terrain, x: number): number {
  const p = t.pts;
  let lo = 0;
  let hi = p.length - 1;
  if (x <= p[0]!.x) return 0;
  if (x >= p[hi]!.x) return hi - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (p[mid]!.x <= x) lo = mid;
    else hi = mid;
  }
  // Après une marche verticale, plusieurs points partagent le même x : on prend le dernier.
  while (lo + 1 < p.length - 1 && p[lo + 1]!.x <= x) lo++;
  return lo;
}

export function groundY(t: Terrain, x: number): number {
  const i = segmentIndex(t, x);
  const a = t.pts[i]!;
  const b = t.pts[i + 1]!;
  const w = b.x - a.x;
  if (w <= 1e-9) return b.y;
  const u = (x - a.x) / w;
  return a.y + (b.y - a.y) * Math.min(1, Math.max(0, u));
}

/** Angle de la pente (radians, positif quand ça monte vers la droite). */
export function slopeAngle(t: Terrain, x: number): number {
  const i = segmentIndex(t, x);
  const a = t.pts[i]!;
  const b = t.pts[i + 1]!;
  const w = b.x - a.x;
  if (w <= 1e-9) return 0;
  return Math.atan2(b.y - a.y, w);
}

/** Vrai si x est sur l'arc d'un quarter (transition). */
export function onTransition(t: Terrain, x: number): 0 | 1 | -1 {
  const w = QP_RADIUS * Math.sin((QP_MAX_DEG * Math.PI) / 180);
  if (x < t.lipLeft + w) return -1;
  if (x > t.lipRight - w) return 1;
  return 0;
}

/** Position et hauteur d'un point sur un rail, paramètre u ∈ [0,1]. */
export function railPoint(r: Rail, u: number): { x: number; y: number } {
  return { x: r.x1 + (r.x2 - r.x1) * u, y: r.y1 + (r.y2 - r.y1) * u };
}

export function railLength(r: Rail): number {
  return Math.hypot(r.x2 - r.x1, r.y2 - r.y1);
}

export function railYAt(r: Rail, x: number): number | null {
  if (x < r.x1 || x > r.x2) return null;
  const u = (x - r.x1) / (r.x2 - r.x1 || 1);
  return r.y1 + (r.y2 - r.y1) * u;
}

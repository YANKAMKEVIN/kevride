import { clamp } from '../core/math';
import type { Session } from './session';
import { DT, G } from './skater';
import { groundY, railYAt } from './terrain';
import type { Input, LaunchPoint, Terrain } from './types';

interface Forecast {
  /** Temps avant de toucher le sol ou un rail. */
  t: number;
  rail: boolean;
}

/** Prévoit la trajectoire balistique jusqu'au contact. */
export function forecast(t: Terrain, x: number, y: number, vx: number, vy: number): Forecast {
  const h = 1 / 60;
  let px = x;
  let py = y;
  for (let i = 1; i < 300; i++) {
    const nx = px + vx * h;
    vy -= G * h;
    const ny = py + vy * h;
    if (vy < 1) {
      for (const r of t.rails) {
        const ry = railYAt(r, nx);
        if (ry !== null && py >= ry - 0.05 && ny <= ry + 0.06) return { t: i * h, rail: true };
      }
    }
    if (ny <= groundY(t, nx)) return { t: i * h, rail: false };
    px = Math.min(t.lipRight - 0.05, Math.max(t.lipLeft + 0.05, nx));
    py = ny;
  }
  return { t: 5, rail: false };
}

const FLIP_ORDER: { x: number; y: number }[] = [
  { x: 0, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];
const GRAB_ORDER: { x: number; y: number }[] = [
  { x: 0, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];

/**
 * Pilote automatique : sert au parcours complet automatisé (tests et navigateur)
 * et prouve que chaque spot est faisable. Il enchaîne ollies, figures, grinds et manuals.
 */
export class Bot {
  private jumpHold = 0;
  private flipStep = 0;
  private grabStep = 0;
  private pressFrames = 0;
  private pressKey: 'flip' | 'grab' | 'both' | null = null;
  private doubleAt = -1;
  private spinTarget = 0;
  private holdingGrab = false;
  private lastAirId = -1;
  private airCount = 0;
  private skill: number;
  /** Longueur de combo au-delà de laquelle le bot encaisse au lieu d'enchaîner. */
  private chain: number;

  constructor(opts: { skill?: number; chain?: number } = {}) {
    this.skill = opts.skill ?? 1;
    this.chain = opts.chain ?? 9;
  }

  decide(s: Session): Input {
    const sk = s.skater;
    const t = s.terrain;
    const inp: Input = { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false };
    const dir = sk.travel;

    if (this.pressFrames > 0) {
      this.pressFrames--;
      if (this.pressKey === 'flip' || this.pressKey === 'both') inp.flip = true;
      if (this.pressKey === 'grab' || this.pressKey === 'both') inp.grab = true;
    }

    switch (sk.mode) {
      case 'ground':
      case 'manual': {
        this.airCount = 0;
        this.holdingGrab = false;
        if (sk.mode === 'manual') inp.y = this.balance(sk.bal.b, sk.bal.bv);
        if (sk.speed < 9.5) inp.x = dir;
        const lp = this.nextLaunch(t, sk.x, dir);
        const dist = lp ? Math.abs(lp.x - sk.x) : 99;
        const lead = lp?.kind === 'rail' ? sk.speed * 0.32 : sk.speed * 0.03 + 0.15;
        if (lp && dist < lead + 0.25 * sk.speed && dist > 0.05) {
          this.jumpHold++;
          inp.jump = dist > lead;
          if (!inp.jump) this.jumpHold = 0;
        } else if (this.jumpHold > 0) {
          this.jumpHold = 0;
        }
        // Lèvre de quarter : on garde le saut appuyé pour le boost.
        if ((dir === 1 && t.lipRight - sk.x < 1.2) || (dir === -1 && sk.x - t.lipLeft < 1.2)) inp.jump = true;
        break;
      }
      case 'air': {
        const id = Math.round(sk.takeoffX * 10) + Math.round(sk.time);
        if (sk.airTime < DT * 1.5 && id !== this.lastAirId) {
          this.lastAirId = id;
          this.spinTarget = 0;
          this.doubleAt = -1;
          this.airCount++;
        }
        const f = forecast(t, sk.x, sk.y, sk.vx, sk.vy);
        inp.grind = this.railNear(t, sk.x, dir);
        const ph = sk.trickPhase();
        if (!ph.kind && this.pressFrames === 0) {
          if (sk.specialReady && f.t > 0.98) this.press('both', inp);
          else if (f.t > 0.95 && this.skill > 0.5 && this.airCount % 2 === 0) {
            const g = GRAB_ORDER[this.grabStep++ % GRAB_ORDER.length]!;
            inp.x = g.x * dir;
            inp.y = g.y;
            this.press('grab', inp);
            this.holdingGrab = true;
          } else if (f.t > 0.52) {
            const fl = FLIP_ORDER[this.flipStep++ % FLIP_ORDER.length]!;
            inp.x = fl.x * dir;
            inp.y = fl.y;
            this.press('flip', inp);
            if (f.t > 0.9) this.doubleAt = sk.time + 0.08;
          }
          if (f.t > 0.8 && this.spinTarget === 0 && !f.rail && this.pressKey !== 'both') {
            const rate = 560;
            this.spinTarget = clamp(Math.floor(((f.t - 0.45) * rate) / 180) * 180, 0, 540);
          }
        }
        if (this.doubleAt > 0 && sk.time >= this.doubleAt && ph.kind === 'flip') {
          this.press('flip', inp);
          this.doubleAt = -1;
        }
        if (ph.kind === 'grab' && this.holdingGrab) {
          inp.grab = f.t > 0.32;
          if (!inp.grab) this.holdingGrab = false;
        }
        if (this.spinTarget > 0 && Math.abs(sk.yaw) < this.spinTarget - 60 && this.pressFrames === 0 && f.t > 0.3 && ph.kind !== 'special') inp.x = dir;
        // Manual à l'atterrissage si une figure arrive vite derrière.
        if (f.t < 0.15 && !f.rail && sk.combo.active) {
          const lp = this.nextLaunch(t, sk.x, dir);
          if (lp && Math.abs(lp.x - sk.x) < 14 && this.skill > 0.5 && sk.combo.entries.length < this.chain) inp.y = -1;
        }
        break;
      }
      case 'grind': {
        inp.y = this.balance(sk.bal.b, sk.bal.bv);
        inp.grind = false;
        const r = sk.rail!;
        const left = sk.v > 0 ? (1 - sk.railU) * Math.abs(r.x2 - r.x1) : sk.railU * Math.abs(r.x2 - r.x1);
        inp.jump = left > 0.7;
        break;
      }
      case 'bail':
        break;
    }
    return inp;
  }

  /** Appuie sur une touche dès ce pas (la direction du stick est lue au premier pas). */
  private press(k: 'flip' | 'grab' | 'both', inp?: Input): void {
    this.pressKey = k;
    this.pressFrames = 2;
    if (inp) {
      if (k !== 'grab') inp.flip = true;
      if (k !== 'flip') inp.grab = true;
    }
  }

  private balance(b: number, bv: number): number {
    return clamp(-(b * 3.2 + bv * 1.3) * 1.6, -1, 1);
  }

  private nextLaunch(t: Terrain, x: number, dir: 1 | -1): LaunchPoint | null {
    let best: LaunchPoint | null = null;
    for (const lp of t.launches) {
      if (lp.dir !== 0 && lp.dir !== dir) continue;
      const d = (lp.x - x) * dir;
      if (d <= 0.05) continue;
      if (!best || d < (best.x - x) * dir) best = lp;
    }
    return best;
  }

  private railNear(t: Terrain, x: number, dir: 1 | -1): boolean {
    for (const r of t.rails) {
      const a = (r.x1 - x) * dir;
      const b = (r.x2 - x) * dir;
      if (Math.max(a, b) > -0.2 && Math.min(a, b) < 6) return true;
    }
    return false;
  }
}

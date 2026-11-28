import { approach, clamp, nearestHalfTurn, sign } from '../core/math';
import { makeRng, type Rng } from '../core/rng';
import { Combo, type ComboEntry } from './combo';
import { groundY, onTransition, railLength, railYAt, slopeAngle } from './terrain';
import {
  DOUBLE_EXTRA,
  DOUBLE_FACTOR,
  FLIPS,
  GRAB_HOLD_PPS,
  GRAB_IN,
  GRAB_OUT,
  GRABS,
  GRIND_PPS,
  MANUAL_PPS,
  OLLIE_POINTS,
  SPIN_POINTS_PER_HALF,
  TRANSITION_AIR_POINTS,
  grindFor,
  readDir,
  spinName,
  type Dir,
} from './tricks';
import type { Input, Rail, Terrain } from './types';

export const G = 18;
export const DT = 1 / 120;
const MAX_SPEED = 16;
const WALL_STEP = 0.45;
const SPIN_TOLERANCE = 42;
const SPECIAL_WINDOW = 0.13;
const GRIND_BUFFER = 0.3;

export interface SkaterStats {
  /** Multiplicateurs ~1 : hauteur d'ollie, vitesse, vitesse de rotation, équilibre. */
  pop: number;
  speed: number;
  spin: number;
  balance: number;
}

export interface SkaterConfig {
  stats: SkaterStats;
  airSpecial: string;
  grindSpecial: string;
  /** Aide : tolérance d'atterrissage élargie et grind automatique. */
  assist: boolean;
  seed?: number;
}

export type Mode = 'ground' | 'air' | 'grind' | 'manual' | 'bail';
export type BailReason = 'rotation' | 'flip' | 'grab' | 'equilibre' | 'mur';

export type SkaterEvent =
  | { t: 'ollie'; x: number; y: number; power: number }
  | { t: 'takeoff'; vert: boolean }
  | { t: 'land'; x: number; y: number; impact: number }
  | { t: 'bank'; points: number; label: string; tricks: number; names: string[]; kinds: string[] }
  | { t: 'bail'; reason: BailReason; lost: number }
  | { t: 'trick'; name: string }
  | { t: 'grindStart'; rail: Rail; name: string }
  | { t: 'grindEnd'; distance: number }
  | { t: 'manualStart'; name: string }
  | { t: 'manualEnd'; duration: number }
  | { t: 'spin'; deg: number }
  | { t: 'special'; name: string }
  | { t: 'respawn' };

interface AirTrick {
  kind: 'flip' | 'grab' | 'special';
  dir: Dir;
  t: number;
  duration: number;
  entry: ComboEntry;
  doubled: boolean;
  /** Grab : relâché à cet instant (sinon tenu). */
  releasedAt: number | null;
}

interface Balance {
  b: number;
  bv: number;
  noise: number;
  time: number;
}

export class Skater {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  /** Vitesse le long de la surface (au sol, en manual, en grind). */
  v = 0;
  mode: Mode = 'ground';
  /** Sens de roulage visuel quand la vitesse est nulle. */
  facing: 1 | -1 = 1;
  /** 1 normal, -1 switch (après un demi-tour impair). */
  stance: 1 | -1 = 1;
  crouch = 0;
  yaw = 0;
  airTime = 0;
  takeoffX = 0;
  takeoffY = 0;
  vertAir = false;
  trick: AirTrick | null = null;
  lastTrickName = '';
  rail: Rail | null = null;
  railU = 0;
  grindEntry: ComboEntry | null = null;
  grindDist = 0;
  manualEntry: ComboEntry | null = null;
  manualNose = false;
  bal: Balance = { b: 0, bv: 0, noise: 0, time: 0 };
  bailTimer = 0;
  bailReason: BailReason | null = null;
  special = 0;
  combo = new Combo();
  time = 0;
  /** Animation de flip/grab (0..1) lisible par le rendu. */
  readonly events: SkaterEvent[] = [];

  private prev: Input = { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false };
  private jumpReleasedAt = -9;
  private flipPressedAt = -9;
  private grabPressedAt = -9;
  private grindPressedAt = -9;
  private rng: Rng;

  constructor(
    private readonly terrain: Terrain,
    private readonly cfg: SkaterConfig,
  ) {
    this.x = terrain.spawnX;
    this.y = groundY(terrain, this.x);
    this.rng = makeRng(cfg.seed ?? 7);
  }

  get travel(): 1 | -1 {
    if (this.mode === 'air') return Math.abs(this.vx) > 0.3 ? sign(this.vx) : this.facing;
    return Math.abs(this.v) > 0.3 ? sign(this.v) : this.facing;
  }

  get speed(): number {
    return this.mode === 'air' ? Math.hypot(this.vx, this.vy) : Math.abs(this.v);
  }

  get specialReady(): boolean {
    return this.special >= 1;
  }

  /** Avance la simulation d'un pas fixe DT. */
  step(input: Input): void {
    const dt = DT;
    this.time += dt;
    const pressed = (k: 'jump' | 'flip' | 'grab' | 'grind'): boolean => input[k] && !this.prev[k];
    if (!input.jump && this.prev.jump) this.jumpReleasedAt = this.time;
    if (pressed('flip')) this.flipPressedAt = this.time;
    if (pressed('grab')) this.grabPressedAt = this.time;
    if (pressed('grind')) this.grindPressedAt = this.time;

    switch (this.mode) {
      case 'ground':
      case 'manual':
        this.stepGround(input, pressed);
        break;
      case 'air':
        this.stepAir(input, pressed);
        break;
      case 'grind':
        this.stepGrind(input, pressed);
        break;
      case 'bail':
        this.stepBail();
        break;
    }
    if (Math.abs(this.v) > 0.3 && this.mode !== 'air') this.facing = sign(this.v);
    this.prev = { ...input };
  }

  // ---------------------------------------------------------------- sol / manual
  private stepGround(input: Input, pressed: (k: 'jump' | 'flip' | 'grab' | 'grind') => boolean): void {
    const dt = DT;
    const t = this.terrain;
    const st = this.cfg.stats;
    const theta = slopeAngle(t, this.x);
    const tr = onTransition(t, this.x);
    const gf = tr !== 0 ? 0.6 : 1;
    let acc = -G * Math.sin(theta) * gf;
    const dir = this.travel;
    const cruise = 7 * st.speed;
    const top = 11.5 * st.speed;
    const ix = input.x;
    const braking = ix !== 0 && Math.sign(ix) !== dir && Math.abs(ix) > 0.3;
    if (braking) {
      if (Math.abs(this.v) < 0.8) {
        this.v = Math.sign(ix) * 0.9;
        this.facing = sign(ix);
      } else acc -= dir * 9;
    } else if (tr === 0) {
      const pushing = Math.abs(ix) > 0.3 && Math.sign(ix) === dir;
      const target = pushing ? top : cruise;
      if (Math.abs(this.v) < target) acc += dir * (pushing ? 7 : 4);
    }
    acc -= Math.sign(this.v) * 0.3;
    this.v = clamp(this.v + acc * dt, -MAX_SPEED, MAX_SPEED);

    // Manual depuis le sol : grind + haut/bas.
    if (this.mode === 'ground' && pressed('grind') && Math.abs(input.y) > 0.5) this.startManual(input.y > 0);
    if (this.mode === 'manual') {
      if (this.manualEntry) this.combo.addHold(this.manualEntry, MANUAL_PPS * dt);
      if (this.stepBalance(input)) return this.bail('equilibre');
    }

    // Ollie chargé.
    if (input.jump) this.crouch = Math.min(1, this.crouch + dt / 0.45);
    if (!input.jump && this.prev.jump) {
      this.ollie(4.9 + 1.7 * this.crouch, theta);
      return;
    }
    if (!input.jump) this.crouch = approach(this.crouch, 0, dt * 4);

    const nx = this.x + this.v * Math.cos(theta) * dt;
    // Lèvres des quarters : décollage vertical.
    if ((nx >= t.lipRight - 0.03 && this.v > 0) || (nx <= t.lipLeft + 0.03 && this.v < 0)) {
      const side: 1 | -1 = this.v > 0 ? 1 : -1;
      const late = input.jump || this.time - this.jumpReleasedAt < 0.15;
      const boost = late ? 2.4 * st.pop : 0;
      this.x = side === 1 ? t.lipRight - 0.05 : t.lipLeft + 0.05;
      this.vx = -side * 0.5;
      this.vy = Math.abs(this.v) + boost;
      this.leaveGround(true);
      return;
    }
    const ny = groundY(t, nx);
    if (ny - this.y > WALL_STEP && tr === 0) {
      if (Math.abs(this.v) > 3.2) return this.bail('mur');
      this.v = -this.v * 0.2;
      return;
    }
    const ballistic = this.y + this.v * Math.sin(theta) * dt - 0.5 * G * dt * dt;
    const drop = ballistic - ny;
    const nTheta = slopeAngle(t, nx);
    const turn = (theta - nTheta) * sign(this.v);
    if (drop > 0.02 && (turn > 0.35 || drop > 0.08)) {
      this.vx = this.v * Math.cos(theta);
      this.vy = this.v * Math.sin(theta);
      this.x = nx;
      this.y = ballistic;
      this.leaveGround(false);
      return;
    }
    this.x = nx;
    this.y = ny;
  }

  private ollie(power: number, theta: number): void {
    const p = power * this.cfg.stats.pop;
    this.vx = this.v * Math.cos(theta) - Math.sin(theta) * p * 0.5;
    this.vy = this.v * Math.sin(theta) + Math.cos(theta) * p;
    this.events.push({ t: 'ollie', x: this.x, y: this.y, power: this.crouch });
    this.crouch = 0;
    this.y += 0.02;
    this.leaveGround(false);
    this.addTrick('Ollie', 'ollie', OLLIE_POINTS);
  }

  private leaveGround(vert: boolean): void {
    if (this.mode === 'manual') this.endManual();
    this.mode = 'air';
    this.airTime = 0;
    this.yaw = 0;
    this.vertAir = vert;
    this.takeoffX = this.x;
    this.takeoffY = this.y;
    this.events.push({ t: 'takeoff', vert });
    if (vert && this.vy > 6) this.addTrick('Air de transition', 'air', TRANSITION_AIR_POINTS);
  }

  // ---------------------------------------------------------------- air
  private stepAir(input: Input, pressed: (k: 'jump' | 'flip' | 'grab' | 'grind') => boolean): void {
    const dt = DT;
    const t = this.terrain;
    this.airTime += dt;
    this.vy -= G * dt;
    const px = this.x;
    const py = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < t.lipLeft + 0.05) {
      this.x = t.lipLeft + 0.05;
      this.vx = Math.abs(this.vx) * 0.2;
    } else if (this.x > t.lipRight - 0.05) {
      this.x = t.lipRight - 0.05;
      this.vx = -Math.abs(this.vx) * 0.2;
    }

    // Rotation : le stick horizontal fait tourner, sinon on se cale sur le demi-tour le plus proche.
    const rate = 560 * this.cfg.stats.spin;
    if (Math.abs(input.x) > 0.3 && this.trick?.kind !== 'special') this.yaw += Math.sign(input.x) * rate * dt;
    else {
      const target = nearestHalfTurn(this.yaw);
      this.yaw = approach(this.yaw, target, 320 * dt);
    }

    this.updateAirTrick(input, pressed);

    // Grind : on traverse un rail par le haut avec la touche grind (tamponnée).
    const wantGrind = input.grind || this.time - this.grindPressedAt < GRIND_BUFFER || this.cfg.assist;
    if (wantGrind && this.vy < 1) {
      for (const r of t.rails) {
        const ry0 = railYAt(r, px);
        const ry1 = railYAt(r, this.x);
        if (ry1 === null) continue;
        const above = ry0 === null ? py >= ry1 - 0.05 : py >= ry0 - 0.05;
        if (above && this.y <= ry1 + 0.06 && this.y >= ry1 - 0.5) {
          if (!this.checkAirTricksDone()) return;
          this.startGrind(r, input);
          return;
        }
      }
    }

    const gy = groundY(t, this.x);
    if (this.y <= gy) {
      if (py >= gy - 0.5) this.land(input, gy);
      else {
        this.x = px;
        this.vx = -this.vx * 0.25;
      }
    }
  }

  private updateAirTrick(input: Input, pressed: (k: 'jump' | 'flip' | 'grab' | 'grind') => boolean): void {
    const dt = DT;
    const tr = this.trick;
    const dir = readDir(input.x, input.y, this.travel);
    const both =
      (pressed('flip') && this.time - this.grabPressedAt < SPECIAL_WINDOW) ||
      (pressed('grab') && this.time - this.flipPressedAt < SPECIAL_WINDOW);
    if (both && this.specialReady && (!tr || tr.t < SPECIAL_WINDOW + DT)) {
      if (tr) this.combo.entries = this.combo.entries.filter((e) => e !== tr.entry);
      const entry = this.addTrick(this.cfg.airSpecial, 'special', 2500);
      this.trick = { kind: 'special', dir, t: 0, duration: 0.9, entry, doubled: false, releasedAt: null };
      this.events.push({ t: 'special', name: this.cfg.airSpecial });
      return;
    }
    if (tr) {
      tr.t += dt;
      if (tr.kind === 'flip') {
        if (pressed('flip') && !tr.doubled && tr.t < tr.duration * 0.6) {
          const f = FLIPS[tr.dir];
          tr.doubled = true;
          tr.duration += DOUBLE_EXTRA;
          this.combo.upgrade(tr.entry, f.doubleName, Math.round(f.points * DOUBLE_FACTOR));
          this.lastTrickName = f.doubleName;
          this.events.push({ t: 'trick', name: f.doubleName });
        }
        if (tr.t >= tr.duration) this.trick = null;
      } else if (tr.kind === 'grab') {
        if (tr.releasedAt === null) {
          if (tr.t > GRAB_IN) this.combo.addHold(tr.entry, GRAB_HOLD_PPS * dt);
          if (!input.grab) tr.releasedAt = Math.max(tr.t, GRAB_IN);
        } else if (tr.t >= tr.releasedAt + GRAB_OUT) this.trick = null;
      } else if (tr.t >= tr.duration) this.trick = null;
      return;
    }
    if (pressed('flip')) {
      const f = FLIPS[dir];
      const entry = this.addTrick(f.name, 'flip', f.points);
      this.trick = { kind: 'flip', dir, t: 0, duration: f.duration, entry, doubled: false, releasedAt: null };
    } else if (pressed('grab')) {
      const g = GRABS[dir];
      const entry = this.addTrick(g.name, 'grab', g.points);
      this.trick = { kind: 'grab', dir, t: 0, duration: 0, entry, doubled: false, releasedAt: null };
    }
  }

  /** Vrai si la figure en cours permet de toucher (sinon chute déclenchée). */
  private checkAirTricksDone(): boolean {
    const tr = this.trick;
    if (tr) {
      if (tr.kind === 'grab') {
        const rel = tr.releasedAt;
        const ok = rel !== null ? tr.t >= rel + GRAB_OUT * 0.5 : false;
        if (!ok && !(this.cfg.assist && tr.t > GRAB_IN)) {
          this.bail('grab');
          return false;
        }
      } else if (tr.t < tr.duration - (this.cfg.assist ? 0.08 : 0.02)) {
        this.bail(tr.kind === 'special' ? 'flip' : 'flip');
        return false;
      }
    }
    this.trick = null;
    const tol = SPIN_TOLERANCE + (this.cfg.assist ? 18 : 0);
    const r = nearestHalfTurn(this.yaw);
    if (Math.abs(this.yaw - r) > tol) {
      this.bail('rotation');
      return false;
    }
    const halves = Math.abs(r) / 180;
    if (halves >= 1) {
      const deg = halves * 180;
      this.addTrick(spinName(deg), 'spin', SPIN_POINTS_PER_HALF * halves * (1 + 0.15 * (halves - 1)));
      this.events.push({ t: 'spin', deg });
      if (halves % 2 === 1) this.stance = (this.stance * -1) as 1 | -1;
    }
    this.yaw = 0;
    return true;
  }

  private land(input: Input, gy: number): void {
    const t = this.terrain;
    const theta = slopeAngle(t, this.x);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    let along = this.vx * c + this.vy * s;
    // Arcade : on garde son élan en atterrissant sur une pente douce qui remonte.
    if (Math.sign(along) !== Math.sign(this.vx) && Math.abs(this.vx) > 2 && Math.abs(theta) < 0.7) {
      along = Math.sign(this.vx) * Math.max(Math.abs(along), Math.abs(this.vx) * 0.6);
    }
    const impact = Math.abs(-this.vx * s + this.vy * c);
    this.y = gy;
    if (!this.checkAirTricksDone()) return;
    this.v = along;
    this.mode = 'ground';
    this.events.push({ t: 'land', x: this.x, y: this.y, impact });
    // Gap : décollage et atterrissage de part et d'autre d'une zone.
    const a = Math.min(this.takeoffX, this.x);
    const b = Math.max(this.takeoffX, this.x);
    for (const g of t.gaps) if (a <= g.x1 && b >= g.x2) this.addTrick(g.name, 'gap', g.points);
    if (Math.abs(input.y) > 0.5 && this.combo.active) {
      this.startManual(input.y > 0);
      return;
    }
    this.bankCombo();
  }

  private bankCombo(): void {
    if (!this.combo.active) return;
    const tricks = this.combo.entries.length;
    const label = this.combo.label();
    const names = this.combo.entries.map((e) => e.name);
    const kinds = this.combo.entries.map((e) => e.kind);
    const points = this.combo.bank();
    this.events.push({ t: 'bank', points, label, tricks, names, kinds });
  }

  // ---------------------------------------------------------------- manual
  private startManual(nose: boolean): void {
    this.mode = 'manual';
    this.manualNose = nose;
    const name = nose ? 'Nose Manual' : 'Manual';
    this.manualEntry = this.addTrick(name, 'manual', nose ? 120 : 100);
    this.bal = { b: (this.rng.next() - 0.5) * 0.2, bv: 0, noise: 0, time: 0 };
    this.events.push({ t: 'manualStart', name });
  }

  private endManual(): void {
    this.events.push({ t: 'manualEnd', duration: this.bal.time });
    this.manualEntry = null;
  }

  /** Équilibre instable commun au grind et au manual. Renvoie vrai en cas de chute. */
  private stepBalance(input: Input): boolean {
    const dt = DT;
    const bl = this.bal;
    bl.time += dt;
    bl.noise = clamp(bl.noise + (this.rng.next() - 0.5) * dt * 10, -1, 1) * 0.995;
    let links = 0;
    for (const e of this.combo.entries) if (e.kind === 'manual' || e.kind === 'grind') links++;
    const inst = ((1.1 + 0.3 * bl.time) * (1 + 0.14 * Math.max(0, links - 1))) / this.cfg.stats.balance;
    bl.bv += (bl.b * inst * 2.0 + bl.noise * inst * 0.9) * dt;
    bl.bv += input.y * 4.2 * dt;
    bl.bv *= 1 - 1.4 * dt;
    bl.b += bl.bv * dt;
    return Math.abs(bl.b) >= 1;
  }

  // ---------------------------------------------------------------- grind
  private startGrind(r: Rail, input: Input): void {
    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const len = Math.hypot(dx, dy);
    let v = (this.vx * dx + this.vy * dy) / len;
    if (Math.abs(v) < 2.5) v = 2.5 * (Math.abs(this.vx) > 0.1 ? Math.sign(this.vx) : this.facing);
    this.mode = 'grind';
    this.rail = r;
    this.railU = clamp((this.x - r.x1) / (dx || 1), 0, 1);
    this.v = v;
    this.grindDist = 0;
    const g = grindFor(r.kind, readDir(input.x, input.y, sign(v)));
    this.grindEntry = this.addTrick(g.name, 'grind', g.points);
    this.bal = { b: (this.rng.next() - 0.5) * 0.25, bv: 0, noise: 0, time: 0 };
    this.y = r.y1 + dy * this.railU;
    this.events.push({ t: 'grindStart', rail: r, name: g.name });
  }

  private stepGrind(input: Input, pressed: (k: 'jump' | 'flip' | 'grab' | 'grind') => boolean): void {
    const dt = DT;
    const r = this.rail!;
    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const len = railLength(r);
    const ang = Math.atan2(dy, dx);
    this.v += -G * Math.sin(ang) * 0.6 * dt - Math.sign(this.v) * 0.5 * dt;
    if (Math.abs(this.v) < 1.2) this.v = 1.2 * sign(this.v);
    this.railU += (this.v * dt) / len;
    this.grindDist += Math.abs(this.v) * dt;
    this.x = r.x1 + dx * this.railU;
    this.y = r.y1 + dy * this.railU;
    if (this.grindEntry) this.combo.addHold(this.grindEntry, GRIND_PPS * dt);

    const both =
      (pressed('flip') && this.time - this.grabPressedAt < SPECIAL_WINDOW) ||
      (pressed('grab') && this.time - this.flipPressedAt < SPECIAL_WINDOW);
    if (both && this.specialReady) {
      this.grindEntry = this.addTrick(this.cfg.grindSpecial, 'special', 1800);
      this.events.push({ t: 'special', name: this.cfg.grindSpecial });
    } else if (pressed('grind')) {
      // Changement de grind en plein rail.
      const g = grindFor(r.kind, readDir(input.x, input.y, sign(this.v)));
      if (this.grindEntry && g.name !== this.grindEntry.name) {
        this.grindEntry = this.addTrick(g.name, 'grind', g.points);
        this.events.push({ t: 'grindStart', rail: r, name: g.name });
      }
    }
    if (this.stepBalance(input)) return this.bail('equilibre');

    const c = dx / len;
    const s = dy / len;
    if (!input.jump && this.prev.jump) {
      this.endGrind();
      this.vx = this.v * c;
      this.vy = this.v * s + 5.4 * this.cfg.stats.pop;
      this.leaveGround(false);
      this.takeoffX = this.x;
      return;
    }
    if (this.railU <= 0 || this.railU >= 1) {
      this.endGrind();
      this.vx = this.v * c;
      this.vy = this.v * s + 1.6;
      this.leaveGround(false);
      this.takeoffX = this.x;
    }
  }

  private endGrind(): void {
    this.events.push({ t: 'grindEnd', distance: this.grindDist });
    this.rail = null;
    this.grindEntry = null;
  }

  // ---------------------------------------------------------------- chute
  private bail(reason: BailReason): void {
    if (this.mode === 'grind') this.endGrind();
    if (this.mode === 'manual') this.endManual();
    const lost = this.combo.bail();
    if (this.mode === 'air') {
      this.v = this.vx * 0.5;
      this.y = Math.max(this.y, groundY(this.terrain, this.x));
    } else this.v *= 0.6;
    this.mode = 'bail';
    this.bailTimer = 1.3;
    this.bailReason = reason;
    this.trick = null;
    this.yaw = 0;
    this.special = 0;
    this.crouch = 0;
    this.events.push({ t: 'bail', reason, lost });
  }

  private stepBail(): void {
    const dt = DT;
    const t = this.terrain;
    this.bailTimer -= dt;
    this.v = approach(this.v, 0, 9 * dt);
    const theta = slopeAngle(t, this.x);
    let nx = this.x + this.v * Math.cos(theta) * dt;
    nx = clamp(nx, t.lipLeft + 0.6, t.lipRight - 0.6);
    const ny = groundY(t, nx);
    if (ny - this.y > WALL_STEP) this.v = 0;
    else {
      this.x = nx;
      this.y = this.y > ny ? Math.max(ny, this.y - 6 * dt) : ny;
    }
    if (this.bailTimer <= 0) {
      // On se relève hors des transitions pour repartir proprement.
      const tr = onTransition(t, this.x);
      if (tr !== 0) this.x = tr === 1 ? t.lipRight - 4.5 : t.lipLeft + 4.5;
      this.y = groundY(t, this.x);
      this.mode = 'ground';
      this.v = 0;
      this.stance = 1;
      this.bailReason = null;
      this.events.push({ t: 'respawn' });
    }
  }

  // ---------------------------------------------------------------- combos
  private addTrick(name: string, kind: ComboEntry['kind'], points: number): ComboEntry {
    const e = this.combo.add(name, kind, Math.round(points));
    if (kind !== 'ollie') {
      this.special = Math.min(1, this.special + (e.points / 3000) * (kind === 'special' ? 0 : 1));
      this.lastTrickName = name;
      this.events.push({ t: 'trick', name });
    }
    return e;
  }

  /** Progression de l'animation de la figure en cours (0..1), pour le rendu. */
  trickPhase(): { kind: AirTrick['kind'] | null; dir: Dir; p: number; doubled: boolean; holding: boolean } {
    const tr = this.trick;
    if (!tr) return { kind: null, dir: 'neutre', p: 0, doubled: false, holding: false };
    if (tr.kind === 'grab') {
      const rel = tr.releasedAt;
      const p = rel === null ? Math.min(1, tr.t / GRAB_IN) : Math.max(0, 1 - (tr.t - rel) / GRAB_OUT);
      return { kind: 'grab', dir: tr.dir, p, doubled: false, holding: rel === null };
    }
    return { kind: tr.kind, dir: tr.dir, p: Math.min(1, tr.t / tr.duration), doubled: tr.doubled, holding: false };
  }
}

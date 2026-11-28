import { terrainFor, type Objective, type Spot } from './levels';
import { DT, Skater, type SkaterConfig, type SkaterEvent } from './skater';
import type { Input, Terrain } from './types';

export interface SessionStats {
  bestCombo: number;
  combos: number;
  bails: number;
  longestGrind: number;
  longestManual: number;
  maxSpin: number;
  gaps: Set<string>;
  tricks: Set<string>;
  specials: number;
}

export interface FeedItem {
  text: string;
  kind: 'bank' | 'bail' | 'objective' | 'tag' | 'gap' | 'special';
  points?: number;
  t: number;
}

const OVERTIME_MAX = 6;

/** Une session chronométrée sur un spot : score, objectifs, bombes de peinture. */
export class Session {
  readonly terrain: Terrain;
  readonly skater: Skater;
  time = 0;
  score = 0;
  finished = false;
  readonly tags = new Set<number>();
  readonly completed = new Set<string>();
  readonly newlyCompleted: string[] = [];
  readonly feed: FeedItem[] = [];
  /** Événements à consommer par le rendu et l'audio. */
  readonly out: SkaterEvent[] = [];
  readonly stats: SessionStats = {
    bestCombo: 0,
    combos: 0,
    bails: 0,
    longestGrind: 0,
    longestManual: 0,
    maxSpin: 0,
    gaps: new Set(),
    tricks: new Set(),
    specials: 0,
  };
  private pendingGrind = 0;
  private pendingManual = 0;

  constructor(
    readonly spot: Spot,
    cfg: SkaterConfig,
    alreadyDone: Iterable<string> = [],
  ) {
    this.terrain = terrainFor(spot);
    this.skater = new Skater(this.terrain, cfg);
    for (const id of alreadyDone) this.completed.add(id);
  }

  get remaining(): number {
    return Math.max(0, this.spot.duration - this.time);
  }

  get overtime(): boolean {
    return this.time >= this.spot.duration && !this.finished;
  }

  step(input: Input): void {
    if (this.finished) return;
    this.time += DT;
    const sk = this.skater;
    sk.step(input);
    for (const e of sk.events) this.onEvent(e);
    this.out.push(...sk.events);
    sk.events.length = 0;
    this.collectTags();
    if (this.time >= this.spot.duration) {
      const busy = sk.mode === 'air' || sk.mode === 'grind' || sk.mode === 'manual';
      if (!busy || this.time >= this.spot.duration + OVERTIME_MAX) this.finish();
    }
  }

  /** Avance de `seconds` (pas fixes) avec une source d'entrées. */
  run(seconds: number, input: (s: Session) => Input): void {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n && !this.finished; i++) this.step(input(this));
  }

  finish(): void {
    if (this.finished) return;
    const sk = this.skater;
    // Un combo en cours à la sirène est encaissé s'il est posé (grind/manual) ; en l'air il est perdu.
    if (sk.combo.active && sk.mode !== 'air' && sk.mode !== 'bail') {
      const names = sk.combo.entries.map((e) => e.name);
      const kinds = sk.combo.entries.map((e) => e.kind);
      const label = sk.combo.label();
      const tricks = sk.combo.entries.length;
      const points = sk.combo.bank();
      this.onEvent({ t: 'bank', points, label, tricks, names, kinds });
    }
    this.finished = true;
  }

  private onEvent(e: SkaterEvent): void {
    const st = this.stats;
    switch (e.t) {
      case 'bank': {
        this.score += e.points;
        st.combos++;
        st.bestCombo = Math.max(st.bestCombo, e.points);
        st.longestGrind = Math.max(st.longestGrind, this.pendingGrind);
        st.longestManual = Math.max(st.longestManual, this.pendingManual);
        e.names.forEach((n, i) => {
          st.tricks.add(n);
          const k = e.kinds[i];
          if (k === 'gap') st.gaps.add(n);
          if (k === 'special') st.specials++;
          const m = /^Rotation (\d+)°$/.exec(n);
          if (m) st.maxSpin = Math.max(st.maxSpin, Number(m[1]));
        });
        this.pendingGrind = 0;
        this.pendingManual = 0;
        if (e.points > 0 && e.tricks > 0) this.push({ text: e.tricks > 1 ? `Combo de ${e.tricks} figures` : e.names[0]!, kind: 'bank', points: e.points });
        break;
      }
      case 'bail':
        st.bails++;
        this.pendingGrind = 0;
        this.pendingManual = 0;
        this.push({ text: 'Gamelle !', kind: 'bail', points: e.lost });
        break;
      case 'grindEnd':
        this.pendingGrind = Math.max(this.pendingGrind, e.distance);
        break;
      case 'manualEnd':
        this.pendingManual = Math.max(this.pendingManual, e.duration);
        break;
      case 'special':
        this.push({ text: e.name, kind: 'special' });
        break;
      default:
        break;
    }
    this.evaluate();
  }

  private collectTags(): void {
    const sk = this.skater;
    const cy = sk.y + 0.9;
    for (const tag of this.terrain.tags) {
      if (this.tags.has(tag.id)) continue;
      if (Math.abs(tag.x - sk.x) < 0.9 && Math.abs(tag.y - cy) < 1.1) {
        this.tags.add(tag.id);
        this.push({ text: `Bombe de peinture ${this.tags.size}/${this.terrain.tags.length}`, kind: 'tag' });
        this.out.push({ t: 'trick', name: '__tag__' });
        this.evaluate();
      }
    }
  }

  isDone(o: Objective): boolean {
    const st = this.stats;
    switch (o.kind) {
      case 'score':
        return this.score >= o.target;
      case 'combo':
        return st.bestCombo >= o.target;
      case 'tags':
        return this.tags.size >= this.terrain.tags.length;
      case 'gap':
        return st.gaps.has(o.gap);
      case 'grind':
        return st.longestGrind >= o.meters;
      case 'manual':
        return st.longestManual >= o.seconds;
      case 'spin':
        return st.maxSpin >= o.deg;
      case 'trick':
        return [...st.tricks].some((n) => n === o.name || n.endsWith(' ' + o.name));
      case 'special':
        return st.specials > 0;
    }
  }

  private evaluate(): void {
    for (const o of this.spot.objectives) {
      if (this.completed.has(o.id) || !this.isDone(o)) continue;
      this.completed.add(o.id);
      this.newlyCompleted.push(o.id);
      this.push({ text: 'Objectif réussi !', kind: 'objective' });
    }
  }

  private push(f: Omit<FeedItem, 't'>): void {
    this.feed.push({ ...f, t: this.time });
    if (this.feed.length > 12) this.feed.shift();
  }
}

import type { TrickKind } from './tricks';

export interface ComboEntry {
  name: string;
  kind: TrickKind;
  /** Points de base (avant répétition). */
  base: number;
  /** Points retenus après pénalité de répétition, mis à jour pour les figures tenues. */
  points: number;
  /** Facteur de répétition appliqué (1, 0.75, 0.5, 0.25). */
  factor: number;
}

/** Une figure répétée dans le même combo rapporte de moins en moins. */
export function repetitionFactor(timesAlreadyDone: number): number {
  return Math.max(0.25, 1 - 0.25 * timesAlreadyDone);
}

/**
 * Combo en cours : somme des points × nombre de figures. Il est encaissé à
 * l'atterrissage propre et perdu à la chute.
 */
export class Combo {
  entries: ComboEntry[] = [];

  get active(): boolean {
    return this.entries.length > 0;
  }

  get base(): number {
    let s = 0;
    for (const e of this.entries) s += e.points;
    return Math.round(s);
  }

  /** Les ollies et les gaps ne font pas monter le multiplicateur. */
  get multiplier(): number {
    let m = 0;
    for (const e of this.entries) if (e.kind !== 'ollie') m++;
    return Math.max(1, m);
  }

  get total(): number {
    return Math.round(this.base * this.multiplier);
  }

  timesDone(name: string): number {
    let n = 0;
    for (const e of this.entries) if (e.name === name) n++;
    return n;
  }

  add(name: string, kind: TrickKind, base: number): ComboEntry {
    const factor = repetitionFactor(this.timesDone(name));
    const e: ComboEntry = { name, kind, base, points: base * factor, factor };
    this.entries.push(e);
    return e;
  }

  /** Ajoute des points à la dernière figure (grab tenu, grind, manual). */
  addHold(entry: ComboEntry, pts: number): void {
    entry.base += pts;
    entry.points += pts * entry.factor;
  }

  /** Renomme une figure déjà comptée (double flip, rotation ajoutée). */
  upgrade(entry: ComboEntry, name: string, base: number): void {
    entry.name = name;
    entry.base = base;
    entry.points = base * entry.factor;
  }

  /** Texte affiché : « Kickflip + 50-50 + Manual ». */
  label(max = 6): string {
    const names = this.entries.map((e) => e.name);
    if (names.length <= max) return names.join(' + ');
    return '… + ' + names.slice(-max).join(' + ');
  }

  bank(): number {
    const t = this.total;
    this.entries = [];
    return t;
  }

  bail(): number {
    const lost = this.total;
    this.entries = [];
    return lost;
  }
}

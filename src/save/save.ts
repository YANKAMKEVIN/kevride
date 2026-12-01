import { newProfile, sanitize, type Profile } from '../career/profile';

/**
 * Sauvegarde versionnée et robuste :
 * - enveloppe { v, sum, at, data } avec somme de contrôle FNV-1a ;
 * - copie de secours écrite avant la principale, restaurée si la principale est corrompue ;
 * - migrations successives des anciennes versions ;
 * - repli en mémoire si le stockage est indisponible (navigation privée).
 */
export const SAVE_VERSION = 3;
const KEY = 'kevride.profil';
const BACKUP = 'kevride.profil.secours';
const SETTINGS_KEY = 'kevride.reglages';

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function memoryStorage(): KV {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

export function browserStorage(): KV {
  try {
    const ls = globalThis.localStorage;
    const probe = '__kevride__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return memoryStorage();
  }
}

export function checksum(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

type Raw = Record<string, unknown>;
/** migrations[n] transforme une donnée de version n en version n+1. */
const MIGRATIONS: Record<number, (d: Raw) => Raw> = {
  // v1 : pas de planches ni de carnet de figures ; l'argent s'appelait « pieces ».
  1: (d) => {
    const { pieces, ...rest } = d as Raw & { pieces?: number };
    return { ...rest, cash: typeof pieces === 'number' ? pieces : (rest.cash ?? 0), boards: ['brique'], board: 'brique', trickBook: [] };
  },
  // v2 : pas de drapeau du premier geste guidé ; un joueur qui a déjà ridé sait sauter.
  2: (d) => {
    const totals = d.totals as { sessions?: unknown } | undefined;
    const played = typeof totals?.sessions === 'number' && totals.sessions > 0;
    return { ...d, firstMove: played || d.seenTutorial === true };
  },
};

export function migrate(data: Raw, from: number): Raw {
  let d = data;
  for (let v = from; v < SAVE_VERSION; v++) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error(`migration manquante ${v}`);
    d = m(d);
  }
  return d;
}

interface Envelope {
  v: number;
  sum: string;
  at: number;
  data: string;
}

export function encode(p: Profile, now = Date.now()): string {
  const data = JSON.stringify(p);
  const env: Envelope = { v: SAVE_VERSION, sum: checksum(data), at: now, data };
  return JSON.stringify(env);
}

/** Décode une enveloppe ; renvoie null si elle est illisible ou corrompue. */
export function decode(raw: string | null): Profile | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as Partial<Envelope>;
    if (typeof env.data !== 'string' || typeof env.v !== 'number' || typeof env.sum !== 'string') return null;
    if (checksum(env.data) !== env.sum) return null;
    if (env.v > SAVE_VERSION) return null;
    const parsed = JSON.parse(env.data) as Raw;
    const migrated = env.v < SAVE_VERSION ? migrate(parsed, env.v) : parsed;
    return sanitize(migrated as unknown as Profile);
  } catch {
    return null;
  }
}

export type LoadSource = 'principale' | 'secours' | 'nouvelle';

export class SaveStore {
  lastSource: LoadSource = 'nouvelle';
  constructor(private readonly kv: KV) {}

  load(): Profile {
    const main = decode(this.kv.getItem(KEY));
    if (main) {
      this.lastSource = 'principale';
      return main;
    }
    const backup = decode(this.kv.getItem(BACKUP));
    if (backup) {
      this.lastSource = 'secours';
      this.save(backup);
      return backup;
    }
    this.lastSource = 'nouvelle';
    return newProfile();
  }

  save(p: Profile): boolean {
    try {
      const enc = encode(p);
      // La copie de secours reprend l'ancienne principale si elle était saine.
      const prev = this.kv.getItem(KEY);
      if (prev && decode(prev)) this.kv.setItem(BACKUP, prev);
      else this.kv.setItem(BACKUP, enc);
      this.kv.setItem(KEY, enc);
      return true;
    } catch {
      return false;
    }
  }

  reset(): void {
    this.kv.removeItem(KEY);
    this.kv.removeItem(BACKUP);
  }

  exportText(p: Profile): string {
    return btoa(unescape(encodeURIComponent(encode(p))));
  }

  importText(text: string): Profile | null {
    try {
      return decode(decodeURIComponent(escape(atob(text.trim()))));
    } catch {
      return null;
    }
  }

  loadSettings(): Settings {
    try {
      const raw = this.kv.getItem(SETTINGS_KEY);
      if (!raw) return defaultSettings();
      return { ...defaultSettings(), ...(JSON.parse(raw) as Partial<Settings>) };
    } catch {
      return defaultSettings();
    }
  }

  saveSettings(s: Settings): void {
    try {
      this.kv.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      /* stockage plein : on garde les réglages en mémoire */
    }
  }
}

export interface Settings {
  music: number;
  sfx: number;
  assist: boolean;
  vibration: boolean;
  leftHanded: boolean;
  quality: 'auto' | 'basse' | 'haute';
  showFps: boolean;
}

export function defaultSettings(): Settings {
  return { music: 0.55, sfx: 0.8, assist: false, vibration: true, leftHanded: false, quality: 'auto', showFps: false };
}

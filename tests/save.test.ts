import { describe, expect, it } from 'vitest';
import { newProfile } from '../src/career/profile';
import { SAVE_VERSION, SaveStore, checksum, decode, encode, memoryStorage, migrate, defaultSettings } from '../src/save/save';

describe('sauvegarde versionnée', () => {
  it('aller-retour fidèle', () => {
    const p = newProfile();
    p.cash = 1234;
    p.completed = ['quai-s1', 'quai-t'];
    p.best = { quai: 42000 };
    const back = decode(encode(p));
    expect(back).toEqual(p);
  });
  it('rejette une enveloppe falsifiée ou illisible', () => {
    const raw = encode(newProfile());
    const env = JSON.parse(raw);
    env.data = env.data.replace('"cash":0', '"cash":999999');
    expect(decode(JSON.stringify(env))).toBeNull();
    expect(decode('{pas du json')).toBeNull();
    expect(decode(null)).toBeNull();
    expect(decode(JSON.stringify({ v: 1 }))).toBeNull();
  });
  it('rejette une version future', () => {
    const data = JSON.stringify(newProfile());
    expect(decode(JSON.stringify({ v: SAVE_VERSION + 1, sum: checksum(data), at: 0, data }))).toBeNull();
  });
  it('migre une sauvegarde v1 (pieces → cash, planches ajoutées)', () => {
    const v1 = { pieces: 777, completed: ['quai-s1'], best: {}, riders: ['kev'], rider: 'kev', upgrades: {}, totals: {}, seenTutorial: true };
    const data = JSON.stringify(v1);
    const p = decode(JSON.stringify({ v: 1, sum: checksum(data), at: 0, data }))!;
    expect(p).not.toBeNull();
    expect(p.cash).toBe(777);
    expect(p.boards).toEqual(['brique']);
    expect(p.trickBook).toEqual([]);
    expect(p.totals.sessions).toBe(0);
    expect(() => migrate({}, 0)).toThrow();
  });
  it('migre une sauvegarde v2 : premier geste acquis pour qui a déjà ridé', () => {
    const enc = (d: object): string => {
      const data = JSON.stringify(d);
      return JSON.stringify({ v: 2, sum: checksum(data), at: 0, data });
    };
    const v2: Partial<ReturnType<typeof newProfile>> = newProfile();
    delete v2.firstMove;
    const veteran = decode(enc({ ...v2, totals: { ...v2.totals!, sessions: 4 } }))!;
    expect(veteran.firstMove).toBe(true);
    const fresh = decode(enc(v2))!;
    expect(fresh.firstMove).toBe(false);
    expect(SAVE_VERSION).toBe(3);
    expect(migrate({ totals: { sessions: 0 }, seenTutorial: true }, 2).firstMove).toBe(true);
  });
  it('restaure la copie de secours si la principale est corrompue', () => {
    const kv = memoryStorage();
    const store = new SaveStore(kv);
    const p = newProfile();
    p.cash = 10;
    store.save(p);
    p.cash = 20;
    store.save(p);
    kv.setItem('kevride.profil', 'corrompu{');
    const back = store.load();
    expect(store.lastSource).toBe('secours');
    expect(back.cash).toBe(10);
    // La principale est réécrite saine.
    expect(decode(kv.getItem('kevride.profil'))?.cash).toBe(10);
  });
  it('profil neuf si tout est perdu', () => {
    const store = new SaveStore(memoryStorage());
    const p = store.load();
    expect(store.lastSource).toBe('nouvelle');
    expect(p.riders).toEqual(['kev']);
  });
  it('nettoie les identifiants inconnus et les valeurs absurdes', () => {
    const bad = { ...newProfile(), cash: -50, completed: ['inconnu', 'quai-s1', 'quai-s1'], riders: ['zorro'], rider: 'zorro', board: 'fantome' };
    const p = decode(encode(bad))!;
    expect(p.cash).toBe(0);
    expect(p.completed).toEqual(['quai-s1']);
    expect(p.riders).toEqual(['kev']);
    expect(p.rider).toBe('kev');
    expect(p.board).toBe('brique');
  });
  it('export / import texte', () => {
    const store = new SaveStore(memoryStorage());
    const p = newProfile();
    p.cash = 3210;
    p.trickBook = ['Méthode'];
    const text = store.exportText(p);
    expect(store.importText(text)).toEqual(p);
    expect(store.importText('n’importe quoi')).toBeNull();
  });
  it('réglages par défaut et fusion', () => {
    const kv = memoryStorage();
    const store = new SaveStore(kv);
    expect(store.loadSettings()).toEqual(defaultSettings());
    store.saveSettings({ ...defaultSettings(), music: 0.1, leftHanded: true });
    expect(store.loadSettings().leftHanded).toBe(true);
    kv.setItem('kevride.reglages', '{cassé');
    expect(store.loadSettings()).toEqual(defaultSettings());
  });
  it('stockage qui refuse l’écriture : pas de plantage', () => {
    const store = new SaveStore({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    });
    expect(store.save(newProfile())).toBe(false);
    expect(() => store.saveSettings(defaultSettings())).not.toThrow();
  });
});

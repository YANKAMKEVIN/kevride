import { describe, expect, it } from 'vitest';
import { applySession, buyBoard, buyRider, buyUpgrade, isUnlocked, newProfile, starCount } from '../src/career/profile';
import { BOARDS, RIDERS, STAT_KEYS, boardById, computeStats, riderById } from '../src/career/riders';
import { Bot } from '../src/game/bot';
import { SPOTS } from '../src/game/levels';
import { Session } from '../src/game/session';
import { SaveStore, memoryStorage } from '../src/save/save';

/**
 * Parcours complet simulé : une carrière entière jouée par le bot, de la première
 * session au dernier spot, avec achats et sauvegarde/rechargement entre chaque session.
 */
describe('parcours complet de la carrière', () => {
  it('du Quai des Mouettes à La Cuvette, avec la bande au complet', () => {
    const kv = memoryStorage();
    const store = new SaveStore(kv);
    let p = store.load();
    expect(p).toEqual(newProfile());
    const log: string[] = [];
    let sessions = 0;
    while (sessions < 30) {
      const open = SPOTS.filter((s) => isUnlocked(p, s));
      // On vise le spot ouvert le plus avancé qui a encore des objectifs, sinon le dernier.
      const target = open.find((s) => !p.best[s.id]) ?? [...open].reverse().find((s) => s.objectives.some((o) => !p.completed.includes(o.id))) ?? open[open.length - 1]!;
      const rider = riderById(p.rider);
      const board = boardById(p.board);
      const s = new Session(target, { stats: computeStats(rider, board, p.upgrades[rider.id] ?? {}), airSpecial: rider.airSpecial, grindSpecial: rider.grindSpecial, assist: false, seed: sessions + 1 }, p.completed);
      const bot = new Bot({ chain: 6 + (sessions % 5) });
      s.run(130, (ss) => bot.decide(ss));
      expect(s.finished).toBe(true);
      const r = applySession(p, s);
      sessions++;
      log.push(`${target.id}: ${s.score} (+${r.newObjectives.length}★, +${r.cash})`);
      // Dépenses : riders, puis planches, puis entraînement.
      for (const rd of RIDERS) if (!p.riders.includes(rd.id) && p.cash >= rd.price) buyRider(p, rd.id);
      for (const b of BOARDS) if (!p.boards.includes(b.id) && p.cash >= b.price) buyBoard(p, b.id);
      for (const k of STAT_KEYS) buyUpgrade(p, p.rider, k);
      // Sauvegarde puis rechargement : la progression doit survivre.
      expect(store.save(p)).toBe(true);
      const reloaded = new SaveStore(kv).load();
      expect(reloaded).toEqual(p);
      p = reloaded;
      if (SPOTS.every((sp) => isUnlocked(p, sp)) && p.riders.length === RIDERS.length && Object.keys(p.best).length === SPOTS.length) break;
    }
    expect(SPOTS.every((sp) => isUnlocked(p, sp)), log.join('\n')).toBe(true);
    expect(p.riders).toHaveLength(RIDERS.length);
    expect(starCount(p)).toBeGreaterThanOrEqual(15);
    expect(p.totals.sessions).toBe(sessions);
    expect(Object.keys(p.best).length).toBeGreaterThanOrEqual(6);
    expect(p.trickBook.length).toBeGreaterThan(15);
  });
});

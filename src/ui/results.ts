import { spotStars } from '../career/profile';
import { isWin, nextReward, performanceLine, sessionTitle, type SessionSummary } from '../career/praise';
import type { App, LastResult } from '../game/app';
import { spotById } from '../game/levels';
import { fmt, h } from './dom';
import { objectiveList, topbar } from './screens';

/**
 * Bilan de session. Victoire : titre qui varie, score, phrase qui nomme la performance, puis les
 * détails arrivent en file (un toutes les 0,3 s) et la prochaine récompense en dernier.
 * Sans étoile : court, dit ce qui a manqué, et « Rejouer » reste sous le pouce.
 */
export function renderResults(app: App, r: LastResult): HTMLElement {
  const s = r.session;
  const st = s.stats;
  const rw = r.rewards;
  const p = app.profile;
  const sum: SessionSummary = {
    spot: s.spot,
    score: s.score,
    bestCombo: st.bestCombo,
    bails: st.bails,
    tags: s.tags.size,
    tagsTotal: s.terrain.tags.length,
    newObjectives: rw.newObjectives,
    newBest: rw.newBest,
    prevBest: r.prevBest,
  };
  const win = isWin(sum);
  const done = (id: string): boolean => p.completed.includes(id);
  let i = 0;
  const q = (el: HTMLElement): HTMLElement => {
    el.classList.add('reveal');
    el.style.setProperty('--i', String(i++));
    return el;
  };
  const badges: HTMLElement[] = [];
  if (rw.newBest) badges.push(h('span', { class: 'badge' }, '🏆 Nouveau record !'));
  for (const id of rw.unlockedSpots) badges.push(h('span', { class: 'badge' }, `🔓 Spot débloqué : ${spotById(id).name}`));
  if (rw.newTricks.length) badges.push(h('span', { class: 'badge' }, `📖 ${rw.newTricks.length} ${rw.newTricks.length > 1 ? 'nouvelles figures' : 'nouvelle figure'} au carnet`));
  const stat = (v: string, label: string): HTMLElement => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, label));
  return h(
    'div',
    { class: `screen dim results ${win ? 'win' : 'fail'}`, 'data-testid': 'results' },
    topbar(app, 'Fin de session', () => app.go('spots')),
    h(
      'div',
      { class: 'wrap', style: 'text-align:center' },
      q(h('div', { class: 'result-kicker', 'data-testid': 'result-title' }, sessionTitle(st.combos + st.bails + p.totals.sessions, sum))),
      q(h('div', { class: 'result-spot' }, s.spot.name.toUpperCase())),
      q(h('div', { class: 'big-score', 'data-testid': 'final-score' }, fmt(s.score))),
      q(h('p', { class: 'result-line', 'data-testid': 'result-line' }, performanceLine(sum, done))),
      badges.length ? q(h('div', {}, ...badges)) : null,
      win
        ? q(
            h(
              'div',
              { class: 'result-grid' },
              stat(fmt(st.bestCombo), 'MEILLEUR COMBO'),
              stat(String(st.combos), 'COMBOS'),
              stat(`${st.longestGrind.toFixed(1)} m`, 'PLUS LONG GRIND'),
              stat(`${st.maxSpin}°`, 'ROTATION MAX'),
              stat(`${s.tags.size}/${s.terrain.tags.length}`, 'BOMBES'),
              stat(String(st.bails), 'CHUTES'),
            ),
          )
        : null,
      q(h('div', { class: 'panel', style: 'text-align:left' }, h('h3', {}, `Objectifs · ${spotStars(p, s.spot)}/5 ★`), objectiveList(s.spot, done, rw.newObjectives))),
      q(h('p', { class: 'result-cash', 'data-testid': 'earned' }, `+${fmt(rw.cash)} pièces`, h('span', {}, `  (score ${fmt(rw.scoreCash)} + objectifs ${fmt(rw.objectiveCash)})`))),
      q(h('p', { class: 'result-next', 'data-testid': 'next-reward' }, `➜ ${nextReward(p)}`)),
      h(
        'div',
        { class: 'actions result-actions' },
        h('button', { class: 'btn primary', 'data-testid': 'again', onclick: () => app.play(s.spot.id) }, 'Rejouer'),
        h('button', { class: 'btn ghost', 'data-testid': 'to-shop', onclick: () => app.go('shop') }, 'La Bande'),
        h('button', { class: 'btn ghost', 'data-testid': 'to-spots', onclick: () => app.go('spots') }, 'Spots'),
      ),
    ),
  );
}

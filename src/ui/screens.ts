import { isUnlocked, spotStars, starCount } from '../career/profile';
import { boardById, riderById } from '../career/riders';
import type { App } from '../game/app';
import { SPOTS, TOTAL_STARS, objectiveLabel, spotById, type Spot } from '../game/levels';
import { artUrl } from '../render/art';
import { clock, fmt, h, starsHtml } from './dom';
import { renderSettings, renderTricks } from './extras';
import { riderPreview } from './preview';
import { renderResults } from './results';
import { renderShop } from './shop';
import { renderTitle } from './title';

export type ScreenName = 'title' | 'spots' | 'brief' | 'play' | 'results' | 'shop' | 'tricks' | 'settings';

export function renderScreen(name: ScreenName, app: App): HTMLElement {
  switch (name) {
    case 'title':
      return renderTitle(app);
    case 'spots':
      return spots(app);
    case 'brief':
      return brief(app);
    case 'results':
      return app.lastResult ? renderResults(app, app.lastResult) : renderTitle(app);
    case 'shop':
      return renderShop(app);
    case 'tricks':
      return renderTricks(app);
    case 'settings':
      return renderSettings(app);
    case 'play':
      return h('div');
  }
}

export function topbar(app: App, title: string, back: () => void): HTMLElement {
  return h(
    'div',
    { class: 'topbar' },
    h('button', { class: 'btn small back', 'data-testid': 'back', 'aria-label': 'Retour', onclick: () => (app.audio.click(), back()) }, '←'),
    h('h2', {}, title),
    h('div', { class: 'chips' }, h('div', { class: 'chip', html: `★ <b>${starCount(app.profile)}</b>/${TOTAL_STARS}` }), h('div', { class: 'chip', 'data-testid': 'cash', html: `● <b>${fmt(app.profile.cash)}</b>` })),
  );
}

export function spotBg(spot: Spot): string {
  const url = artUrl(spot.id);
  const p = spot.palette;
  const sky = `radial-gradient(circle at 72% 38%, ${p.sun} 0 9%, transparent 22%), linear-gradient(180deg, ${p.skyTop} 0%, ${p.skyBottom} 62%, ${p.mid} 62%, ${p.ground} 100%)`;
  return url ? `background-image:url('${url}')` : `background-image:${sky}`;
}

function spots(app: App): HTMLElement {
  const p = app.profile;
  const grid = h('div', { class: 'spots' });
  SPOTS.forEach((s, i) => {
    const open = isUnlocked(p, s);
    const st = spotStars(p, s);
    grid.append(
      h(
        'button',
        {
          class: `spot${open ? '' : ' locked'}`,
          'data-testid': `spot-${s.id}`,
          'aria-disabled': !open,
          onclick: () => {
            app.audio.click();
            if (!open) return;
            app.spot = s;
            app.go('brief');
          },
        },
        h('div', { class: 'bg', style: spotBg(s) }),
        h('div', { class: 'num' }, String(i + 1)),
        open ? null : h('div', { class: 'lock' }, `🔒 ${s.unlock} ★`),
        h(
          'div',
          { class: 'info' },
          h('h3', {}, s.name),
          h('div', { class: 'meta' }, h('span', { class: 'stars', html: starsHtml(st, s.objectives.length) }), h('span', {}, p.best[s.id] ? `Record ${fmt(p.best[s.id]!)}` : open ? 'Jamais ridé' : 'Verrouillé')),
        ),
      ),
    );
  });
  return h('div', { class: 'screen dim' }, topbar(app, 'Les spots', () => app.go('title')), h('div', { class: 'wrap' }, grid));
}

export function objectiveList(spot: Spot, done: (id: string) => boolean, fresh: string[] = []): HTMLElement {
  return h(
    'ul',
    { class: 'objs' },
    ...spot.objectives.map((o) => h('li', { class: `${done(o.id) ? 'done' : ''}${fresh.includes(o.id) ? ' new' : ''}` }, h('span', { class: 'ck' }, done(o.id) ? '★' : ''), objectiveLabel(o))),
  );
}

function brief(app: App): HTMLElement {
  const spot = app.spot ?? spotById('quai');
  const p = app.profile;
  const rider = riderById(p.rider);
  const board = boardById(p.board);
  const tips = !p.seenTutorial
    ? h(
        'div',
        { class: 'panel', style: 'margin-top:16px' },
        h('h3', {}, 'Les bases'),
        h(
          'ul',
          { class: 'tips', html: `<li>Tu roules tout seul. <b>SAUT</b> (Espace) : maintiens pour charger, relâche pour l'ollie.</li><li>En l'air : <b>FLIP</b> (J) ou <b>GRAB</b> (K) + une direction. Le stick fait tourner : pose-toi sur un demi-tour.</li><li>Au-dessus d'un rail ou d'un banc : <b>GRIND</b> (L). Garde l'équilibre avec haut/bas.</li><li>Atterris en tenant <b>bas</b> pour un manual et enchaîner ton combo.</li><li>Combo = points × nombre de figures. Il est perdu si tu chutes !</li>` },
        ),
      )
    : null;
  return h(
    'div',
    { class: 'screen dim' },
    topbar(app, spot.name, () => app.go('spots')),
    h(
      'div',
      { class: 'wrap' },
      h(
        'div',
        { class: 'brief' },
        h('div', { class: 'panel' }, h('p', { class: 'tagline-s' }, spot.tagline), h('h3', {}, `Objectifs · ${clock(spot.duration)}`), objectiveList(spot, (id) => p.completed.includes(id))),
        h(
          'div',
          { class: 'panel' },
          h('h3', {}, 'Ton rider'),
          h('div', { class: 'rider-line' }, riderPreview(rider, board, 92, 120), h('div', {}, h('b', { style: 'font-family:var(--display);font-size:20px' }, rider.name), h('div', {}, `Planche : ${board.name}`), h('div', { style: 'opacity:.8;font-size:13px;margin-top:4px' }, `Spécial : ${rider.airSpecial}`))),
          h('div', { class: 'actions' }, h('button', { class: 'btn small teal', 'data-testid': 'change-rider', onclick: () => app.go('shop') }, 'Changer')),
          p.best[spot.id] ? h('p', { style: 'margin:12px 0 0;font-weight:700' }, `Ton record ici : ${fmt(p.best[spot.id]!)}`) : null,
        ),
      ),
      tips,
      h(
        'div',
        { class: 'actions', style: 'justify-content:center' },
        h(
          'button',
          {
            class: 'btn primary',
            'data-testid': 'go',
            onclick: () => {
              app.audio.click();
              if (!p.seenTutorial) {
                p.seenTutorial = true;
                app.save();
              }
              app.play(spot.id);
            },
          },
          "C'est parti !",
        ),
      ),
    ),
  );
}

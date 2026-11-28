import { buyBoard, buyRider, buyUpgrade, select, upgradeLevel, type BuyResult } from '../career/profile';
import { BOARDS, MAX_UPGRADE, RIDERS, STAT_KEYS, STAT_LABELS, boardById, riderById, statLevel, upgradePrice } from '../career/riders';
import type { App } from '../game/app';
import { fmt, h } from './dom';
import { riderPreview } from './preview';
import { topbar } from './screens';

type Tab = 'riders' | 'boards' | 'stats';
let tab: Tab = 'riders';

/** « La Bande » : recruter des riders, acheter des planches, améliorer ses stats. */
export function renderShop(app: App): HTMLElement {
  const root = h('div', { class: 'screen dim', 'data-testid': 'shop' });
  const draw = (msg = ''): void => {
    root.replaceChildren(topbar(app, 'La Bande', () => app.go(app.lastResult ? 'spots' : 'title')), body(app, msg, draw));
  };
  draw();
  return root;
}

function bars(app: App, riderId: string, boardId: string): HTMLElement {
  const r = riderById(riderId);
  const b = boardById(boardId);
  const up = app.profile.upgrades[riderId] ?? {};
  return h(
    'div',
    { class: 'bars' },
    ...STAT_KEYS.map((k) => {
      const lvl = statLevel(r, b, up, k);
      return h('div', { class: 'bar' }, h('span', {}, STAT_LABELS[k]), h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${lvl * 10}%` })), h('span', {}, String(lvl)));
    }),
  );
}

function body(app: App, msg: string, redraw: (m?: string) => void): HTMLElement {
  const p = app.profile;
  const act = (res: BuyResult, okMsg: string): void => {
    if (res.ok) {
      app.audio.objective();
      app.save();
      redraw(okMsg);
    } else {
      app.audio.click();
      redraw(res.reason);
    }
  };
  const tabBtn = (t: Tab, label: string): HTMLElement =>
    h(
      'button',
      {
        class: `btn small${tab === t ? ' active' : ''}`,
        'data-testid': `tab-${t}`,
        onclick: () => {
          tab = t;
          app.audio.click();
          redraw();
        },
      },
      label,
    );
  let content: HTMLElement;
  if (tab === 'riders') {
    content = h(
      'div',
      { class: 'cards' },
      ...RIDERS.map((r) => {
        const owned = p.riders.includes(r.id);
        const sel = p.rider === r.id;
        const btn = owned
          ? h('button', { class: `btn small${sel ? ' gold' : ''}`, 'data-testid': `pick-${r.id}`, disabled: sel, onclick: () => (select(p, 'rider', r.id), app.save(), redraw(`${r.name} est prêt à rider.`)) }, sel ? 'Choisi' : 'Choisir')
          : h('button', { class: 'btn small primary', 'data-testid': `buy-${r.id}`, disabled: p.cash < r.price, onclick: () => act(buyRider(p, r.id), `${r.name} rejoint la bande !`) }, `Recruter · ${fmt(r.price)}`);
        return h('div', { class: `card${sel ? ' sel' : ''}` }, riderPreview(r, boardById(p.board), 220, 150), h('h4', {}, r.name), h('p', {}, r.bio), bars(app, r.id, p.board), h('div', { style: 'font-size:12px;opacity:.8' }, `Spéciaux : ${r.airSpecial} · ${r.grindSpecial}`), btn);
      }),
    );
  } else if (tab === 'boards') {
    content = h(
      'div',
      { class: 'cards' },
      ...BOARDS.map((b) => {
        const owned = p.boards.includes(b.id);
        const sel = p.board === b.id;
        const bonus = Object.entries(b.bonus)
          .map(([k, v]) => `+${v} ${STAT_LABELS[k as keyof typeof STAT_LABELS]}`)
          .join(' · ');
        const btn = owned
          ? h('button', { class: `btn small${sel ? ' gold' : ''}`, 'data-testid': `pick-${b.id}`, disabled: sel, onclick: () => (select(p, 'board', b.id), app.save(), redraw(`Planche ${b.name} montée.`)) }, sel ? 'Montée' : 'Monter')
          : h('button', { class: 'btn small primary', 'data-testid': `buy-${b.id}`, disabled: p.cash < b.price, onclick: () => act(buyBoard(p, b.id), `Planche ${b.name} achetée !`) }, `Acheter · ${fmt(b.price)}`);
        return h('div', { class: `card${sel ? ' sel' : ''}` }, riderPreview(riderById(p.rider), b, 220, 150), h('h4', {}, b.name), h('p', {}, bonus || 'La planche des débuts. Solide comme un pavé.'), btn);
      }),
    );
  } else {
    const r = riderById(p.rider);
    content = h(
      'div',
      { class: 'panel' },
      h('h3', {}, `Entraînement de ${r.name}`),
      h(
        'div',
        { class: 'upg' },
        ...STAT_KEYS.map((k) => {
          const lvl = upgradeLevel(p, r.id, k);
          const price = upgradePrice(lvl);
          const pips = h('div', { class: 'pips' }, ...Array.from({ length: MAX_UPGRADE }, (_, i) => h('i', { class: i < lvl ? 'on' : '' })));
          return h(
            'div',
            { class: 'upg-row' },
            h('span', {}, STAT_LABELS[k]),
            pips,
            lvl >= MAX_UPGRADE
              ? h('span', { class: 'chip' }, 'MAX')
              : h('button', { class: 'btn small gold', 'data-testid': `up-${k}`, disabled: p.cash < price, onclick: () => act(buyUpgrade(p, r.id, k), `${STAT_LABELS[k]} amélioré !`) }, `+1 · ${fmt(price)}`),
          );
        }),
      ),
      h('p', { style: 'font-size:13px;opacity:.8;margin-bottom:0' }, 'Pop : hauteur des sauts. Vitesse : élan. Rotation : vitesse des tours. Équilibre : grinds et manuals plus stables.'),
    );
  }
  return h('div', { class: 'wrap' }, h('div', { class: 'tabs' }, tabBtn('riders', 'Riders'), tabBtn('boards', 'Planches'), tabBtn('stats', 'Entraînement')), content, h('div', { class: 'msg', 'data-testid': 'shop-msg' }, msg));
}

import { isNewPlayer, nextSpot, starCount } from '../career/profile';
import type { App } from '../game/app';
import { SPOTS, TOTAL_STARS } from '../game/levels';
import { artUrl } from '../render/art';
import { fmt, h } from './dom';

/**
 * Accueil : un seul gros bouton d'action sous le pouce. Un nouveau joueur part directement sur le
 * premier spot (il apprend en roulant) ; les autres retrouvent le briefing du spot qui les attend.
 * Spots, bande, carnet et réglages passent en boutons discrets.
 */
export function renderTitle(app: App): HTMLElement {
  const p = app.profile;
  const fresh = isNewPlayer(p);
  const spot = nextSpot(p);
  const num = SPOTS.indexOf(spot) + 1;
  const tap = (go: () => void) => () => (app.audio.unlock(), app.audio.click(), go());
  const small = (label: string, id: string, go: () => void, aria?: string): HTMLElement =>
    h('button', { class: 'btn ghost small', 'data-testid': id, 'aria-label': aria, onclick: tap(go) }, label);
  const art = artUrl('titre');
  return h(
    'div',
    { class: 'screen title-screen' },
    art ? h('div', { class: 'title-art', style: `background-image:url('${art}')` }) : null,
    h(
      'div',
      { class: 'title-head' },
      h('h1', { class: 'logo', html: 'KEV<span>RIDE</span>' }),
      h('div', { class: 'tagline' }, 'Les spots de Port-Cobalt'),
      fresh ? null : h('div', { class: 'title-foot', html: `★ ${starCount(p)}/${TOTAL_STARS} &nbsp;·&nbsp; ● ${fmt(p.cash)} pièces` }),
    ),
    h(
      'button',
      {
        class: 'btn primary title-go',
        'data-testid': 'start',
        onclick: tap(() => {
          app.spot = spot;
          if (fresh) app.play(spot.id);
          else app.go('brief');
        }),
      },
      fresh ? 'Jouer' : `Spot ${num}`,
      fresh ? null : h('small', {}, spot.name),
    ),
    h(
      'nav',
      { class: 'title-more', 'aria-label': 'Autres écrans' },
      small('Spots', 'play', () => app.go('spots')),
      small('La Bande', 'shop', () => app.go('shop')),
      small('Carnet', 'tricks', () => app.go('tricks')),
      small('⚙', 'settings', () => app.go('settings'), 'Réglages'),
    ),
  );
}

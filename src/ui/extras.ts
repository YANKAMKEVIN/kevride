import { newProfile } from '../career/profile';
import type { App } from '../game/app';
import { FLIPS, GRABS, LEDGE_SLIDES, RAIL_GRINDS, type Dir } from '../game/tricks';
import type { Settings } from '../save/save';
import { h } from './dom';
import { topbar } from './screens';

const DIR_LABEL: Record<Dir, string> = { neutre: '—', haut: '↑', bas: '↓', avant: '→', arriere: '←' };

/** Carnet de figures : commandes et liste des figures déjà plaquées. */
export function renderTricks(app: App): HTMLElement {
  const book = new Set(app.profile.trickBook);
  const row = (name: string, keys: string, pts: number): HTMLElement =>
    h('div', { class: `trick${book.has(name) ? ' got' : ''}`, html: `<span>${book.has(name) ? '★ ' : ''}${name}</span><span><kbd>${keys}</kbd> ${pts}</span>` });
  const dirs: Dir[] = ['neutre', 'bas', 'haut', 'avant', 'arriere'];
  const section = (title: string, items: HTMLElement[]): HTMLElement => h('div', { class: 'panel', style: 'margin-bottom:14px' }, h('h3', {}, title), h('div', { class: 'trick-list' }, ...items));
  return h(
    'div',
    { class: 'screen dim', 'data-testid': 'tricks' },
    topbar(app, 'Carnet de figures', () => app.go('title')),
    h(
      'div',
      { class: 'wrap' },
      h(
        'div',
        { class: 'panel', style: 'margin-bottom:14px' },
        h('h3', {}, 'Commandes'),
        h('div', {
          class: 'keys',
          html: `<div><kbd>Espace</kbd> Saut (maintenir = plus haut)</div><div><kbd>J</kbd> Flip · <kbd>K</kbd> Grab · <kbd>L</kbd> Grind</div><div><kbd>←</kbd><kbd>→</kbd> Pousser / freiner, tourner en l'air</div><div><kbd>↑</kbd><kbd>↓</kbd> Direction des figures, équilibre</div><div>Atterrir en tenant <kbd>↓</kbd> ou <kbd>↑</kbd> : manual</div><div><kbd>J</kbd> + <kbd>K</kbd> ensemble : figure spéciale (jauge pleine)</div><div>Re-<kbd>J</kbd> pendant un flip : double flip</div><div>Manette : A saut, X flip, B grab, Y grind · Échap : pause</div>`,
        }),
      ),
      section(
        'Flips (FLIP + direction)',
        dirs.flatMap((d) => [row(FLIPS[d].name, `FLIP ${DIR_LABEL[d]}`, FLIPS[d].points), row(FLIPS[d].doubleName, `FLIP ${DIR_LABEL[d]} ×2`, Math.round(FLIPS[d].points * 2.2))]),
      ),
      section(
        'Grabs (GRAB + direction, à tenir)',
        dirs.map((d) => row(GRABS[d].name, `GRAB ${DIR_LABEL[d]}`, GRABS[d].points)),
      ),
      section('Grinds sur rail', dirs.map((d) => row(RAIL_GRINDS[d].name, `GRIND ${DIR_LABEL[d]}`, RAIL_GRINDS[d].points))),
      section('Slides sur banc et muret', dirs.map((d) => row(LEDGE_SLIDES[d].name, `GRIND ${DIR_LABEL[d]}`, LEDGE_SLIDES[d].points))),
      section('Au sol', [row('Manual', '↓ à la réception', 100), row('Nose Manual', '↑ à la réception', 120)]),
    ),
  );
}

/** Réglages : volumes, aide, vibration, gaucher, qualité, sauvegarde. */
export function renderSettings(app: App): HTMLElement {
  const s = app.settings;
  const root = h('div', { class: 'screen dim', 'data-testid': 'settings' });
  const draw = (msg = ''): void => {
    const set = <K extends keyof Settings>(k: K, v: Settings[K]): void => {
      s[k] = v;
      app.saveSettings();
    };
    const slider = (k: 'music' | 'sfx', label: string): HTMLElement =>
      h('div', { class: 'setting' }, h('span', {}, label), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[k], 'aria-label': label, oninput: (e: Event) => set(k, Number((e.target as HTMLInputElement).value)) }));
    const toggle = (k: 'assist' | 'vibration' | 'leftHanded' | 'showFps', label: string, hint = ''): HTMLElement =>
      h(
        'div',
        { class: 'setting' },
        h('span', {}, label, hint ? h('div', { style: 'font-size:12px;opacity:.7;font-weight:500' }, hint) : null),
        h('button', { class: `toggle${s[k] ? ' on' : ''}`, 'data-testid': `toggle-${k}`, 'aria-pressed': s[k], 'aria-label': label, onclick: () => (set(k, !s[k]), draw()) }),
      );
    const exportArea = h('textarea', { 'aria-label': 'Code de sauvegarde', readonly: true });
    root.replaceChildren(
      topbar(app, 'Réglages', () => app.go('title')),
      h(
        'div',
        { class: 'wrap' },
        h(
          'div',
          { class: 'panel' },
          slider('music', 'Musique'),
          slider('sfx', 'Effets sonores'),
          toggle('assist', 'Aide au ride', 'Réceptions plus tolérantes et grind automatique.'),
          toggle('vibration', 'Vibrations'),
          toggle('leftHanded', 'Mode gaucher', 'Inverse le joystick et les boutons tactiles.'),
          toggle('showFps', 'Afficher les images par seconde'),
          h(
            'div',
            { class: 'setting' },
            h('span', {}, 'Qualité graphique'),
            h(
              'select',
              { 'aria-label': 'Qualité graphique', onchange: (e: Event) => set('quality', (e.target as HTMLSelectElement).value as Settings['quality']) },
              ...(['auto', 'basse', 'haute'] as const).map((q) => {
                const o = h('option', { value: q }, q === 'auto' ? 'Automatique' : q === 'basse' ? 'Économie (vieux téléphones)' : 'Haute');
                o.selected = s.quality === q;
                return o;
              }),
            ),
          ),
        ),
        h(
          'div',
          { class: 'panel', style: 'margin-top:14px' },
          h('h3', {}, 'Sauvegarde'),
          h('p', { style: 'margin-top:0;font-size:14px;opacity:.85' }, 'Ta progression est enregistrée automatiquement sur cet appareil. Copie ce code pour la transférer.'),
          exportArea,
          h(
            'div',
            { class: 'actions' },
            h('button', { class: 'btn small teal', onclick: () => ((exportArea.value = app.store.exportText(app.profile)), exportArea.select()) }, 'Exporter'),
            h(
              'button',
              {
                class: 'btn small',
                onclick: () => {
                  const text = prompt('Colle ton code de sauvegarde :');
                  if (!text) return;
                  const p = app.store.importText(text);
                  if (!p) return draw('Code invalide.');
                  app.profile = p;
                  app.save();
                  draw('Progression importée !');
                },
              },
              'Importer',
            ),
            h(
              'button',
              {
                class: 'btn small ghost',
                'data-testid': 'reset',
                onclick: () => {
                  if (!confirm('Effacer toute ta progression ?')) return;
                  app.profile = newProfile();
                  app.save();
                  draw('Progression remise à zéro.');
                },
              },
              'Tout effacer',
            ),
          ),
          h('div', { class: 'msg' }, msg),
        ),
      ),
    );
  };
  draw();
  return root;
}

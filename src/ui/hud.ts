import type { Spot } from '../game/levels';
import type { Session } from '../game/session';
import { clock, fmt, h } from './dom';
import { gradeFor, rollDuration, rollScore, stampMs, stampPoints } from './stamp';

/** Affichage tête haute : score, chrono, combo en cours, jauge spéciale, messages. */
export class Hud {
  private root: HTMLElement;
  private score: HTMLElement;
  private time: HTMLElement;
  private tags: HTMLElement;
  private special: HTMLElement;
  private specialTip: HTMLElement;
  private combo: HTMLElement;
  private comboNames: HTMLElement;
  private comboPts: HTMLElement;
  private feed: HTMLElement;
  private cd: HTMLElement;
  private fps: HTMLElement | null;
  private seen = new WeakSet<object>();
  private cache: Record<string, string> = {};
  private fpsAcc = 0;
  private fpsN = 0;
  private stampEl: HTMLElement;
  private stampTimer = 0;
  /** Défilement du score : valeur de départ, d'arrivée, temps écoulé, durée. */
  private roll = { from: 0, to: 0, t: 0, dur: 0 };
  private lastMult = 1;
  /** Tampons affichés depuis le début (diagnostic des tests). */
  stamps: string[] = [];

  constructor(parent: HTMLElement, spot: Spot, onPause: () => void, showFps: boolean) {
    this.score = h('div', { class: 'hud-score', 'data-testid': 'score' }, '0');
    this.time = h('div', { class: 'hud-time', 'data-testid': 'timer' }, clock(spot.duration));
    this.tags = h('div', { class: 'hud-tags' }, '0/5');
    this.special = h('div', { class: 'special' }, h('i'));
    this.specialTip = h('div', { class: 'special-tip' });
    this.comboNames = h('div', { class: 'names' });
    this.comboPts = h('div', { class: 'pts' });
    this.combo = h('div', { class: 'combo', 'data-testid': 'combo' }, this.comboNames, this.comboPts);
    this.feed = h('div', { class: 'feed' });
    this.cd = h('div', { class: 'countdown' });
    this.fps = showFps ? h('div', { class: 'fps' }) : null;
    this.stampEl = h('div', { class: 'stamp', 'data-testid': 'stamp', 'aria-live': 'polite' });
    this.root = h(
      'div',
      { class: 'hud', 'data-testid': 'hud' },
      h(
        'div',
        { class: 'hud-top' },
        h('div', { class: 'hud-box' }, h('div', { class: 'hud-label' }, 'SCORE'), this.score),
        h('div', { class: 'hud-box' }, this.time),
        h('div', { class: 'hud-right' }, h('div', { class: 'hud-box hud-tags-box' }, this.tags), this.special, this.specialTip),
      ),
      this.combo,
      this.feed,
      this.cd,
      this.stampEl,
      h('button', { class: 'pause-btn', 'data-testid': 'pause-btn', 'aria-label': 'Pause', onclick: onPause }, 'II'),
      this.fps,
    );
    parent.append(this.root);
  }

  private set(el: HTMLElement, key: string, text: string, html = false): void {
    if (this.cache[key] === text) return;
    this.cache[key] = text;
    if (html) el.innerHTML = text;
    else el.textContent = text;
  }

  /** Grand tampon au centre : combo encaissé (avec palier) ou gamelle. Renvoie le palier (0 sans tampon). */
  stamp(points: number, bail = false): number {
    const g = bail ? (points > 0 ? { word: 'GAMELLE !', tier: 0 } : null) : gradeFor(points);
    if (!g) return 0;
    const el = this.stampEl;
    el.className = `stamp on ${bail ? 'bail' : `t${g.tier}`}`;
    el.replaceChildren(h('b', {}, g.word), h('span', {}, stampPoints(points, bail)));
    // Relance l'animation même si un tampon est déjà affiché.
    void el.offsetWidth;
    el.classList.add('go');
    this.stamps.push(g.word);
    clearTimeout(this.stampTimer);
    this.stampTimer = window.setTimeout(() => el.classList.remove('on', 'go'), stampMs(g.tier));
    return g.tier;
  }

  countdown(t: number): void {
    const n = Math.ceil(t);
    this.set(this.cd, 'cd', t > 0 ? (n > 1 ? String(n - 1) : 'RIDE !') : '');
  }

  update(s: Session, dt: number): void {
    const sk = s.skater;
    // Le score défile jusqu'à sa nouvelle valeur, et la boîte rebondit.
    const r = this.roll;
    if (s.score !== r.to) {
      const shown = rollScore(r.from, r.to, r.t, r.dur);
      r.from = shown;
      r.to = s.score;
      r.t = 0;
      r.dur = rollDuration(s.score - shown);
      if (s.score > shown) {
        const box = this.score.parentElement;
        box?.classList.remove('bump');
        void box?.offsetWidth;
        box?.classList.add('bump');
      }
    }
    r.t += dt;
    this.set(this.score, 'score', fmt(rollScore(r.from, r.to, r.t, r.dur)));
    this.set(this.time, 'time', s.overtime ? 'FIN !' : clock(s.remaining));
    this.time.classList.toggle('hurry', s.remaining <= 10);
    this.set(this.tags, 'tags', `🎨 ${s.tags.size}/${s.terrain.tags.length}`);
    const sp = Math.round(sk.special * 100);
    this.set(this.special.firstElementChild as HTMLElement, 'sp', '');
    (this.special.firstElementChild as HTMLElement).style.width = `${sp}%`;
    this.special.classList.toggle('ready', sk.specialReady);
    this.set(this.specialTip, 'tip', sk.specialReady ? 'SPÉCIAL PRÊT : FLIP + GRAB' : '');
    const c = sk.combo;
    if (c.active) {
      this.combo.style.opacity = '1';
      this.set(this.comboNames, 'cn', c.label(5));
      this.set(this.comboPts, 'cp', `${fmt(c.base)} <small>× ${c.multiplier}</small>`, true);
      if (c.multiplier > this.lastMult) {
        const m = this.comboPts.querySelector('small');
        m?.classList.add('pop');
      }
      this.lastMult = c.multiplier;
    } else {
      this.combo.style.opacity = '0';
      this.lastMult = 1;
    }
    for (const f of s.feed) {
      if (this.seen.has(f)) continue;
      this.seen.add(f);
      const text = f.kind === 'bank' && f.points ? `+${fmt(f.points)} · ${f.text}` : f.text;
      const el = h('div', { class: `toast ${f.kind}` }, text);
      this.feed.append(el);
      setTimeout(() => el.remove(), 1900);
      while (this.feed.children.length > 3) this.feed.firstElementChild?.remove();
    }
    if (this.fps) {
      this.fpsAcc += dt;
      this.fpsN++;
      if (this.fpsAcc > 0.5) {
        this.fps.textContent = `${Math.round(this.fpsN / this.fpsAcc)} i/s`;
        this.fpsAcc = 0;
        this.fpsN = 0;
      }
    }
  }
}

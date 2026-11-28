import type { Spot } from '../game/levels';
import type { Session } from '../game/session';
import { clock, fmt, h } from './dom';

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

  countdown(t: number): void {
    const n = Math.ceil(t);
    this.set(this.cd, 'cd', t > 0 ? (n > 1 ? String(n - 1) : 'RIDE !') : '');
  }

  update(s: Session, dt: number): void {
    const sk = s.skater;
    this.set(this.score, 'score', fmt(s.score));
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
    } else {
      this.combo.style.opacity = '0';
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

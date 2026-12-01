import { HAND_PATH, guideText, type GuideStep } from '../game/guide';
import { h } from './dom';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Calque du premier geste : voile sombre percé autour du bouton SAUT (ou de la touche Espace au
 * clavier), main fantôme qui appuie dessus et consigne. Il ne prend aucun toucher : le doigt passe
 * « à travers » la main jusqu'au bouton. Le DOM n'est écrit que quand l'étape change.
 */
export class GuideLayer {
  private readonly root: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly bubble: HTMLElement;
  private readonly key: HTMLElement;
  private step: GuideStep = null;
  private readonly onResize = (): void => this.place();

  constructor(
    private readonly parent: HTMLElement,
    private readonly touch: () => boolean,
  ) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', HAND_PATH);
    svg.append(path);
    this.hand = h('div', { class: 'guide-hand', 'data-testid': 'guide-hand' });
    this.hand.append(svg);
    this.bubble = h('div', { class: 'guide-bubble', role: 'status' });
    this.key = h('div', { class: 'guide-key', 'aria-hidden': 'true' }, 'ESPACE');
    this.root = h('div', { class: 'guide', 'data-testid': 'guide', hidden: true }, h('div', { class: 'guide-veil' }), this.key, this.hand, this.bubble);
    parent.append(this.root);
    window.addEventListener('resize', this.onResize);
  }

  update(step: GuideStep): void {
    if (step === this.step) return;
    this.step = step;
    this.root.hidden = step === null;
    if (step) {
      const touch = this.touch();
      this.root.classList.toggle('kbd', !touch);
      this.bubble.textContent = guideText(step, touch);
      this.place();
    }
  }

  /** Cible : le bouton SAUT au doigt, la touche Espace dessinée au clavier. */
  private place(): void {
    if (!this.step) return;
    const btn = this.parent.querySelector<HTMLElement>('[data-testid=btn-jump]');
    const r = this.touch() && btn && btn.offsetWidth > 0 ? btn.getBoundingClientRect() : this.key.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const s = this.root.style;
    s.setProperty('--gx', `${Math.round(cx)}px`);
    s.setProperty('--gy', `${Math.round(cy)}px`);
    s.setProperty('--gr', `${Math.round(Math.max(r.width, r.height) / 2 + 10)}px`);
    // La consigne se pose au-dessus de tout le groupe de boutons, sans en cacher aucun.
    const group = btn?.parentElement?.getBoundingClientRect();
    const top = this.touch() && group && group.height > 0 ? Math.min(group.top, r.top) : r.top;
    const bw = Math.min(280, innerWidth - 24);
    const left = Math.min(innerWidth - bw - 12, Math.max(12, cx - bw / 2));
    s.setProperty('--bx', `${Math.round(left)}px`);
    s.setProperty('--bw', `${Math.round(bw)}px`);
    s.setProperty('--by', `${Math.round(Math.max(8, top - 12))}px`);
  }

  remove(): void {
    window.removeEventListener('resize', this.onResize);
    this.root.remove();
  }
}

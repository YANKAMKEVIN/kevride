import type { Input } from '../game/types';

/**
 * Commandes tactiles : joystick virtuel à gauche (ou à droite en mode gaucher)
 * et quatre boutons SAUT / FLIP / GRAB / GRIND. Multi-touch, sans délai.
 */
export function mountTouch(root: HTMLElement, out: Input, vibrate: () => boolean): () => void {
  const pad = document.createElement('div');
  pad.className = 'touch';
  pad.innerHTML = `
    <div class="stick" data-testid="stick"><div class="knob"></div></div>
    <div class="buttons">
      <button class="tb tb-grind" data-k="grind" data-testid="btn-grind">GRIND</button>
      <button class="tb tb-grab" data-k="grab" data-testid="btn-grab">GRAB</button>
      <button class="tb tb-flip" data-k="flip" data-testid="btn-flip">FLIP</button>
      <button class="tb tb-jump" data-k="jump" data-testid="btn-jump">SAUT</button>
    </div>`;
  root.appendChild(pad);
  const stick = pad.querySelector<HTMLElement>('.stick')!;
  const knob = pad.querySelector<HTMLElement>('.knob')!;
  let stickId: number | null = null;
  const capture = (el: HTMLElement, id: number): void => {
    try {
      el.setPointerCapture(id);
    } catch {
      /* pointeur déjà relâché ou synthétique : on continue sans capture */
    }
  };
  let cx = 0;
  let cy = 0;
  const radius = (): number => stick.clientWidth * 0.38;

  const moveStick = (x: number, y: number): void => {
    const r = radius();
    let dx = x - cx;
    let dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d > r) {
      dx = (dx / d) * r;
      dy = (dy / d) * r;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / r;
    const ny = -dy / r;
    out.x = Math.abs(nx) > 0.25 ? nx : 0;
    out.y = Math.abs(ny) > 0.35 ? ny : 0;
  };
  const releaseStick = (): void => {
    stickId = null;
    knob.style.transform = '';
    out.x = 0;
    out.y = 0;
  };
  const onStart = (e: PointerEvent): void => {
    e.preventDefault();
    stickId = e.pointerId;
    capture(stick, e.pointerId);
    const r = stick.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    moveStick(e.clientX, e.clientY);
  };
  stick.addEventListener('pointerdown', onStart);
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) moveStick(e.clientX, e.clientY);
  });
  stick.addEventListener('pointerup', releaseStick);
  stick.addEventListener('pointercancel', releaseStick);

  for (const b of pad.querySelectorAll<HTMLButtonElement>('.tb')) {
    const k = b.dataset.k as 'jump' | 'flip' | 'grab' | 'grind';
    const down = (e: PointerEvent): void => {
      e.preventDefault();
      capture(b, e.pointerId);
      out[k] = true;
      b.classList.add('on');
      if (vibrate() && navigator.vibrate) navigator.vibrate(8);
    };
    const up = (): void => {
      out[k] = false;
      b.classList.remove('on');
    };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  return () => pad.remove();
}

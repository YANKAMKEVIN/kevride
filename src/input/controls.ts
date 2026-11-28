import type { Input } from '../game/types';

/**
 * Fusionne clavier, manette et commandes tactiles en une seule entrée.
 * Clavier : flèches/ZQSD/WASD pour diriger, Espace saut, J flip, K grab, L grind.
 */
export class Controls {
  private keys = new Set<string>();
  readonly touch: Input = { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false };
  /** Touches système déclenchées une fois (pause, etc.). */
  onPause: (() => void) | null = null;
  private padStart = false;

  attach(target: Window): void {
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') this.onPause?.();
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) {
        const t = e.target as HTMLElement | null;
        if (!t || (t.tagName !== 'INPUT' && t.tagName !== 'BUTTON')) e.preventDefault();
      }
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.clear());
  }

  clear(): void {
    this.keys.clear();
    Object.assign(this.touch, { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false });
  }

  private k(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  read(): Input {
    let x = (this.k('ArrowRight', 'KeyD') ? 1 : 0) - (this.k('ArrowLeft', 'KeyA', 'KeyQ') ? 1 : 0);
    let y = (this.k('ArrowUp', 'KeyW', 'KeyZ') ? 1 : 0) - (this.k('ArrowDown', 'KeyS') ? 1 : 0);
    let jump = this.k('Space');
    let flip = this.k('KeyJ');
    let grab = this.k('KeyK');
    let grind = this.k('KeyL', 'ShiftLeft', 'ShiftRight');
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const ax = gp.axes[0] ?? 0;
      const ay = gp.axes[1] ?? 0;
      if (Math.abs(ax) > 0.3) x = ax;
      if (Math.abs(ay) > 0.3) y = -ay;
      const b = (i: number): boolean => !!gp.buttons[i]?.pressed;
      if (b(14)) x = -1;
      if (b(15)) x = 1;
      if (b(12)) y = 1;
      if (b(13)) y = -1;
      jump ||= b(0);
      flip ||= b(2);
      grab ||= b(1);
      grind ||= b(3) || b(5) || b(7);
      if (b(9) && !this.padStart) this.onPause?.();
      this.padStart = b(9);
    }
    const t = this.touch;
    if (Math.abs(t.x) > Math.abs(x)) x = t.x;
    if (Math.abs(t.y) > Math.abs(y)) y = t.y;
    return { x, y, jump: jump || t.jump, flip: flip || t.flip, grab: grab || t.grab, grind: grind || t.grind };
  }
}

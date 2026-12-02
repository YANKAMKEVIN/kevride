import { clamp, lerp } from '../core/math';

/** Caméra latérale : suit le rider avec une avance dans le sens de la marche et un zoom doux. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  shake = 0;
  /** Coup de zoom (fraction) qui retombe tout seul : combo encaissé. */
  punch = 0;
  private lead = 0;
  /** Largeur visible (m) au repos : plus étroite en portrait pour que le skateur reste grand. */
  private span = 15.5;
  /** Pixels par mètre (avant zoom), calculé au redimensionnement. */
  basePpm = 40;
  w = 800;
  h = 450;

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    // ~15,5 m visibles en largeur (7,5 m en portrait : skateur deux fois plus grand), ~8,8 m en hauteur au minimum.
    this.span = w < h ? 7.5 : 15.5;
    this.basePpm = Math.min(w / this.span, h / 8.8);
  }

  get ppm(): number {
    return this.basePpm * this.zoom * (1 + this.punch);
  }

  snap(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.lead = 0;
  }

  follow(tx: number, ty: number, groundY: number, travel: number, speed: number, dt: number): void {
    // En portrait, l'avance est réduite (2,3 m au lieu de 3) pour que le skateur ne colle pas au bord ; on voit encore 6 m devant lui.
    const targetLead = travel * clamp(speed / 12, 0, 1) * 3 * Math.min(1, (this.span / 15.5) * 1.6);
    this.lead = lerp(this.lead, targetLead, 1 - Math.exp(-dt * 2.5));
    this.x = lerp(this.x, tx + this.lead, 1 - Math.exp(-dt * 8));
    // On cadre entre le sol et le rider pour garder les deux à l'écran pendant les grands airs.
    const height = Math.max(0, ty - groundY);
    const wantY = groundY + Math.min(height, 2.2) * 0.6 + 1.2;
    this.y = lerp(this.y, Math.max(wantY, ty - 2.5), 1 - Math.exp(-dt * 5));
    const wantZoom = clamp(1 - Math.max(0, height - 2.5) * 0.06, 0.78, 1);
    this.zoom = lerp(this.zoom, wantZoom, 1 - Math.exp(-dt * 2));
    this.shake = Math.max(0, this.shake - dt * 2.5);
    this.punch = this.punch < 0.002 ? 0 : this.punch * Math.exp(-dt * 7);
  }

  sx(wx: number): number {
    return (wx - this.x) * this.ppm + this.w / 2;
  }

  sy(wy: number): number {
    return this.h * 0.6 - (wy - this.y) * this.ppm;
  }

  /** Abscisse monde visible aux bords de l'écran. */
  get left(): number {
    return this.x - this.w / 2 / this.ppm;
  }

  get right(): number {
    return this.x + this.w / 2 / this.ppm;
  }
}

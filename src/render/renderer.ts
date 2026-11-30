import type { Board, Rider } from '../career/riders';
import type { Spot } from '../game/levels';
import type { Session } from '../game/session';
import type { SkaterEvent } from '../game/skater';
import { groundY, slopeAngle } from '../game/terrain';
import { artImage } from './art';
import { buildBackdrop, drawSky, hexA, type BackdropLayers } from './backdrop';
import { Camera } from './camera';
import { Fx } from './fx';
import { drawRider } from './rider';
import { drawWorld } from './world';

export type Quality = 'auto' | 'basse' | 'haute';

/** Rendu canvas d'une session : ciel, parallaxe, monde, rider, particules, jauges. */
export class Renderer {
  readonly cam = new Camera();
  readonly fx = new Fx();
  private ctx: CanvasRenderingContext2D;
  private backdrop: BackdropLayers | null = null;
  private backdropKey = '';
  private dpr = 1;
  private cssW = 1;
  private cssH = 1;
  quality: Quality = 'auto';
  /** Temps moyen d'image (ms) pour la qualité automatique. */
  private frameAvg = 16;

  constructor(readonly canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d', { alpha: false });
    if (!c) throw new Error('Canvas 2D indisponible');
    this.ctx = c;
  }

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, r.width);
    this.cssH = Math.max(1, r.height);
    const maxDpr = this.quality === 'basse' ? 1 : this.quality === 'haute' ? 2 : this.frameAvg > 22 ? 1 : 1.75;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.cam.resize(this.cssW, this.cssH);
    this.backdropKey = '';
    this.fx.density = this.quality === 'basse' ? 0.4 : 1;
  }

  /** Mesure le coût des images ; repasse en résolution réduite si l'appareil peine. */
  trackFrame(ms: number): void {
    this.frameAvg = this.frameAvg * 0.95 + ms * 0.05;
    if (this.quality === 'auto' && this.frameAvg > 24 && this.dpr > 1) this.resize();
  }

  reset(session: Session): void {
    const sk = session.skater;
    this.cam.snap(sk.x, sk.y + 1.2);
    this.fx.ps.length = 0;
  }

  onEvents(events: SkaterEvent[], session: Session, accent: string): void {
    const sk = session.skater;
    for (const e of events) {
      if (e.t === 'land') this.fx.dust(e.x, e.y, Math.min(1, e.impact / 8));
      else if (e.t === 'ollie') this.fx.dust(e.x, e.y, 0.3);
      else if (e.t === 'bail') this.cam.shake = 0.6;
      else if (e.t === 'bank' && e.points >= 2000) this.fx.confetti(sk.x, sk.y + 1.5, [accent, '#ffd23f', '#f6ead2', '#3fd0c9']);
      else if (e.t === 'trick' && e.name === '__tag__') this.fx.confetti(sk.x, sk.y + 1.2, [accent, '#ffffff']);
    }
  }

  draw(session: Session, spot: Spot, rider: Rider, board: Board, dt: number, time: number): void {
    const c = this.ctx;
    const t = session.terrain;
    const sk = session.skater;
    const cam = this.cam;
    const gy = groundY(t, sk.x);
    cam.follow(sk.x, sk.y, gy, sk.travel, sk.speed, dt);
    this.fx.update(dt);
    if (sk.mode === 'grind' && Math.random() < 0.8) this.fx.sparks(sk.x, sk.y, Math.sign(sk.v));

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const w = this.cssW;
    const h = this.cssH;
    const p = spot.palette;
    const shakeX = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 10 : 0;
    const shakeY = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 10 : 0;
    const span = Math.max(1, t.maxX - t.minX);
    const prog = (cam.x - t.minX) / span;
    drawSky(c, w, h, p, time, w * (0.72 - prog * 0.25));

    // Parallaxe : illustration peinte si disponible, sinon couches procédurales.
    const key = `${spot.id}:${w}x${h}`;
    if (key !== this.backdropKey) {
      this.backdrop = buildBackdrop(spot, w, h);
      this.backdropKey = key;
    }
    const vy = (cam.y - 1.2) * cam.ppm;
    const painted = artImage(spot.id);
    if (painted) {
      // Couvre toujours la largeur (écrans très larges) avec une marge pour la parallaxe.
      const ratio = painted.naturalWidth / painted.naturalHeight;
      const ih = Math.max(h * 0.92, (w * 1.12) / ratio);
      const iw = ratio * ih;
      const ox = -prog * Math.max(0, iw - w);
      c.drawImage(painted, ox, h * 0.0 + vy * 0.06, iw, ih);
    } else if (this.backdrop) {
      this.tile(this.backdrop.far, cam.x * cam.ppm * 0.08, vy * 0.08);
    }
    if (this.backdrop) this.tile(this.backdrop.mid, cam.x * cam.ppm * 0.25, vy * 0.2 + h * 0.08);

    c.save();
    c.translate(shakeX, shakeY);
    drawWorld(c, t, cam, p, time, session.tags);
    this.drawShadow(c, sk.x, gy, sk.y - gy);
    const ph = sk.trickPhase();
    const angle = sk.mode === 'grind' && sk.rail ? Math.atan2(sk.rail.y2 - sk.rail.y1, sk.rail.x2 - sk.rail.x1) : sk.mode === 'air' ? Math.max(-0.35, Math.min(0.35, sk.vy * 0.025 * sk.travel)) : slopeAngle(t, sk.x);
    drawRider(
      c,
      {
        x: cam.sx(sk.x),
        y: cam.sy(sk.y),
        ppm: cam.ppm,
        angle,
        facing: (sk.travel * sk.stance) as 1 | -1,
        yaw: sk.yaw,
        crouch: sk.crouch,
        mode: sk.mode,
        trick: ph,
        balance: sk.bal.b,
        manualNose: sk.manualNose,
        bail: sk.mode === 'bail' ? 1 - sk.bailTimer / 1.3 : 0,
        time,
        speed: sk.speed,
        glow: sk.specialReady,
      },
      rider,
      board,
    );
    this.fx.draw(c, (x) => cam.sx(x), (y) => cam.sy(y), cam.ppm);
    if (sk.mode === 'grind' || sk.mode === 'manual') this.drawBalance(c, cam.sx(sk.x), cam.sy(sk.y + 2.3), sk.bal.b, cam.ppm);
    c.restore();

    // Vignette douce et lignes de vitesse.
    const vg = c.createRadialGradient(w / 2, h * 0.55, h * 0.35, w / 2, h * 0.55, h * 1.05);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, p.night ? 'rgba(5,3,20,0.55)' : 'rgba(20,10,40,0.28)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);
    if (sk.speed > 11.5 && this.quality !== 'basse') {
      c.strokeStyle = hexA('#ffffff', Math.min(0.25, (sk.speed - 11.5) * 0.08));
      c.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const y = ((i * 97 + time * 400) % h) | 0;
        const x = ((i * 233 - time * sk.travel * 900) % w + w) % w;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - sk.travel * 60, y);
        c.stroke();
      }
    }
  }

  private tile(img: HTMLCanvasElement, offset: number, dy: number): void {
    const c = this.ctx;
    const w = img.width;
    let x = -((offset % w) + w) % w;
    while (x < this.cssW) {
      c.drawImage(img, x, dy);
      x += w;
    }
  }

  private drawShadow(c: CanvasRenderingContext2D, x: number, gy: number, height: number): void {
    const cam = this.cam;
    const k = Math.max(0.25, 1 - height / 5);
    c.fillStyle = `rgba(10,5,30,${0.28 * k})`;
    c.beginPath();
    c.ellipse(cam.sx(x), cam.sy(gy), cam.ppm * 0.55 * k, cam.ppm * 0.09 * k, 0, 0, Math.PI * 2);
    c.fill();
  }

  /** Jauge verticale : le curseur monte quand on penche vers le nez ; on corrige à l'opposé. */
  private drawBalance(c: CanvasRenderingContext2D, x: number, y: number, b: number, ppm: number): void {
    const h = ppm * 1.7;
    const w = Math.max(9, ppm * 0.18);
    const cx = x + ppm * 1.0;
    const cy = y + ppm * 1.2;
    c.fillStyle = 'rgba(27,21,48,0.85)';
    c.beginPath();
    c.roundRect(cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6, w);
    c.fill();
    const g = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    g.addColorStop(0, '#ff4f5e');
    g.addColorStop(0.3, '#ffd23f');
    g.addColorStop(0.5, '#7bff9b');
    g.addColorStop(0.7, '#ffd23f');
    g.addColorStop(1, '#ff4f5e');
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(cx - w / 2, cy - h / 2, w, h, w / 2);
    c.fill();
    const my = cy - (Math.max(-1, Math.min(1, b)) * h) / 2;
    c.fillStyle = '#fff';
    c.strokeStyle = '#1b1530';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - w, my);
    c.lineTo(cx - w * 1.9, my - w * 0.7);
    c.lineTo(cx - w * 1.9, my + w * 0.7);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillRect(cx - w / 2, my - 1.5, w, 3);
  }
}

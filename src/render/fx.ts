/** Particules en coordonnées monde : poussière, étincelles de grind, confettis, peinture. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  kind: 'dot' | 'spark' | 'confetti';
}

const MAX = 260;

export class Fx {
  readonly ps: Particle[] = [];
  /** Facteur de densité (qualité basse : moins de particules). */
  density = 1;

  emit(n: number, f: (i: number) => Omit<Particle, 'life'>): void {
    const count = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < count; i++) {
      const p = f(i);
      if (this.ps.length >= MAX) this.ps.shift();
      this.ps.push({ ...p, life: p.max });
    }
  }

  dust(x: number, y: number, power: number): void {
    this.emit(8 + power * 6, () => ({
      x: x + (Math.random() - 0.5) * 0.6,
      y: y + 0.05,
      vx: (Math.random() - 0.5) * 3,
      vy: Math.random() * 1.6,
      max: 0.5 + Math.random() * 0.3,
      size: 0.08 + Math.random() * 0.08,
      color: 'rgba(240,230,210,0.7)',
      gravity: 2,
      kind: 'dot',
    }));
  }

  sparks(x: number, y: number, dir: number): void {
    this.emit(2, () => ({
      x,
      y,
      vx: -dir * (2 + Math.random() * 3),
      vy: 1 + Math.random() * 2.5,
      max: 0.25 + Math.random() * 0.2,
      size: 0.05,
      color: Math.random() < 0.5 ? '#ffd23f' : '#fff3c4',
      gravity: 14,
      kind: 'spark',
    }));
  }

  confetti(x: number, y: number, colors: string[]): void {
    this.emit(36, (i) => ({
      x,
      y,
      vx: (Math.random() - 0.5) * 7,
      vy: 3 + Math.random() * 5,
      max: 1 + Math.random() * 0.6,
      size: 0.1,
      color: colors[i % colors.length]!,
      gravity: 9,
      kind: 'confetti',
    }));
  }

  update(dt: number): void {
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.ps.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(c: CanvasRenderingContext2D, sx: (x: number) => number, sy: (y: number) => number, ppm: number): void {
    for (const p of this.ps) {
      const a = Math.max(0, p.life / p.max);
      c.globalAlpha = a;
      c.fillStyle = p.color;
      const x = sx(p.x);
      const y = sy(p.y);
      const s = p.size * ppm;
      if (p.kind === 'spark') {
        c.strokeStyle = p.color;
        c.lineWidth = Math.max(1, s * 0.6);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - p.vx * ppm * 0.03, y + p.vy * ppm * 0.03);
        c.stroke();
      } else if (p.kind === 'confetti') {
        c.fillRect(x - s / 2, y - s / 4, s, s / 2);
      } else {
        c.beginPath();
        c.arc(x, y, s, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }
}

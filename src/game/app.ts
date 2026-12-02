import { Audio } from '../audio/audio';
import { BAIL_VIBE, punchFor, vibeFor } from '../ui/stamp';
import { applySession, type Profile, type Rewards } from '../career/profile';
import { boardById, computeStats, riderById } from '../career/riders';
import { Controls } from '../input/controls';
import { mountTouch } from '../input/touch';
import type { ActionRetour } from '../native/retour';
import { Renderer } from '../render/renderer';
import { SaveStore, browserStorage, type Settings } from '../save/save';
import { GuideLayer } from '../ui/guide';
import { Hud } from '../ui/hud';
import { h } from '../ui/dom';
import { renderScreen, type ScreenName } from '../ui/screens';
import { Bot } from './bot';
import { guideStep, isFirstMove, type GuideState } from './guide';
import { spotById, type Spot } from './levels';
import { Session } from './session';
import { DT } from './skater';
import { NO_INPUT, type Input } from './types';

export interface LastResult {
  session: Session;
  rewards: Rewards;
  /** Record du spot avant la session (0 s'il n'y en avait pas). */
  prevBest: number;
}

type Phase = 'menu' | 'attract' | 'countdown' | 'play' | 'paused';

/** Chef d'orchestre : écrans, boucle de jeu, sauvegarde, audio. */
export class App {
  readonly store = new SaveStore(browserStorage());
  profile: Profile;
  settings: Settings;
  readonly audio = new Audio();
  readonly controls = new Controls();
  readonly renderer: Renderer;
  readonly ui: HTMLElement;
  screen: ScreenName = 'title';
  session: Session | null = null;
  spot: Spot | null = null;
  lastResult: LastResult | null = null;
  phase: Phase = 'menu';
  /** Pilote automatique (démo du titre, tests de bout en bout). */
  botMode = false;
  /** Accélération du temps (tests de bout en bout uniquement). */
  speed = 1;
  private bot = new Bot();
  private hud: Hud | null = null;
  /** Tampons affichés pendant la session en cours (tests de bout en bout). */
  get stampLog(): string[] {
    return this.hud?.stamps ?? [];
  }
  private acc = 0;
  private last = 0;
  private countdown = 0;
  private time = 0;
  private unmountTouch: (() => void) | null = null;
  private overlay: HTMLElement | null = null;
  /** Main fantôme du premier geste (première session seulement). */
  private guide: GuideLayer | null = null;
  private readonly guideState: GuideState = { done: true, phase: 'menu', mode: 'ground', bot: false };

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.ui = ui;
    this.renderer = new Renderer(canvas);
    this.profile = this.store.load();
    this.settings = this.store.loadSettings();
    this.applySettings();
    this.controls.attach(window);
    this.controls.onPause = () => this.togglePause();
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.phase === 'play') this.togglePause();
      this.audio.suspend(document.hidden);
    });
    const unlock = (): void => this.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', () => document.body.classList.add('touchmode'), { once: true, passive: true });
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touchmode');
    this.renderer.resize();
  }

  applySettings(): void {
    const s = this.settings;
    this.audio.setVolumes(s.music, s.sfx);
    this.renderer.quality = s.quality;
    document.body.classList.toggle('lefty', s.leftHanded);
    this.renderer.resize();
  }

  save(): void {
    this.store.save(this.profile);
  }

  saveSettings(): void {
    this.store.saveSettings(this.settings);
    this.applySettings();
  }

  start(): void {
    this.go('title');
    this.last = performance.now();
    const frame = (now: number): void => {
      const ms = now - this.last;
      this.last = now;
      this.tick(Math.min(0.1, ms / 1000));
      this.renderer.trackFrame(ms);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ écrans
  go(name: ScreenName): void {
    this.screen = name;
    document.body.dataset.screen = name;
    this.closeOverlay();
    this.ui.replaceChildren();
    if (name !== 'play') {
      this.dropGuide();
      this.unmountTouch?.();
      this.unmountTouch = null;
      this.hud = null;
      if (name === 'title' || name === 'spots') this.startAttract();
      else if (this.phase !== 'attract') this.phase = 'menu';
      this.ui.append(renderScreen(name, this));
    }
  }

  private startAttract(): void {
    if (this.phase === 'attract' && this.session) return;
    const spot = spotById('quai');
    this.session = this.makeSession(spot, true);
    this.spot = spot;
    this.bot = new Bot();
    this.renderer.reset(this.session);
    this.phase = 'attract';
    this.audio.stopMusic();
  }

  private makeSession(spot: Spot, demo = false): Session {
    const p = this.profile;
    const rider = riderById(p.rider);
    const board = boardById(p.board);
    return new Session(
      spot,
      {
        stats: computeStats(rider, board, p.upgrades[rider.id] ?? {}),
        airSpecial: rider.airSpecial,
        grindSpecial: rider.grindSpecial,
        assist: this.settings.assist && !demo,
        seed: Math.floor(Math.random() * 1e6),
      },
      demo ? [] : p.completed,
    );
  }

  /** Lance une session chronométrée sur un spot. */
  play(spotId: string): void {
    const spot = spotById(spotId);
    this.spot = spot;
    this.session = this.makeSession(spot);
    this.bot = new Bot();
    this.renderer.reset(this.session);
    this.screen = 'play';
    document.body.dataset.screen = 'play';
    this.ui.replaceChildren();
    this.closeOverlay();
    this.hud = new Hud(this.ui, spot, () => this.togglePause(), this.settings.showFps);
    this.unmountTouch?.();
    this.unmountTouch = mountTouch(this.ui, this.controls.touch, () => this.settings.vibration);
    this.dropGuide();
    if (!this.profile.firstMove) this.guide = new GuideLayer(this.ui, () => document.body.classList.contains('touchmode'));
    this.controls.clear();
    this.phase = 'countdown';
    this.countdown = this.speed > 1 ? 0.05 : 2.4;
    this.audio.unlock();
    this.audio.startMusic(spot.tempo);
  }

  togglePause(): void {
    if (this.phase === 'play') {
      this.phase = 'paused';
      this.audio.suspend(true);
      this.showPause();
    } else if (this.phase === 'paused') {
      this.phase = 'play';
      this.audio.suspend(false);
      this.closeOverlay();
    }
  }

  // ------------------------------------------------------------ appli Android
  /** Bouton retour du téléphone (sauf « quitter », géré par l'appli). */
  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'pause' || a === 'reprendre') this.togglePause();
    else {
      if (this.screen === 'play') this.audio.stopMusic();
      this.go(a);
    }
  }

  /** Appli passée derrière : session en pause, son coupé, profil sauvegardé ; au retour, le son
   * revient (sauf en pause, où il reste coupé jusqu'à la reprise). */
  veille(active: boolean): void {
    if (active) {
      if (this.phase === 'play') this.togglePause();
      this.audio.suspend(true);
      this.save();
    } else if (this.phase !== 'paused') this.audio.suspend(false);
  }

  private showPause(): void {
    const spot = this.spot!;
    this.overlay = h(
      'div',
      { class: 'overlay', 'data-testid': 'pause' },
      h(
        'div',
        { class: 'panel' },
        h('h3', {}, 'Pause'),
        h('p', { class: 'tagline-s' }, spot.name),
        h(
          'div',
          { class: 'menu' },
          h('button', { class: 'btn primary', 'data-testid': 'resume', onclick: () => this.togglePause() }, 'Reprendre'),
          h('button', { class: 'btn', 'data-testid': 'restart', onclick: () => (this.audio.suspend(false), this.play(spot.id)) }, 'Recommencer'),
          h('button', { class: 'btn ghost', 'data-testid': 'quit', onclick: () => (this.audio.suspend(false), this.audio.stopMusic(), this.go('spots')) }, 'Quitter le spot'),
        ),
      ),
    );
    this.ui.append(this.overlay);
  }

  private dropGuide(): void {
    this.guide?.remove();
    this.guide = null;
  }

  /** Premier ollie en session : la main s'efface et ne reviendra plus. */
  private firstMoveDone(): void {
    if (this.profile.firstMove) return;
    this.profile.firstMove = true;
    this.save();
    this.dropGuide();
  }

  private closeOverlay(): void {
    this.overlay?.remove();
    this.overlay = null;
  }

  private finishSession(): void {
    const s = this.session!;
    const prevBest = this.profile.best[s.spot.id] ?? 0;
    const rewards = applySession(this.profile, s);
    this.save();
    this.lastResult = { session: s, rewards, prevBest };
    this.audio.stopMusic();
    this.phase = 'menu';
    this.go('results');
  }

  // ------------------------------------------------------------ boucle
  private tick(dt: number): void {
    this.time += dt;
    const s = this.session;
    if (!s || this.phase === 'menu') return;
    const rider = riderById(this.phase === 'attract' ? 'kev' : this.profile.rider);
    const board = boardById(this.phase === 'attract' ? 'brique' : this.profile.board);
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      this.hud?.countdown(this.countdown);
      if (this.countdown <= 0) this.phase = 'play';
    }
    if (this.phase === 'play' || this.phase === 'attract') {
      this.acc += dt * (this.phase === 'play' ? this.speed : 1);
      let steps = 0;
      const maxSteps = this.speed > 1 ? 4000 : 12;
      while (this.acc >= DT && steps < maxSteps) {
        const input: Input = this.phase === 'attract' || this.botMode ? this.bot.decide(s) : this.controls.read();
        s.step(input);
        this.acc -= DT;
        steps++;
        if (s.finished) break;
      }
      if (steps >= maxSteps) this.acc = 0;
      this.consumeEvents(s);
      if (this.phase === 'attract' && (s.finished || s.time > 90)) {
        this.phase = 'menu';
        this.startAttract();
        return;
      }
      if (this.phase === 'play' && s.finished) {
        this.finishSession();
        return;
      }
    } else if (this.phase === 'countdown') {
      s.step(NO_INPUT);
      s.out.length = 0;
    }
    this.renderer.draw(s, this.spot!, rider, board, dt, this.time);
    if (this.hud && this.phase !== 'attract') this.hud.update(s, dt);
    if (this.guide) {
      const g = this.guideState;
      g.done = this.profile.firstMove;
      g.phase = this.phase;
      g.mode = s.skater.mode;
      g.bot = this.botMode;
      this.guide.update(guideStep(g));
    }
  }

  private readonly reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  private buzz(pattern: number[]): void {
    if (pattern.length && this.settings.vibration && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
  }

  private consumeEvents(s: Session): void {
    const ev = s.out.splice(0);
    const a = this.audio;
    const sk = s.skater;
    if (this.phase === 'play') {
      for (const e of ev) {
        if (isFirstMove(e, this.phase)) this.firstMoveDone();
        if (e.t === 'ollie') a.pop(e.power);
        else if (e.t === 'land') a.land(e.impact);
        else if (e.t === 'bail') {
          a.bail();
          this.hud?.stamp(e.lost, true);
          this.buzz(BAIL_VIBE);
        } else if (e.t === 'bank' && e.points > 0) {
          a.bank(e.points);
          const tier = this.hud?.stamp(e.points) ?? 0;
          if (tier > 0) {
            this.buzz(vibeFor(tier));
            if (!this.reducedMotion) this.renderer.cam.punch = Math.max(this.renderer.cam.punch, punchFor(tier));
          }
        }
        else if (e.t === 'trick') {
          if (e.name === '__tag__') a.tag();
          else a.trick();
        }
        else if (e.t === 'special') a.special();
      }
      if (s.newlyCompleted.length) {
        a.objective();
        s.newlyCompleted.length = 0;
      }
      a.setContinuous(sk.speed, sk.mode === 'ground' || sk.mode === 'manual', sk.mode === 'grind');
    } else s.newlyCompleted.length = 0;
    this.renderer.onEvents(ev, s, this.spot!.palette.accent);
  }
}

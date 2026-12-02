import '@fontsource/bungee/400.css';
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/800.css';
import './ui/styles.css';
import './ui/grille.css';
import { App } from './game/app';
import { initNatif } from './native/natif';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const app = new App(canvas, ui);
app.start();

/** Accroches pour le parcours automatisé (Playwright) et le débogage. */
declare global {
  interface Window {
    __kevride: {
      app: App;
      setBot(on: boolean): void;
      setSpeed(n: number): void;
      state(): { screen: string; phase: string; time: number; score: number; mode: string; cash: number; completed: number };
    };
  }
}
window.__kevride = {
  app,
  setBot: (on) => void (app.botMode = on),
  setSpeed: (n) => void (app.speed = n),
  state: () => ({
    screen: app.screen,
    phase: app.phase,
    time: app.session?.time ?? 0,
    score: app.session?.score ?? 0,
    mode: app.session?.skater.mode ?? '',
    cash: app.profile.cash,
    completed: app.profile.completed.length,
    stamps: app.stampLog.slice(),
  }),
};

// Appli Android : bouton retour et mise en arrière-plan (sans effet dans le navigateur).
initNatif(app);

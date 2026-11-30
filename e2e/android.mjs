/**
 * Parcours complet de l'appli Android de KEVRIDE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage en paysage forcé, polices embarquées, pont
 * natif, écrans du menu au doigt, session lancée, vraies commandes tactiles (bouton SAUT maintenu,
 * joystick poussé), bouton retour (écrans, briefing, pause, reprise, spots, titre), arrière-plan
 * (session en pause, profil sauvegardé), rotation du téléphone, cadence d'images, sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, front, homeAndBack, inForeground, launch, measureFps, MIN_FPS, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => window.__kevride.state());
const paysage = (page) => page.evaluate(() => innerWidth > innerHeight);

/** Remet l'appli au premier plan et la session en marche (l'écran d'accueil d'Android repasse parfois devant). */
async function enJeu(page) {
  await front();
  if ((await etat(page)).phase !== 'paused') return;
  await tapOn(page, '[data-testid=resume]');
  await page.waitForFunction(() => window.__kevride.state().phase === 'play', null, { timeout: 5000 }).catch(() => {});
}

/** Doigt posé au centre d'un élément puis glissé de (dx, dy) pixels CSS, sans attendre la fin. */
async function glisserDepuis(page, sel, dx, dy, ms) {
  const b = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const a = await screenPoint(page, b.x, b.y);
  const z = await screenPoint(page, b.x + dx, b.y + dy);
  void sh(`input swipe ${a.x} ${a.y} ${z.x} ${z.y} ${ms}`);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevride?.state().screen === 'title' && !!document.querySelector('[data-testid=play]'), 30000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.waitForFunction(() => innerWidth > innerHeight, null, { timeout: 10000 }).catch(() => {});
  check(await paysage(page), `téléphone tenu en portrait : l'appli s'ouvre en paysage (${await page.evaluate(() => `${innerWidth}×${innerHeight}`)})`);
  check((await etat(page)).phase === 'attract', 'la démo roule derrière le titre');
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['20px Bungee', '800 20px Rubik'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Bungee', 'Rubik'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVRIDE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement horizontal');
  await shot('1-titre');

  // Écrans du menu au doigt ; le bouton retour ramène au titre.
  for (const e of ['tricks', 'settings']) {
    await tapOn(page, `[data-testid=${e}]`);
    await until(page, `écran ${e} au toucher`, (x) => window.__kevride.state().screen === x, 8000, e);
    await back();
    if (await until(page, `retour depuis ${e} : titre`, () => window.__kevride.state().screen === 'title', 8000)) check(true, `retour depuis l'écran ${e} : titre`);
    else await diag(`retour depuis ${e}`);
  }

  // Spots, briefing refermé par le bouton retour, puis session lancée au doigt.
  await tapOn(page, '[data-testid=play]');
  await until(page, 'spots au toucher de « Rider »', () => window.__kevride.state().screen === 'spots');
  await tapOn(page, '[data-testid=spot-quai]');
  await until(page, 'briefing du Quai des Mouettes', () => window.__kevride.state().screen === 'brief');
  await shot('2-briefing');
  await back();
  if (await until(page, 'retour sur le briefing : spots', () => window.__kevride.state().screen === 'spots', 8000)) check(true, 'retour sur le briefing : les spots');
  else await diag('retour sur le briefing');
  await tapOn(page, '[data-testid=spot-quai]');
  await until(page, 'briefing', () => window.__kevride.state().screen === 'brief');
  await tapOn(page, '[data-testid=go]');
  if (!(await until(page, 'la session démarre', () => window.__kevride.state().phase === 'play', 20000))) throw new Error('la session n’a pas démarré');
  await sleep(1000);

  // Bouton SAUT maintenu puis relâché : ollie (geste rejoué si l'émulateur lent l'a perdu).
  let saut = false;
  for (let k = 0; k < 4 && !saut; k++) {
    await enJeu(page);
    await tapOn(page, '[data-testid=btn-jump]', { holdMs: 300, background: true });
    saut = await page.waitForFunction(() => window.__kevride.state().mode === 'air', null, { timeout: 4000, polling: 50 }).then(() => true, () => false);
    await sleep(800);
  }
  check(saut, 'bouton SAUT maintenu puis relâché : le rider décolle');

  // Joystick poussé vers la droite au doigt.
  let pousse = false;
  for (let k = 0; k < 4 && !pousse; k++) {
    await enJeu(page);
    await glisserDepuis(page, '[data-testid=stick]', 70, 0, 2500);
    pousse = await page.waitForFunction(() => window.__kevride.app.controls.touch.x > 0.5, null, { timeout: 4000, polling: 50 }).then(() => true, () => false);
    await sleep(2800);
  }
  check(pousse, 'joystick poussé au doigt : le rider accélère');
  check((await etat(page)).phase === 'play', 'la session continue sous les commandes');
  await shot('3-session');

  // Pilote automatique pour mesurer la cadence d'images en pleine session.
  await enJeu(page);
  await page.evaluate(() => window.__kevride.setBot(true));
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en session : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bouton retour du téléphone : pause (chrono figé), puis reprise. Si l'écran d'accueil
  // d'Android est repassé devant, l'appli se met d'elle-même en pause : on la remet en jeu
  // avant d'appuyer, sinon le retour reprendrait la session au lieu de la mettre en pause.
  for (let k = 0; k < 3; k++) {
    await enJeu(page);
    if ((await inForeground()) && (await etat(page)).phase === 'play') break;
  }
  await sh('input keyevent KEYCODE_BACK');
  if (await until(page, 'retour en session : pause', () => window.__kevride.state().phase === 'paused' && !!document.querySelector('[data-testid=pause]'), 8000)) check(true, "retour en session : pause (l'appli ne se ferme pas)");
  else await diag('retour en session');
  const t = (await etat(page)).time;
  await sleep(1000);
  check((await etat(page)).time === t, 'le chrono est figé en pause');
  await shot('4-pause');
  await back();
  if (await until(page, 'retour en pause : reprise', () => window.__kevride.state().phase === 'play', 8000)) check(true, 'retour en pause : la session reprend');

  // Arrière-plan (bouton accueil) : session en pause et profil sauvegardé.
  await page.evaluate(() => localStorage.removeItem('kevride.profil'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => !!localStorage.getItem('kevride.profil'));
  const enPause = (await etat(page)).phase === 'paused';
  if (!check(enPause && sauve, `après un passage en arrière-plan : session en pause, profil sauvegardé (${sauve})`)) await diag('après accueil');

  // Téléphone tourné dans l'autre sens, puis remis droit : l'appli reste en paysage, menu entier.
  if (!enPause) await back();
  const disposition = () => page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, paysage: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside('[data-testid=resume]'), quitter: inside('[data-testid=quit]') };
  });
  for (const r of [3, 0]) {
    await sh(`settings put system user_rotation ${r}; wm user-rotation lock ${r}`);
    await sleep(2500);
    const d = await disposition();
    check(d.paysage && !d.overflow && d.canvas && d.reprendre && d.quitter, `téléphone tourné (${r === 3 ? 'paysage inversé' : 'portrait'}) : paysage plein écran, menu de pause entier (${JSON.stringify(d)})`);
  }
  await shot('5-rotation');

  // Quitter le spot depuis la pause, retour au titre, puis sortie par le bouton retour.
  await tapOn(page, '[data-testid=quit]');
  await until(page, 'spots après « Quitter le spot »', () => window.__kevride.state().screen === 'spots', 10000);
  await back();
  if (await until(page, 'retour depuis les spots : titre', () => window.__kevride.state().screen === 'title', 8000)) check(true, 'retour depuis les spots : titre');
  else await diag('retour depuis les spots');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
  // Page de la WebView disparue : on garde la trace d'Android (plantage du moteur de rendu ?).
  if (/closed/.test(String(e))) {
    await diag('page de la WebView fermée').catch(() => {});
    console.log((await sh('logcat -d -v time').catch(() => '')).split('\n').filter((l) => /chromium|WebView|cr_|renderer|Renderer|lowmem|lmkd|kill|crash|Crash|SIGSEGV|signal 11|OOM|oom/i.test(l)).slice(-40).map((l) => '      | ' + l.trim()).join('\n'));
  }
}
await finish(error);

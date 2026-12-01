/**
 * Grille du top 10 mobile, mesurée dans Chromium sur un téléphone (debout puis couché) :
 * bouton d'accueil sous le pouce (≥ 240 × 52 px, centré entre 72 et 79 % de la hauteur), au plus
 * 2 touchers avant de jouer, premier geste guidé fait en moins de 10 s (la main est visible, laisse
 * passer le toucher puis s'efface pour de bon), contrastes ≥ 4,5:1, cibles ≥ 44 px, bilan en file.
 * Usage : npm run build && node e2e/grille.mjs   (E2E_PORT ou BASE_URL pour un autre serveur)
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const OUT = 'e2e/out';
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.E2E_PORT ?? 4183);
const BASE = process.env.BASE_URL ?? `http://localhost:${PORT}/`;
const LOCAL_CHROMIUM = '/opt/pw-browsers/chromium';
let server = null;
const log = (...a) => console.log('[grille]', ...a);
const check = (cond, msg) => {
  if (!cond) throw new Error(msg);
  log(`OK ${msg}`);
};

async function startServer() {
  if (process.env.BASE_URL) return;
  server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      // Machine partagée : on vérifie que c'est bien KEVRIDE qui répond sur ce port.
      if ((await (await fetch(BASE)).text()).includes('KEVRIDE')) return;
    } catch {
      /* attente */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`KEVRIDE ne répond pas sur ${BASE}`);
}

const errors = [];
const waitScreen = (page, name, timeout = 90000) => page.waitForFunction((n) => document.body.dataset.screen === n, name, { timeout });
/** Fin des animations d'entrée (les boucles infinies, comme la main fantôme, ne comptent pas). */
const settle = (page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 15000 });

/** Textes sous 4,5:1 (fonds semi-transparents composés) et cibles sous 44 px dans l'interface. */
const audit = () => {
  const parse = (c) => {
    const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    return [m[0], m[1], m[2], m[3] ?? 1];
  };
  const lum = (c) => {
    const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const low = [];
  for (const el of document.querySelectorAll('#ui *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || el.closest('[hidden]')) continue;
    const layers = [];
    let opacity = 1;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      opacity *= Number(cs.opacity);
      const c = parse(cs.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 1) break;
    }
    // Sans fond opaque, on pose sur le cobalt de la page (les décors peints sont voilés).
    let bg = [29, 43, 79];
    for (const l of layers.reverse()) bg = bg.map((v, i) => v * (1 - l[3]) + l[i] * l[3]);
    const fg = parse(getComputedStyle(el).color);
    const a = fg[3] * opacity;
    const cr = ratio(
      fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a)),
      bg,
    );
    if (cr < 4.5) low.push(`${cr.toFixed(2)}:1 « ${el.textContent.trim().slice(0, 24)} »`);
  }
  const small = [...document.querySelectorAll('#ui button, #ui input, #ui select')]
    .map((e) => [e, e.getBoundingClientRect()])
    .filter(([e, r]) => r.width > 0 && !e.closest('[hidden]') && (r.width < 43.5 || r.height < 43.5))
    .map(([e, r]) => `${e.dataset.testid ?? e.textContent.trim()} ${Math.round(r.width)}×${Math.round(r.height)}`);
  return { low, small };
};
async function clean(page, where) {
  await settle(page);
  const a = await page.evaluate(audit);
  check(a.low.length === 0, `${where} : tous les textes à 4,5:1 au moins ${a.low.join(', ')}`);
  check(a.small.length === 0, `${where} : toutes les cibles font 44 px au moins ${a.small.join(', ')}`);
}

async function mainButton(page, where) {
  const vh = page.viewportSize().height;
  const b = await page.locator('[data-testid=start]').boundingBox();
  const centre = (b.y + b.height / 2) / vh;
  check(b.width >= 240 && b.height >= 52, `${where} : bouton principal ${Math.round(b.width)} × ${Math.round(b.height)} px (≥ 240 × 52)`);
  check(centre >= 0.72 && centre <= 0.79, `${where} : bouton principal centré à ${(centre * 100).toFixed(1)} % de la hauteur (72 à 79 %)`);
  check((await page.locator('.title-screen .btn.primary').count()) === 1, `${where} : une seule couleur d'action à l'accueil`);
}

async function phone(browser) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const t0 = Date.now();
  await page.goto(BASE);
  await waitScreen(page, 'title');
  await mainButton(page, 'téléphone debout');
  check((await page.locator('[data-testid=start]').innerText()).trim().toUpperCase() === 'JOUER', 'nouveau joueur : « Jouer »');

  // Touchers jusqu'au premier geste : le bouton principal mène droit au spot.
  let taps = 0;
  await page.locator('[data-testid=start]').tap();
  taps++;
  await waitScreen(page, 'play', 10000);
  check(taps <= 2, `${taps} toucher(s) entre l'accueil et le jeu (2 au plus)`);

  // La main fantôme désigne SAUT et ne prend aucun toucher.
  const hand = page.locator('[data-testid=guide-hand]');
  await hand.waitFor({ state: 'visible', timeout: 5000 });
  check(await hand.evaluate((e) => getComputedStyle(e.closest('.guide')).pointerEvents === 'none'), 'la main et le voile ne prennent aucun toucher');
  await page.waitForFunction(() => window.__kevride.state().phase === 'play', null, { timeout: 8000 });
  const jump = await page.locator('[data-testid=btn-jump]').boundingBox();
  const hb = await hand.boundingBox();
  // Toucher là où la main et le bouton se recouvrent : il doit traverser la main.
  const x = Math.max(hb.x + 10, jump.x + jump.width * 0.35);
  const y = Math.min(hb.y + hb.height / 2, jump.y + jump.height - 10);
  check(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.dataset.testid === 'btn-jump', [x, y]), 'sous la main, le doigt touche bien SAUT');
  await page.screenshot({ path: `${OUT}/grille_1_main.png` });
  // Doigt posé 250 ms puis levé (SAUT se charge à l'appui et part au relâché), par le vrai tactile.
  const cdp = await ctx.newCDPSession(page);
  const pt = [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
  await page.waitForTimeout(250);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => window.__kevride.app.profile.firstMove === true, null, { timeout: 3000 });
  const t = (Date.now() - t0) / 1000;
  check(t < 10, `premier geste (ollie) fait en ${t.toFixed(1)} s (moins de 10 s)`);
  await hand.waitFor({ state: 'detached', timeout: 3000 });
  check(true, 'la main s’efface après l’ollie');
  check(await page.evaluate(() => localStorage.getItem('kevride.profil')?.includes('\\"firstMove\\":true')), 'premier geste retenu dans la sauvegarde');
  await clean(page, 'session');

  // Fin de session : bilan en file, prochaine récompense en dernier.
  await page.evaluate(() => {
    window.__kevride.setBot(true);
    window.__kevride.setSpeed(30);
  });
  await waitScreen(page, 'results');
  await page.evaluate(() => {
    window.__kevride.setSpeed(1);
    window.__kevride.setBot(false);
  });
  const order = await page.locator('.results .reveal').evaluateAll((els) => els.map((e) => ({ i: Number(e.style.getPropertyValue('--i')), id: e.dataset.testid ?? '', delay: getComputedStyle(e).animationDelay })));
  check(order.length >= 5 && order.every((o, k) => o.i === k && o.delay === `${(k * 0.3).toFixed(1).replace(/\.0$/, '')}s`), `bilan : ${order.length} éléments en file, un toutes les 0,3 s`);
  check(order[order.length - 1].id === 'next-reward', 'bilan : la prochaine récompense arrive en dernier');
  check((await page.locator('[data-testid=result-title]').innerText()).trim().length > 0, 'bilan : un titre');
  check(/\d/.test(await page.locator('[data-testid=result-line]').innerText()), 'bilan : une phrase qui nomme la performance');
  await clean(page, 'bilan');
  await page.screenshot({ path: `${OUT}/grille_2_bilan.png` });
  await page.locator('[data-testid=again]').tap();
  await waitScreen(page, 'play', 5000);
  check(true, 'relance en un toucher');
  await page.waitForTimeout(300);
  check((await hand.count()) === 0, 'la main ne revient pas à la session suivante');

  // Au retour, l'accueil propose le spot suivant (briefing puis départ : 2 touchers).
  await page.reload();
  await waitScreen(page, 'title');
  await clean(page, 'accueil');
  await page.screenshot({ path: `${OUT}/grille_3_accueil.png` });
  check(/^SPOT \d/.test((await page.locator('[data-testid=start]').innerText()).trim().toUpperCase()), 'joueur connu : « Spot N »');
  await page.locator('[data-testid=start]').tap();
  await waitScreen(page, 'brief');
  await clean(page, 'briefing');
  await page.locator('[data-testid=go]').tap();
  await waitScreen(page, 'play');
  check(true, 'joueur connu : 2 touchers jusqu’au jeu');
  await page.waitForTimeout(400);
  check((await hand.count()) === 0, 'pas de main pour un joueur qui sait sauter');
  await ctx.close();
}

/** L'appli est en paysage : le bouton reste sous le pouce, et le bilan sans mouvement n'attend pas. */
async function landscape(browser) {
  for (const [w, h] of [
    [915, 412],
    [640, 360],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    await waitScreen(page, 'title');
    await mainButton(page, `téléphone couché ${w} × ${h}`);
    await clean(page, `accueil ${w} × ${h}`);
    if (w === 640) {
      await page.locator('[data-testid=start]').tap();
      await waitScreen(page, 'play');
      await page.locator('[data-testid=guide-hand]').waitFor({ state: 'visible', timeout: 5000 });
      await clean(page, 'session couchée avec la main');
      await page.screenshot({ path: `${OUT}/grille_4_paysage_main.png` });
      await page.evaluate(() => {
        window.__kevride.setBot(true);
        window.__kevride.setSpeed(30);
      });
      await waitScreen(page, 'results');
      await page.evaluate(() => window.__kevride.setSpeed(1));
      const delays = await page.locator('.results .reveal').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationDelay));
      check(delays.every((d) => d === '0s'), 'mouvement réduit : le bilan arrive sans délai');
      await clean(page, 'bilan couché');
      const again = await page.locator('[data-testid=again]').boundingBox();
      check(again.y + again.height <= h, '« Rejouer » visible sans faire défiler');
    }
    await ctx.close();
  }
}

let browser = null;
try {
  await startServer();
  browser = await chromium.launch(existsSync(LOCAL_CHROMIUM) && !process.env.CI ? { executablePath: LOCAL_CHROMIUM } : {});
  await phone(browser);
  await landscape(browser);
  check(errors.length === 0, `aucune erreur dans la page ${errors.join(' | ')}`);
  log('grille OK');
} catch (e) {
  console.error('[grille] ÉCHEC :', e.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
}

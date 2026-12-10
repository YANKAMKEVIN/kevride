/**
 * Parcours complet dans un vrai navigateur :
 * titre → spots → briefing → session jouée par le bot (temps accéléré) → résultats →
 * boutique (achat) → rechargement (sauvegarde) → réglages → carnet → deuxième spot →
 * clavier réel → téléphone tactile (joystick, boutons, pause).
 * Usage : npm run build && npm run e2e   (BASE_URL pour viser un autre serveur)
 */
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const OUT = 'e2e/out';
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.E2E_PORT ?? 4183);
const BASE = process.env.BASE_URL ?? `http://localhost:${PORT}/`;
const LOCAL_CHROMIUM = '/opt/pw-browsers/chromium';
let server = null;

const log = (...a) => console.log('[e2e]', ...a);
function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function startServer() {
  if (process.env.BASE_URL) return;
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      /* attente */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('serveur de prévisualisation injoignable');
}

const errors = [];
function watch(page, label) {
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${label}: ${m.text()}`);
  });
}
const waitScreen = (page, name, timeout = 90000) => page.waitForFunction((n) => document.body.dataset.screen === n, name, { timeout });
const click = (page, id) => page.locator(`[data-testid=${id}]`).first().click();
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const state = (page) => page.evaluate(() => window.__kevride.state());

async function playByBot(page, spot, label) {
  await click(page, 'play');
  await waitScreen(page, 'spots');
  await click(page, `spot-${spot}`);
  await waitScreen(page, 'brief');
  await shot(page, `${label}_brief`);
  await click(page, 'go');
  await waitScreen(page, 'play');
  await page.evaluate(() => window.__kevride.setBot(true));
  await page.waitForTimeout(5000);
  await shot(page, `${label}_session`);
  const mid = await state(page);
  check(mid.phase === 'play', `session pas lancée (${mid.phase})`);
  check(mid.time > 1, 'le temps ne s’écoule pas');
  await page.evaluate(() => window.__kevride.setSpeed(30));
  await waitScreen(page, 'results');
  await page.evaluate(() => {
    window.__kevride.setSpeed(1);
    window.__kevride.setBot(false);
  });
  const score = Number((await page.locator('[data-testid=final-score]').innerText()).replace(/\D/g, ''));
  check(score > 1000, `score trop faible : ${score}`);
  await shot(page, `${label}_resultats`);
  log(`${spot} : ${score} points`);
  return score;
}

async function desktop(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  watch(page, 'bureau');
  await page.goto(BASE);
  await waitScreen(page, 'title');
  await page.waitForTimeout(1500);
  await shot(page, '01_titre');
  const s0 = await state(page);
  check(s0.phase === 'attract', 'la démo du titre ne tourne pas');

  await playByBot(page, 'quai', '02_quai');
  const afterQuai = await state(page);
  check(afterQuai.cash > 0, 'aucune pièce gagnée');
  check(afterQuai.completed >= 3, `objectifs insuffisants : ${afterQuai.completed}`);

  // Boutique : achat d'une planche.
  await click(page, 'to-shop');
  await waitScreen(page, 'shop');
  await click(page, 'tab-boards');
  await click(page, 'buy-mouette');
  const msg = await page.locator('[data-testid=shop-msg]').innerText();
  check(/achetée/.test(msg), `achat raté : ${msg}`);
  await shot(page, '03_boutique');
  await click(page, 'tab-riders');
  await shot(page, '03b_riders');
  await click(page, 'tab-stats');
  await click(page, 'up-pop');
  await shot(page, '03c_entrainement');

  // Rechargement : la sauvegarde doit tout garder.
  const before = await state(page);
  await page.reload();
  await waitScreen(page, 'title');
  const after = await state(page);
  check(after.cash === before.cash, `pièces perdues au rechargement (${before.cash} → ${after.cash})`);
  check(after.completed === before.completed, 'objectifs perdus au rechargement');
  await click(page, 'shop');
  await click(page, 'tab-boards');
  check((await page.locator('[data-testid=pick-mouette]').count()) === 1, 'planche achetée absente après rechargement');
  await click(page, 'back');

  // Réglages persistants.
  await click(page, 'settings');
  await waitScreen(page, 'settings');
  await click(page, 'toggle-showFps');
  await shot(page, '04_reglages');
  await page.reload();
  await waitScreen(page, 'title');
  check(await page.evaluate(() => window.__kevride.app.settings.showFps === true), 'réglage non conservé');

  // Carnet de figures : les figures plaquées sont cochées.
  await click(page, 'tricks');
  await waitScreen(page, 'tricks');
  check((await page.locator('.trick.got').count()) > 5, 'carnet vide après une session');
  await shot(page, '05_carnet');
  await click(page, 'back');

  // Deuxième spot débloqué grâce aux étoiles.
  await playByBot(page, 'parking', '06_parking');

  // Clavier réel : un ollie à la barre d'espace.
  await click(page, 'to-spots');
  await click(page, 'spot-quai');
  await click(page, 'go');
  await waitScreen(page, 'play');
  await page.waitForFunction(() => window.__kevride.state().phase === 'play', null, { timeout: 10000 });
  await page.waitForTimeout(800);
  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__kevride.state().mode === 'air', null, { timeout: 3000 });
  await page.keyboard.down('KeyJ');
  await page.waitForTimeout(60);
  await page.keyboard.up('KeyJ');
  await page.waitForTimeout(200);
  await shot(page, '07_clavier_kickflip');
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-testid=pause]');
  await shot(page, '08_pause');
  await click(page, 'quit');
  await waitScreen(page, 'spots');
  await ctx.close();
}

async function mobile(browser) {
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const page = await ctx.newPage();
  watch(page, 'mobile');
  await page.goto(BASE);
  await waitScreen(page, 'title');
  await page.waitForTimeout(800);
  await shot(page, '10_mobile_titre');
  await page.locator('[data-testid=play]').tap();
  await waitScreen(page, 'spots');
  await shot(page, '11_mobile_spots');
  await page.locator('[data-testid=spot-quai]').tap();
  await page.locator('[data-testid=go]').tap();
  await waitScreen(page, 'play');
  await page.waitForFunction(() => window.__kevride.state().phase === 'play', null, { timeout: 10000 });
  check(await page.locator('[data-testid=btn-jump]').isVisible(), 'boutons tactiles invisibles');
  check(await page.locator('[data-testid=stick]').isVisible(), 'joystick invisible');
  await page.waitForTimeout(700);
  // Appui maintenu puis relâché sur SAUT : ollie.
  const jump = page.locator('[data-testid=btn-jump]');
  const box = await jump.boundingBox();
  await page.dispatchEvent('[data-testid=btn-jump]', 'pointerdown', { pointerId: 7, clientX: box.x + 20, clientY: box.y + 20, isPrimary: true });
  await page.waitForTimeout(250);
  await page.dispatchEvent('[data-testid=btn-jump]', 'pointerup', { pointerId: 7, clientX: box.x + 20, clientY: box.y + 20, isPrimary: true });
  await page.waitForFunction(() => window.__kevride.state().mode === 'air', null, { timeout: 3000 });
  await page.dispatchEvent('[data-testid=btn-grab]', 'pointerdown', { pointerId: 8 });
  await page.waitForTimeout(150);
  await shot(page, '12_mobile_grab');
  await page.dispatchEvent('[data-testid=btn-grab]', 'pointerup', { pointerId: 8 });
  // Joystick : pousser vers la droite.
  const st = await page.locator('[data-testid=stick]').boundingBox();
  const cx = st.x + st.width / 2;
  const cy = st.y + st.height / 2;
  await page.dispatchEvent('[data-testid=stick]', 'pointerdown', { pointerId: 9, clientX: cx, clientY: cy });
  await page.dispatchEvent('[data-testid=stick]', 'pointermove', { pointerId: 9, clientX: cx + st.width / 2, clientY: cy });
  check((await page.evaluate(() => window.__kevride.app.controls.touch.x)) > 0.5, 'joystick sans effet');
  await page.dispatchEvent('[data-testid=stick]', 'pointerup', { pointerId: 9 });
  await page.evaluate(() => window.__kevride.setBot(true));
  await page.waitForTimeout(4000);
  await shot(page, '13_mobile_session');
  // Le quai peint (1.6) : sous la margelle, le sol n'est plus une bande grise et unie.
  const quai = await page.evaluate(() => {
    const cv = document.getElementById('scene');
    const k = cv.width / cv.clientWidth;
    const shot = document.createElement('canvas');
    shot.width = cv.width;
    shot.height = cv.height;
    const g = shot.getContext('2d');
    g.drawImage(cv, 0, 0);
    const y0 = Math.round(cv.height * 0.8);
    const d = g.getImageData(Math.round(cv.width * 0.2), y0, Math.round(cv.width * 0.45), Math.round(cv.height * 0.08) || 1).data;
    let n = 0, sum = 0, sq = 0, warm = 0;
    for (let i = 0; i < d.length; i += 16) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      sum += l; sq += l * l; warm += d[i] - d[i + 2]; n++;
    }
    const mean = sum / n;
    return { k, spread: Math.sqrt(sq / n - mean * mean), warm: warm / n };
  });
  check(quai.spread > 6 && quai.warm > 8, `quai peint : dalles nuancées (écart ${quai.spread.toFixed(1)}) et pierre chaude (${quai.warm.toFixed(1)})`);
  log(`quai peint : écart ${quai.spread.toFixed(1)}, chaleur ${quai.warm.toFixed(1)}`);
  // Le combo qui claque : un tampon frappe l'écran quand le bot encaisse un combo.
  const stamped = await page.waitForSelector('[data-testid=stamp].on:not(.bail)', { timeout: 20000 }).then(() => true).catch(() => false);
  check(stamped, 'aucun tampon de combo pendant la session');
  await page.waitForTimeout(260);
  await shot(page, '13b_mobile_tampon');
  const words = (await state(page)).stamps;
  check(words.length > 0 && words.every((w) => / !$/.test(w)), `tampons : ${words.join(', ')}`);
  log(`tampons : ${words.join(', ')}`);
  // La jauge du spécial et le bouton pause ne se chevauchent pas, et la pause fait 44 px.
  const pb = await page.locator('[data-testid=pause-btn]').boundingBox();
  const gb = await page.locator('.special').boundingBox();
  const overlap = pb && gb && pb.x < gb.x + gb.width && gb.x < pb.x + pb.width && pb.y < gb.y + gb.height && gb.y < pb.y + pb.height;
  check(!overlap, 'le bouton pause chevauche la jauge du spécial');
  check(pb && pb.width >= 44 && pb.height >= 44, `bouton pause trop petit (${pb?.width} px)`);
  await page.locator('[data-testid=pause-btn]').tap();
  await page.waitForSelector('[data-testid=pause]');
  await page.locator('[data-testid=quit]').tap();
  await waitScreen(page, 'spots');

  // Portrait : l'interface reste utilisable.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await shot(page, '14_mobile_portrait_spots');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, 'défilement horizontal en portrait');
  await ctx.close();
}

let browser = null;
try {
  await startServer();
  browser = await chromium.launch(existsSync(LOCAL_CHROMIUM) && !process.env.CI ? { executablePath: LOCAL_CHROMIUM } : {});
  await desktop(browser);
  log('bureau OK');
  await mobile(browser);
  log('mobile OK');
  check(errors.length === 0, `erreurs console :\n${errors.join('\n')}`);
  log('parcours complet OK');
} catch (e) {
  console.error('[e2e] ÉCHEC :', e.message);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
}

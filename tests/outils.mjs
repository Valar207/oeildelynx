/* Outils communs aux tests (Playwright + Chromium du NAS). */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
// playwright-core de tests/node_modules (Mac, après npm install), sinon celui du NAS.
const require = createRequire(import.meta.url);
const { chromium, devices } = (() => {
  try { return require('playwright-core'); } catch { return createRequire('/volume1/Claude/_outils/wrangler/')('playwright-core'); }
})();
// Chromium du NAS s'il existe, sinon celui installé par « npm run installer-navigateur ».
const CHROMIUM = process.env.CHROMIUM || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
export { assert };
export const RACINE = path.resolve(import.meta.dirname, '..');
export const URL_SITE = (process.env.URL || 'http://127.0.0.1:8801').replace(/\/$/, '');

/* Charge config.js et le catalogue comme le ferait le navigateur, sans navigateur */
export function charger() {
  const window = {};
  vm.runInNewContext(['data/catalogue.js', 'assets/js/config.js'].map(f => fs.readFileSync(path.join(RACINE, f), 'utf8')).join('\n'), { window });
  return window;
}

let nav;
export const ouvrirNavigateur = async () => { nav = await chromium.launch({ executablePath: CHROMIUM, args: CHROMIUM ? ['--no-sandbox'] : [] }); };
export const fermerNavigateur = () => nav.close();
/* attente : élément à attendre avant de rendre la page (celui des pages publiques par défaut) */
export async function site(mobile, h = 'index.html', attente = '.project-filter') {
  const { defaultBrowserType, ...iphone } = devices['iPhone 13'];
  const ctx = await nav.newContext(mobile ? iphone : { viewport: { width: 1366, height: 860 } });
  const p = await ctx.newPage();
  p.mobile = mobile; p.erreurs = [];
  p.setDefaultTimeout(15000);
  p.on('pageerror', e => p.erreurs.push(String(e)));
  p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(URL_SITE) && !r.url().includes('favicon')) p.erreurs.push(`${r.status()} ${r.url()}`); });
  await p.goto(`${URL_SITE}/${h}`, { waitUntil: 'load' }); await p.locator(attente).first().waitFor(); await p.waitForTimeout(300);
  return p;
}
/* Toucher sur téléphone, clic sur ordinateur */
export async function toucher(p, s) { const l = (typeof s === 'string' ? p.locator(s) : s).first(); await (p.mobile ? l.tap() : l.click()); await p.waitForTimeout(400); }
export async function sansDeborder(p, ou) { const [a, b] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(a <= b + 1, `${ou} déborde en largeur (${a} px pour ${b})`); }
/* Fin de test : aucune erreur JavaScript ni fichier manquant */
export async function fin(p) { assert.deepEqual(p.erreurs, []); await p.context().close(); }

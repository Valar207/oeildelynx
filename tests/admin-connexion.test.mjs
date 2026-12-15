/* Administration : connexion par identifiant et mot de passe, relais GitHub par Cloudflare (functions/).
   En local : compte de test et faux GitHub (tests/faux-github.mjs). En ligne : vérifications sans se connecter. */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { assert, RACINE, URL_SITE, charger, ouvrirNavigateur, fermerNavigateur, site, toucher, sansDeborder, fin } from './outils.mjs';

const LIGNE = !!process.env.URL;
const FAUX_GITHUB = 'http://127.0.0.1:8802';
const COMPTE = { identifiant: 'Testeur', motdepasse: 'motdepasse-test' };
const api = (chemin, options = {}) => fetch(`${URL_SITE}${chemin}`, { redirect: 'manual', ...options });
const connexion = (corps) => api('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });

test('le dépôt autorisé côté serveur est celui de config.js', () => {
  const serveur = fs.readFileSync(path.join(RACINE, 'functions/_lib/admin.js'), 'utf8').match(/export const DEPOT = '([^']+)'/)[1];
  assert.equal(serveur, charger().oeilConfig.admin.depot);
});

test('sans session, le relais GitHub refuse tout', async () => {
  for (const [methode, chemin] of [['GET', 'git/ref/heads/main'], ['PATCH', 'git/refs/heads/main'], ['POST', 'git/blobs']]) {
    const r = await api(`/api/github/${chemin}`, { method: methode, body: methode === 'GET' ? undefined : '{}' });
    assert.equal(r.status, 401, `${methode} ${chemin}`);
  }
});

test('l’état de session répond, et une session inventée est refusée', async () => {
  const r = await api('/api/session', { headers: { Cookie: 'oeil_admin=9999999999.faux' } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).connecte, false);
});

if (!LIGNE) {
  test('mauvais identifiant ou mot de passe : refusé, sans cookie', async () => {
    for (const corps of [{ ...COMPTE, motdepasse: 'faux' }, { ...COMPTE, identifiant: 'Autre' }, {}]) {
      const r = await connexion(corps);
      assert.equal(r.status, 401);
      assert.equal(r.headers.get('set-cookie'), null);
    }
  });

  test('bons identifiants : cookie protégé, relais limité aux opérations Git du dépôt', async () => {
    const r = await connexion(COMPTE);
    assert.equal(r.status, 200);
    const cookie = r.headers.get('set-cookie');
    for (const attribut of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api']) assert.ok(cookie.includes(attribut), `cookie sans ${attribut}`);
    const entetes = { Cookie: cookie.split(';')[0] };
    assert.equal((await (await api('/api/session', { headers: entetes })).json()).connecte, true);
    const ref = await api('/api/github/git/ref/heads/main', { headers: entetes });
    assert.equal(ref.status, 200);
    assert.equal((await ref.json()).object.sha, 'commit0');
    for (const chemin of ['contents/index.html', 'collaborators', 'git/blobs/..%2f..%2f..%2fuser']) {
      assert.equal((await api(`/api/github/${chemin}`, { headers: entetes })).status, 403, chemin);
    }
    assert.equal((await api('/api/github/git/refs/heads/main', { method: 'DELETE', headers: entetes })).status, 403, 'DELETE');
    const journal = await (await fetch(`${FAUX_GITHUB}/__journal`)).json();
    assert.ok(journal.length > 0 && journal.every((j) => j.autorisation === 'Bearer jeton-de-test'), 'le jeton gardé par Cloudflare doit être envoyé');
    assert.ok(journal.every((j) => j.url.startsWith('/repos/Valar207/oeildelynx/git/')), 'requête hors du dépôt');
  });
}

before(ouvrirNavigateur);
after(fermerNavigateur);

for (const mobile of [false, true]) {
  const ecran = mobile ? 'iPhone' : 'ordinateur';
  test(`${ecran} : page Administration, formulaire identifiant et mot de passe`, async () => {
    const p = await site(mobile, 'admin.html', '#identifiant');
    assert.equal(await p.locator('#jeton').count(), 0, 'il reste un champ « jeton »');
    assert.equal(await p.locator('#motdepasse').getAttribute('type'), 'password');
    await sansDeborder(p, 'connexion admin');
    if (!LIGNE) {
      await p.fill('#identifiant', COMPTE.identifiant);
      await p.fill('#motdepasse', 'faux');
      await toucher(p, '.connexion button[type=submit]');
      await p.locator('.notice.erreur', { hasText: 'incorrect' }).waitFor();
      await p.fill('#identifiant', COMPTE.identifiant);
      await p.fill('#motdepasse', COMPTE.motdepasse);
      await toucher(p, '.connexion button[type=submit]');
      await p.locator('.liste .ligne').first().waitFor();
      assert.equal(await p.locator('.liste .ligne').count(), charger().oeilCatalogue.length);
      await sansDeborder(p, 'liste admin');
      await p.reload();
      await p.locator('.liste .ligne').first().waitFor(); // la session tient après rechargement
      await toucher(p, 'button:text("Se déconnecter")');
      await p.locator('#identifiant').waitFor();
      await p.reload();
      await p.locator('#identifiant').waitFor(); // et la déconnexion aussi
      // Les erreurs 401 attendues (mauvais mot de passe) ne sont pas des erreurs de la page.
      p.erreurs = p.erreurs.filter((e) => !/^401 .*\/api\/session$/.test(e));
    }
    await fin(p);
  });
}

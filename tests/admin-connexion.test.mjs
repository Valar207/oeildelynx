/* Administration : connexion par identifiant et mot de passe, relais GitHub par Cloudflare (functions/).
   En local : compte de test et faux GitHub (tests/faux-github.mjs). En ligne : vérifications sans se connecter. */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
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

/* Image PNG unie, fabriquée sans dépendance (largeur × hauteur en pixels) */
function png(largeur, hauteur) {
  const bloc = (type, data) => { const x = Buffer.concat([Buffer.from(type), data]), b = Buffer.alloc(8 + x.length); b.writeUInt32BE(data.length); x.copy(b, 4); b.writeUInt32BE(zlib.crc32(x), 4 + x.length); return b; };
  const tete = Buffer.alloc(13); tete.writeUInt32BE(largeur); tete.writeUInt32BE(hauteur, 4); tete[8] = 8; tete[9] = 2;
  const ligne = Buffer.concat([Buffer.from([0]), Buffer.alloc(largeur * 3, 120)]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', tete), bloc('IDAT', zlib.deflateSync(Buffer.concat(Array(hauteur).fill(ligne)))), bloc('IEND', Buffer.alloc(0))]);
}

if (!LIGNE) {
  test('publication d’une photo : seule la version web (2560 px max) est envoyée, pas l’original', async () => {
    const p = await site(false, 'admin.html', '#identifiant');
    await p.fill('#identifiant', COMPTE.identifiant);
    await p.fill('#motdepasse', COMPTE.motdepasse);
    await toucher(p, '.connexion button[type=submit]');
    await p.locator('.liste .ligne').first().waitFor();
    const avant = (await (await fetch(`${FAUX_GITHUB}/__journal`)).json()).length;
    await toucher(p, '.liste .ligne button:text("Modifier")');
    await p.locator('input[type=file]').setInputFiles({ name: 'Grande photo.png', mimeType: 'image/png', buffer: png(4000, 3000) });
    await p.locator('#publier:not([disabled])').waitFor();
    await toucher(p, '#publier');
    await p.locator('#notice', { hasText: /Publié|Échec/ }).waitFor({ timeout: 30000 });
    assert.match(await p.locator('#notice').innerText(), /Publié/);
    const ecritures = (await (await fetch(`${FAUX_GITHUB}/__journal`)).json()).slice(avant).filter((j) => j.methode !== 'GET');
    const blobs = ecritures.filter((j) => j.url.endsWith('/git/blobs'));
    assert.equal(blobs.length, 1, 'une seule image envoyée (la version web)');
    const arbre = ecritures.find((j) => j.url.endsWith('/git/trees')).chemins;
    const photos = arbre.filter((c) => c.startsWith('photos/'));
    assert.equal(photos.length, 1);
    assert.match(photos[0], /^photos\/[^/]+\/web\/Grande-photo\.jpg$/, 'la photo doit aller dans web/, en JPEG');
    assert.ok(arbre.includes('data/catalogue.js'));
    await fin(p);
  });
}

if (!LIGNE) {
  const connecter = async (mobile) => {
    const p = await site(mobile, 'admin.html', '#identifiant');
    await p.fill('#identifiant', COMPTE.identifiant);
    await p.fill('#motdepasse', COMPTE.motdepasse);
    await toucher(p, '.connexion button[type=submit]');
    await p.locator('.liste .ligne').first().waitFor();
    return p;
  };

  for (const mobile of [false, true]) {
    const ecran = mobile ? 'iPhone' : 'ordinateur';

    test(`${ecran} : fiche existante, champs remplis selon les règles et rien de modifié à l’ouverture`, async () => {
      const p = await connecter(mobile);
      await p.fill('input[type=search]', 'carmignac-sea-pop-sun');
      await toucher(p, '.liste .ligne button:text("Modifier")');
      await p.locator('.informations').waitFor();
      assert.equal(await p.locator('label:has(> span:text("Texte libre"))').count(), 0, 'plus de champ « Texte libre »');
      assert.deepEqual(await p.locator('.techniques-choisies li > span').allInnerTexts(), ['Transfert à sec', 'Peinture au pochoir', 'Lettrage adhésif']);
      assert.equal(await p.locator('.informations input').nth(1).inputValue(), 'Dieter Buchhart et Anna Karina Hofbauer');
      assert.equal(await p.locator('#publier').isDisabled(), true, 'ouvrir une fiche ne la modifie pas');
      // Bug : « null » s'affichait en texte sous les techniques (valeur vide écrite telle quelle).
      assert.doesNotMatch(await p.locator('#admin').innerText(), /\bnull\b/, 'le mot « null » apparaît dans la fiche');
      // Bug : sur iPhone, le bloc « Informations affichées sur la fiche » dépassait de la carte.
      const debordent = await p.evaluate(() => {
        const carte = document.querySelector('.carte').getBoundingClientRect();
        return [...document.querySelectorAll('.carte input, .carte select, .carte button, .techniques-choisies li')]
          .filter((e) => e.getBoundingClientRect().right > carte.right + 1).length;
      });
      assert.equal(debordent, 0, 'des champs dépassent de la fiche');
      // Le libellé « Technique(s) » n'est pas un <label> : le toucher ne doit pas déplacer une technique.
      await toucher(p, '[role="group"][aria-label="Technique(s)"] > span');
      assert.deepEqual(await p.locator('.techniques-choisies li > span').allInnerTexts(), ['Transfert à sec', 'Peinture au pochoir', 'Lettrage adhésif']);
      assert.equal(await p.locator('#publier').isDisabled(), true, 'toucher le libellé a modifié la fiche');
      await sansDeborder(p, 'fiche admin');
      await fin(p);
    });

    test(`${ecran} : nouvelle fiche, techniques par menu, crédit en ©, lignes normalisées à la publication`, async () => {
      const p = await connecter(mobile);
      const annee = new Date().getFullYear();
      const avant = (await (await fetch(`${FAUX_GITHUB}/__journal`)).json()).length;
      await toucher(p, 'button:text("Nouvelle fiche")');
      await p.locator('.informations').waitFor();
      assert.equal(await p.locator('label:has(> span:text("Texte libre"))').count(), 0, 'plus de champ « Texte libre »');
      const photos = p.locator('input[type=file]');
      assert.equal(await photos.isDisabled(), true, 'photos : il faut d’abord un identifiant');
      await p.locator('label:has(> span:text("Sous-titre")) input').fill('Essai des champs');
      assert.equal(await photos.isDisabled(), false, 'l’identifiant se remplit d’après le sous-titre et active l’envoi de photos');
      const menu = p.locator('select[aria-label="Ajouter une technique"]');
      // Choisies dans le désordre : elles se rangent dans l'ordre du menu (Sérigraphie avant Papier peint).
      await menu.selectOption('Papier peint');
      await menu.selectOption('Sérigraphie');
      assert.deepEqual(await p.locator('.techniques-choisies li > span').allInnerTexts(), ['Sérigraphie', 'Papier peint'], 'ordre du menu non respecté');
      await menu.selectOption('__nouvelle__');
      await p.locator('input[aria-label="Nouvelle technique"]').fill('technique inédite - Autre inédite');
      await p.keyboard.press('Enter');
      assert.deepEqual(await p.locator('.techniques-choisies li > span').allInnerTexts(), ['Sérigraphie', 'Papier peint', 'Technique inédite', 'Autre inédite']);
      assert.equal(await menu.locator('option', { hasText: 'Sérigraphie' }).count(), 0, 'une technique choisie n’est plus proposée');
      await p.locator('label:has(> span:text("Commissariat")) input').fill('Anne Dupont et Paul Martin. ');
      const credit = p.locator('label:has(> span:text("Crédit photographique")) input');
      await credit.fill('© Jane Doe');
      await credit.blur();
      assert.equal(await credit.inputValue(), '©Jane Doe');
      // Exemples en gris dans les champs, plus de mention « Texte libre », plus de note de publication.
      assert.equal(await p.locator('label:has(> span:text("Scénographie")) input').getAttribute('placeholder'), 'ex. Atelier Martin');
      assert.doesNotMatch(await p.locator('#admin').innerText(), /Texte libre/);
      assert.equal(await p.locator('#message').count(), 0, 'le champ « Note sur cette publication » est encore là');
      await toucher(p, 'button:text("Modifier le menu")');
      const menuReglages = p.locator('.techniques-choisies li > span');
      assert.deepEqual((await menuReglages.allInnerTexts()).slice(-2), ['Technique inédite', 'Autre inédite'], 'une technique ajoutée rejoint le menu');
      await toucher(p, 'button[aria-label="Supprimer Autre inédite du menu"]');
      assert.equal(await p.locator('.techniques-choisies li > span:text("Autre inédite")').count(), 0, 'supprimée du menu');
      await toucher(p, '#publier');
      await p.locator('#notice', { hasText: /Publié|Échec|impossible/ }).waitFor({ timeout: 30000 });
      assert.match(await p.locator('#notice').innerText(), /Publié/);
      const ecritures = (await (await fetch(`${FAUX_GITHUB}/__journal`)).json()).slice(avant).filter((j) => j.methode === 'POST' && j.contenus?.['data/catalogue.js']);
      const config = ecritures[0].contenus['assets/js/config.js'];
      assert.ok(config.includes("'Technique inédite'") && !config.includes('Autre inédite'), 'config.js : menu des techniques mis à jour');
      const fiche = JSON.parse(ecritures[0].contenus['data/catalogue.js'].match(/window\.oeilCatalogue\s*=\s*(\[[\s\S]*\])\s*;/)[1]).find((f) => f.key === `${annee}-essai-des-champs`);
      assert.deepEqual(fiche.details, [
        String(annee),
        'Technique(s) : Sérigraphie - Papier peint - Technique inédite - Autre inédite',
        'Commissariat : Anne Dupont et Paul Martin',
        'Crédit photographique : ©Jane Doe'
      ]);
      await fin(p);
    });
  }
}

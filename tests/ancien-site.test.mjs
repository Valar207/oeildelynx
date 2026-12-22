/* Copie de l'ancien site (bouton « Ancien site », data/ancien-site.js) :
   grille de l'ancien accueil, fiche avec diaporama, liens internes, retour arrière, anciennes adresses ?portfolio=. */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { assert, RACINE, charger, ouvrirNavigateur, fermerNavigateur, site, toucher, sansDeborder, fin } from './outils.mjs';

const { oeilConfig: { ancienSite } } = charger();
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(RACINE, 'data/ancien-site.js'), 'utf8'), { window });
const projets = window.oeilAncienSite;

test('données : chaque projet a un titre, une vignette et des photos présentes dans le dépôt (< 25 Mo)', () => {
  assert.ok(projets.length > 100, `seulement ${projets.length} projets`);
  assert.equal(new Set(projets.map((p) => p.slug)).size, projets.length, 'slug en double');
  for (const p of projets) {
    assert.ok(p.titre && p.photos.length, `${p.slug} : titre ou photos manquants`);
    for (const fichier of [p.vignette, ...p.photos]) {
      const taille = fs.statSync(path.join(RACINE, fichier)).size;
      assert.ok(taille > 0 && taille < 25e6, `${fichier} : ${taille} octets`);
      assert.match(fichier, /^ancien-site\/photos\/[^/]+\/[a-z0-9.-]+$/, `${fichier} : nom non ASCII`);
    }
  }
  const textes = projets.flatMap((p) => p.texte.flat().map((l) => (typeof l === 'string' ? l : l.texte))).join(' ');
  for (const retire of ['Plan', 'Contact']) assert.ok(!projets.some((p) => p.titre === retire), `la page « ${retire} » ne doit pas être reprise`);
  assert.ok(textes.length > 1000);
});

before(ouvrirNavigateur);
after(fermerNavigateur);

for (const mobile of [false, true]) {
  const ecran = mobile ? 'iPhone' : 'ordinateur';

  test(`${ecran} : « ${ancienSite.bouton} » après les années, grille de l'ancien accueil à la place des projets`, async () => {
    const p = await site(mobile);
    const boutons = await p.locator('.project-filters .project-filter').allTextContents();
    assert.equal(boutons.at(-1), ancienSite.bouton);
    await toucher(p, '.project-filter[data-year="ancien"]');
    assert.equal(await p.locator('.feature-grid').isVisible(), false, 'la grille du nouveau site reste visible');
    assert.equal(await p.locator('#ancien-site .ancien-vignette').count(), projets.length);
    assert.equal(await p.locator('#ancien-site .ancien-vignette h2').first().textContent(), projets[0].titre);
    assert.ok(p.url().endsWith('index.html?ancien'), p.url());
    const hauteur = await p.locator('.project-filter[data-year="ancien"]').evaluate((b) => b.getBoundingClientRect().height);
    assert.ok(hauteur < 50, `« ${ancienSite.bouton} » passe à la ligne (${hauteur} px)`);
    await sansDeborder(p, 'ancien site');
    // Une année ramène le nouveau site
    await toucher(p, '.project-filter[data-year="2025"]');
    assert.equal(await p.locator('#ancien-site').isVisible(), false);
    assert.ok(await p.locator('.feature-card:not([hidden])').count() > 0);
    await fin(p);
  });

  test(`${ecran} : fiche de l'ancien site, diaporama, bouton « Ancien site » qui ramène à l'accueil, retour arrière`, async () => {
    const p = await site(mobile, 'index.html?ancien');
    const calder = projets.find((x) => x.slug === 'calder');
    await toucher(p, p.locator('#ancien-site .ancien-vignette h2 a', { hasText: 'Calder' }));
    assert.ok(p.url().endsWith('index.html?ancien=calder'), p.url());
    assert.equal(await p.locator('.ancien-texte h2').textContent(), 'Calder');
    assert.ok((await p.locator('.ancien-texte').innerText()).includes('Centre Pompidou'));
    assert.equal(await p.locator('.ancien-scene img').count(), calder.photos.length);
    await p.waitForFunction(() => document.querySelector('.ancien-scene img.active')?.complete);
    assert.equal(await p.locator('.ancien-scene img.active').getAttribute('src'), calder.photos[0]);
    await toucher(p, '.ancien-scene');
    assert.equal(await p.locator('.ancien-scene img.active').getAttribute('src'), calder.photos[1]);
    await toucher(p, `.ancien-numeros button >> nth=${calder.photos.length - 1}`);
    assert.equal(await p.locator('.ancien-scene img.active').getAttribute('src'), calder.photos.at(-1));
    assert.equal(await p.locator('#ancien-site .ancien-vignette').count(), 0, 'plus de « Recent works » sous la fiche');
    assert.equal(await p.getByText('Recent works').count(), 0);
    await sansDeborder(p, 'fiche ancien site');
    // Le bouton « Ancien site » ramène à l'accueil de l'ancien site
    await toucher(p, '.project-filter[data-year="ancien"]');
    assert.equal(await p.locator('#ancien-site').getAttribute('data-vue'), 'accueil');
    assert.ok(p.url().endsWith('index.html?ancien'), p.url());
    assert.equal(await p.locator('#ancien-site .ancien-vignette').count(), projets.length);
    // Retour arrière du navigateur : la fiche, puis l'accueil de l'ancien site
    await p.goBack(); await p.waitForTimeout(300);
    assert.equal(await p.locator('.ancien-texte h2').textContent(), 'Calder');
    await p.goBack(); await p.waitForTimeout(300);
    assert.equal(await p.locator('#ancien-site').getAttribute('data-vue'), 'accueil');
    await fin(p);
  });

  test(`${ecran} : anciennes adresses ?portfolio= et bouton depuis une fiche projet`, async () => {
    const p = await site(mobile, 'index.html?portfolio=matisse');
    assert.equal(await p.locator('.ancien-texte h2').textContent(), 'Matisse');
    const liens = projets.find((x) => x.slug === 'matisse').texte.flat().filter((l) => l.lien).map((l) => l.lien);
    assert.ok(liens.length, 'Matisse : lien vers l’éditeur attendu');
    assert.deepEqual(await p.locator('.ancien-texte a[target="_blank"]').evaluateAll((a) => a.map((x) => x.getAttribute('href'))), Array.from(liens));
    assert.equal(await p.locator('.project-filter[data-year="ancien"]').getAttribute('aria-pressed'), 'true');
    await fin(p);
    const f = await site(mobile, 'project.html?project=2026-cnsad-romainville');
    const lien = f.locator('.project-filter', { hasText: ancienSite.bouton });
    assert.equal(await lien.getAttribute('href'), 'index.html?ancien');
    await toucher(f, lien);
    await f.locator('#ancien-site .ancien-vignette').first().waitFor();
    // Fondu de navigation abandonné par Chromium de test (voir « Pièges » d'AGENTS.md)
    f.erreurs = f.erreurs.filter((e) => !e.includes('ViewTransition opt-in disabled'));
    await fin(f);
  });
}

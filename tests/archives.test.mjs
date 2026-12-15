/* Archives : seules les années >= oeilConfig.premiereAnneeRecente ont leur bouton, le reste va dans « Archives ». */
import { test, before, after } from 'node:test';
import { assert, charger, ouvrirNavigateur, fermerNavigateur, site, toucher, sansDeborder, fin } from './outils.mjs';

const w = charger();
const SEUIL = w.oeilConfig.premiereAnneeRecente;
const annees = [...new Set(w.oeilCatalogue.map(p => p.year).filter(Boolean))].sort((a, b) => b - a);
const recentes = annees.filter(a => a >= SEUIL).map(String);
const nbArchives = w.oeilCatalogue.filter(p => w.oeilEstArchive(p.year)).length;
const premier = cond => w.oeilCatalogue.find(p => cond(p.year)).key;

test('oeilEstArchive suit le seuil unique de config.js', () => {
  assert.equal(SEUIL, 2024);
  assert.equal(w.oeilEstArchive(2023), true);
  assert.equal(w.oeilEstArchive('2024'), false);
  assert.equal(w.oeilEstArchive(2026), false);
  assert.equal(w.oeilEstArchive(undefined), true);
});

before(ouvrirNavigateur);
after(fermerNavigateur);

for (const mobile of [false, true]) {
  const ecran = mobile ? 'iPhone' : 'ordinateur';

  test(`${ecran} : accueil, boutons d'années puis Archives`, async () => {
    const p = await site(mobile);
    const libelles = await p.locator('.project-filter').allInnerTexts();
    assert.deepEqual(libelles.map(t => t.trim()), [...recentes, 'Archives']);
    await toucher(p, '.project-filter[data-year="archive"]');
    const visibles = p.locator('.feature-card:not([hidden])');
    assert.equal(await visibles.count(), nbArchives);
    const anneesVisibles = await visibles.evaluateAll(c => c.map(x => x.dataset.year));
    assert.ok(anneesVisibles.every(a => w.oeilEstArchive(a)), 'une carte récente apparaît dans les archives');
    await toucher(p, `.project-filter[data-year="${SEUIL}"]`);
    assert.equal(await visibles.count(), w.oeilCatalogue.filter(x => x.year === SEUIL).length);
    await sansDeborder(p, 'accueil');
    await fin(p);
  });

  test(`${ecran} : fiche d'un projet archivé`, async () => {
    const p = await site(mobile, `project.html?project=${premier(a => a < SEUIL)}`);
    assert.equal((await p.locator('.project-filter[aria-current="page"]').innerText()).trim(), 'Archives');
    const date = p.locator('.project-date');
    if (await date.count()) assert.match(await date.first().getAttribute('href'), /year=archive$/);
    await sansDeborder(p, 'fiche archivée');
    await fin(p);
  });

  test(`${ecran} : fiche d'un projet ${SEUIL}`, async () => {
    const p = await site(mobile, `project.html?project=${premier(a => a === SEUIL)}`);
    assert.equal((await p.locator('.project-filter[aria-current="page"]').innerText()).trim(), String(SEUIL));
    await fin(p);
  });
}

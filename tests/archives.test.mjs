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
    assert.deepEqual(libelles.map(t => t.trim()), [...recentes, 'Archives', w.oeilConfig.ancienSite.bouton]);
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

  // Bug « page fantôme » : au clic sur le logo, l'ancien bandeau d'accueil s'affichait le temps que index.js s'exécute ; il est désormais retiré du HTML.
  test(`${ecran} : accueil sans page fantôme avant le script (clic sur le logo)`, async () => {
    const p = await site(mobile);
    // index.js bloqué : la page reste dans l'état où le visiteur la voit avant que le script ne s'exécute.
    await p.route('**/assets/js/index.js', r => r.abort());
    await Promise.all([p.waitForEvent('load'), toucher(p, '.brand')]);
    assert.equal(await p.locator('.hero, [data-panel="accueil"]').count(), 0, 'l’ancien bandeau d’accueil est encore dans la page');
    assert.doesNotMatch(await p.content(), /Le regard qui donne vie/, 'le texte de l’ancien bandeau est encore dans la page');
    assert.equal(await p.locator('[data-panel="references"]').isVisible(), true, 'les projets ne sont pas affichés d’emblée');
    // Ignorés : index.js bloqué exprès, et le fondu entre pages (@view-transition) que Chromium de test abandonne déjà avant ce correctif.
    p.erreurs = p.erreurs.filter(e => !e.includes('index.js') && !e.includes('ViewTransition opt-in disabled'));
    await fin(p);
  });

  for (const page of ['index.html', `project.html?project=${premier(a => a === SEUIL)}`]) {
    test(`${ecran}, ${page.split('?')[0]} : boutons et croix centrés sur la même ligne, pied de page`, async () => {
      const p = await site(mobile, page);
      const milieux = await p.evaluate(() => [...document.querySelectorAll('.project-filter, .project-filter-reset span')].map((b) => {
        const r = b.getBoundingClientRect();
        return [b.textContent.trim(), (r.top + r.bottom) / 2];
      }));
      const ref = milieux[0][1];
      for (const [nom, y] of milieux) assert.ok(Math.abs(y - ref) <= 1, `« ${nom} » décalé de ${(y - ref).toFixed(1)} px`);
      assert.equal((await p.locator('footer').innerText()).replace(/\s+/g, ' ').trim(), '© Oeil de Lynx depuis 1997');
      await fin(p);
    });
  }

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

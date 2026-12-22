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

  test(`${ecran} : la croix × revient à la page précédente, jamais à l'accueil d'office`, async () => {
    const p = await site(mobile);
    const visibles = p.locator('.feature-card:not([hidden])');
    const tout = await visibles.count();
    const annee = (y) => w.oeilCatalogue.filter((x) => String(x.year) === y).length;
    await toucher(p, '.project-filter[data-year="2025"]');
    await toucher(p, '.project-filter[data-year="2024"]');
    assert.equal(await visibles.count(), annee('2024'));
    // × : retour au filtre 2025, puis à l'accueil sans filtre
    await toucher(p, '.project-filter-reset');
    assert.match(p.url(), /\/(index\.html)?\?year=2025$/);
    assert.equal(await visibles.count(), annee('2025'));
    assert.equal(await p.locator('.project-filter[data-year="2025"]').getAttribute('aria-pressed'), 'true');
    await toucher(p, '.project-filter-reset');
    assert.equal(await visibles.count(), tout);
    // Plus de page précédente sur le site : la croix reste sur l'accueil
    await toucher(p, '.project-filter-reset');
    assert.ok(p.url().startsWith(`${new URL(p.url()).origin}/`) && !p.url().includes('project.html'), p.url());
    assert.equal(await visibles.count(), tout);
    // Fiche ouverte depuis le filtre 2025 : × ramène à ce filtre, pas à l'accueil complet
    await toucher(p, '.project-filter[data-year="2025"]');
    await Promise.all([p.waitForURL(/\/project(\.html)?\?/), toucher(p, visibles.first())]);
    await p.locator('.project-filter-reset').waitFor();
    await Promise.all([p.waitForURL(/\/(index\.html)?\?year=2025$/), toucher(p, '.project-filter-reset')]);
    await visibles.first().waitFor();
    assert.equal(await visibles.count(), annee('2025'));
    p.erreurs = p.erreurs.filter((e) => !e.includes('ViewTransition opt-in disabled'));
    await fin(p);
  });

  test(`${ecran} : fiche ouverte directement, × mène à l'accueil ; onglets réduits`, async () => {
    const p = await site(mobile, `project.html?project=${premier((a) => a === SEUIL)}`);
    await Promise.all([p.waitForURL(/\/(index\.html)?$/), toucher(p, '.project-filter-reset')]);
    await p.locator('.feature-card').first().waitFor();
    const taille = await p.locator('.nav-tab').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    assert.ok(taille <= (mobile ? 13 : 15.5), `onglets À propos / Contact trop grands (${taille} px)`);
    p.erreurs = p.erreurs.filter((e) => !e.includes('ViewTransition opt-in disabled'));
    await fin(p);
  });

  for (const [croix, sel] of [['croix des années', '.project-filter-reset span'], ['croix du logo', '.brand-cross']]) {
    test(`${ecran} : la ${croix} tourne sur place (ne monte pas en tournant)`, async () => {
      const p = await site(mobile);
      await p.addStyleTag({ content: '*{transition:none!important}' });
      const el = p.locator(sel);
      await el.scrollIntoViewIfNeeded(); // sur iPhone, la croix est au bout de la barre qui défile
      const boite = await el.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x - 12, y: r.y - 12, width: r.width + 24, height: r.height + 24 }; });
      const centres = [];
      for (const deg of [0, 180]) {
        await el.evaluate((e, d) => { e.style.transform = `rotate(${d}deg)`; }, deg);
        const png = await p.screenshot({ clip: boite, scale: 'device' });
        // centre vertical des pixels orange de la croix, en px CSS
        centres.push(await p.evaluate(async ([b64, h]) => {
          const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
          const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, img.width, img.height).data; let y0 = Infinity, y1 = -1;
          for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
            const i = (y * img.width + x) * 4;
            if (d[i] > 200 && d[i + 1] > 110 && d[i + 1] < 190 && d[i + 2] < 120) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          }
          return ((y0 + y1) / 2) * (h / img.height);
        }, [png.toString('base64'), boite.height]));
      }
      const ecart = Math.abs(centres[1] - centres[0]);
      assert.ok(ecart <= 0.5, `la ${croix} se déplace de ${ecart.toFixed(2)} px en tournant`);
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

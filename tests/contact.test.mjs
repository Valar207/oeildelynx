/* Bloc Contact : coordonnées (config.js) à gauche, formulaire Web3Forms à droite (dessous sur téléphone), sans carte ni titre.
   Aucun e-mail réel n'est envoyé : toute requête vers Web3Forms est interceptée. */
import { test, before, after } from 'node:test';
import { assert, charger, ouvrirNavigateur, fermerNavigateur, site, toucher, sansDeborder, fin } from './outils.mjs';

const { oeilConfig: { contact, formulaire } } = charger();
const PAGES = [
  ['accueil', 'index.html', '[data-tab="contact"]', '#contact'],
  ['fiche projet', 'project.html?project=2026-cnsad-romainville', '#contact-tab', '#contact-panel']
];

/* Intercepte Web3Forms ; reponse = null pour compter seulement les envois */
/* cle : clé injectée à la place de celle de config.js ('' = pas de clé) */
async function simulerEnvoi(p, reponse, cle = 'cle-de-test') {
  const envois = [];
  await p.route('**/api.web3forms.com/**', async (route) => {
    envois.push(route.request().postDataBuffer().toString());
    await route.fulfill({ status: reponse.ok ? 200 : 400, contentType: 'application/json', body: JSON.stringify({ success: reponse.ok, message: 'test' }) });
  });
  {
    await p.route('**/assets/js/config.js', async (route) => {
      const r = await route.fetch();
      await route.fulfill({ response: r, body: (await r.text()).replace(/cle: '[^']*'/, `cle: '${cle}'`) });
    });
  }
  return envois;
}
async function ouvrirContact(mobile, url, onglet) {
  const p = await site(mobile, url);
  await toucher(p, onglet);
  await p.waitForTimeout(400);
  return p;
}
async function remplir(p, bloc) {
  await p.fill(`${bloc} [name=name]`, 'Test Automatique');
  await p.fill(`${bloc} [name=email]`, 'test@example.com');
  await p.fill(`${bloc} [name=message]`, 'Message de test');
}

before(ouvrirNavigateur);
after(fermerNavigateur);

for (const mobile of [false, true]) {
  const ecran = mobile ? 'iPhone' : 'ordinateur';
  for (const [nom, url, onglet, bloc] of PAGES) {
    test(`${ecran}, ${nom} : coordonnées à gauche, formulaire à droite, sans carte ni titre`, async () => {
      const p = await ouvrirContact(mobile, url, onglet);
      const texte = await p.locator(`${bloc} .contact-coordonnees`).innerText();
      for (const ligne of [contact.nom, ...contact.adresse, contact.telephone, contact.email]) assert.ok(texte.includes(ligne), `il manque « ${ligne} »`);
      assert.equal(await p.locator(`${bloc} a[href="mailto:${contact.email}"]`).count(), 1);
      assert.equal(await p.locator(`${bloc} a[href="tel:+33155863149"]`).count(), 1);
      assert.equal(await p.locator(`${bloc} iframe, ${bloc} .contact-carte`).count(), 0, 'la carte Google est encore là');
      assert.equal(await p.locator(`${bloc} h1, ${bloc} h2`).filter({ hasText: /^Contact$/ }).count(), 0, 'le titre « Contact » est encore là');
      const infos = await p.locator(`${bloc} .contact-coordonnees`).boundingBox();
      const form = await p.locator(`${bloc} .contact-formulaire`).boundingBox();
      if (mobile) assert.ok(form.y >= infos.y + infos.height - 1, 'sur téléphone, le formulaire doit être sous les coordonnées');
      else assert.ok(form.x >= infos.x + infos.width - 1 && Math.abs(form.y - infos.y) < 40, 'sur ordinateur, le formulaire doit être à droite des coordonnées');
      if (url.startsWith('project')) assert.equal(await p.locator('#project').isVisible(), false, 'le projet reste affiché sous le contact');
      await sansDeborder(p, `contact ${nom}`);
      await fin(p);
    });
  }

  test(`${ecran} : formulaire vide, rien n'est envoyé`, async () => {
    const p = await site(mobile);
    const envois = await simulerEnvoi(p, { ok: true });
    await p.reload(); await p.waitForTimeout(500);
    await toucher(p, '[data-tab="contact"]');
    await toucher(p, '#contact .contact-envoyer');
    assert.equal(envois.length, 0);
    assert.equal(await p.locator('#contact .contact-statut').innerText(), '');
    await fin(p);
  });

  test(`${ecran} : envoi réussi, champs attendus par Web3Forms, formulaire vidé`, async () => {
    const p = await site(mobile);
    const envois = await simulerEnvoi(p, { ok: true });
    await p.reload(); await p.waitForTimeout(500);
    await toucher(p, '[data-tab="contact"]');
    await remplir(p, '#contact');
    await toucher(p, '#contact .contact-envoyer');
    await p.locator('#contact .contact-statut[data-etat="envoye"]').waitFor();
    assert.equal(envois.length, 1);
    for (const morceau of ['name="access_key"', 'cle-de-test', 'name="name"', 'Test Automatique', 'name="email"', 'test@example.com', 'name="message"', 'name="subject"', formulaire.objet]) {
      assert.ok(envois[0].includes(morceau), `envoi sans « ${morceau} »`);
    }
    assert.ok(!envois[0].includes('name="botcheck"'), 'le piège à robots est envoyé coché');
    assert.equal(await p.inputValue('#contact [name=message]'), '');
    await fin(p);
  });

  test(`${ecran} : envoi refusé, message d'erreur avec l'adresse e-mail`, async () => {
    const p = await site(mobile);
    await simulerEnvoi(p, { ok: false });
    await p.reload(); await p.waitForTimeout(500);
    await toucher(p, '[data-tab="contact"]');
    await remplir(p, '#contact');
    await toucher(p, '#contact .contact-envoyer');
    await p.locator('#contact .contact-statut[data-etat="erreur"]').waitFor();
    assert.ok((await p.locator('#contact .contact-statut').innerText()).includes(contact.email));
    assert.equal(await p.inputValue('#contact [name=message]'), 'Message de test', 'le message tapé ne doit pas être perdu');
    await fin(p);
  });
}

test('sans clé Web3Forms : aucun envoi, message d\'erreur avec l\'adresse', async () => {
  const p = await site(false);
  const envois = await simulerEnvoi(p, { ok: true }, '');
  await p.reload(); await p.waitForTimeout(500);
  await toucher(p, '[data-tab="contact"]');
  await remplir(p, '#contact');
  await toucher(p, '#contact .contact-envoyer');
  await p.locator('#contact .contact-statut[data-etat="erreur"]').waitFor();
  assert.equal(envois.length, 0);
  await fin(p);
});

test('la clé Web3Forms de config.js a le bon format', () => {
  assert.match(formulaire.cle, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});

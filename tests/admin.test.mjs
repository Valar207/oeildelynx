/* Logique de la page d'administration (admin-donnees.js) : relecture/écriture sans perte et validation. Sans navigateur. */
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { assert, RACINE } from './outils.mjs';

const lire = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');
const window = {};
vm.runInNewContext(lire('assets/js/admin-donnees.js'), { window });
const D = window.oeilAdminDonnees;
// Les objets créés dans le contexte vm n'ont pas les mêmes prototypes : on compare leur contenu.
const pareil = (actuel, attendu, message) => assert.deepEqual(JSON.parse(JSON.stringify(actuel)), attendu, message);

test('admin : le catalogue relu puis réécrit est identique, octet pour octet', () => {
  const texte = lire('data/catalogue.js');
  const { entete, entries } = D.lireCatalogue(texte);
  const originaux = new Map(D.lireCatalogue(texte).entries.map((f) => [f.key, f]));
  assert.equal(D.ecrireCatalogue(entete, entries, originaux), texte);
});

test('admin : seule la fiche modifiée change dans catalogue.js', () => {
  const texte = lire('data/catalogue.js');
  const { entete, entries } = D.lireCatalogue(texte);
  const originaux = new Map(D.lireCatalogue(texte).entries.map((f) => [f.key, f]));
  entries[0].sous_titre = 'Autre titre';
  const modifie = D.lireCatalogue(D.ecrireCatalogue(entete, entries, originaux)).entries;
  assert.equal(modifie[0].sous_titre, 'Autre titre');
  assert.deepEqual(modifie.slice(1), D.lireCatalogue(texte).entries.slice(1));
});

test('admin : config.js relu puis réécrit est identique, et chaque réglage se modifie', () => {
  const texte = lire('assets/js/config.js');
  const reglages = D.lireConfig(texte);
  assert.equal(D.ecrireConfig(texte, reglages), texte);
  const nouveau = { ...reglages, premiereAnneeRecente: 2023, adresse: ['1 rue de l\'Essai', '75000 Paris'], techniques: ['Sérigraphie', 'Technique d\'essai'], objet: 'Objet d\'essai' };
  const relu = D.lireConfig(D.ecrireConfig(texte, nouveau));
  pareil(relu, nouveau);
  pareil(D.lireConfig(D.ecrireConfig(texte, { ...reglages, techniques: [] })).techniques, []);
});

test('admin : la validation refuse les fiches incohérentes', () => {
  const fichiers = new Set(['photos/2026-a/web/x.jpg']);
  const bonne = { key: '2026-a', year: 2026, sous_titre: 'A', details: ['2026'], photos: ['photos/2026-a/web/x.jpg'] };
  pareil(D.valider([bonne], fichiers), []);
  assert.equal(D.valider([{ ...bonne, key: '2025-a' }], fichiers).length > 0, true, 'clé et année différentes');
  assert.equal(D.valider([{ ...bonne, photos: ['photos/2026-a/web/absente.jpg'] }], fichiers).length, 1, 'photo introuvable');
  assert.equal(D.valider([bonne, bonne], fichiers).length, 1, 'clé dupliquée');
  assert.equal(D.valider([{ ...bonne, details: [] }], fichiers).length, 1, 'détails vides');
});

test('admin : clés et noms de fichiers sûrs', () => {
  assert.equal(D.slug('Château d’Aubenas — Été 2026'), 'chateau-d-aubenas-ete-2026');
  assert.deepEqual({ ...D.decouperNom('Ma photo (1).HEIC') }, { radical: 'Ma-photo-1', extension: '.heic' });
});

test('admin : détails en champs, règles de saisie appliquées à l’écriture', () => {
  const champs = D.lireDetails(['2026', 'Une phrase.', 'Techniques : Sérigraphie - papier peint', 'commissariat : A', 'B', 'Crédit photographique : Jane Doe', 'Direction :']);
  pareil(champs, { date: '2026', texte: ['Une phrase.'], techniques: ['Sérigraphie', 'papier peint'], commissariat: 'A, B', scenographie: '', graphisme: '', autres: ['Direction :'], credit: 'Jane Doe' });
  pareil(D.ecrireDetails({ ...champs, techniques: ['Sérigraphie', 'Papier peint'] }), ['2026', 'Une phrase.', 'Direction :', 'Technique(s) : Sérigraphie - Papier peint', 'Commissariat : A, B', 'Crédit photographique : ©Jane Doe']);
  assert.equal(D.normaliserCredit('© Aurélien Mole. ©Adagp, Paris, 2026'), '©Aurélien Mole. ©Adagp, Paris, 2026');
  assert.equal(D.normaliserCredit(' Jane  Doe, '), '©Jane Doe');
  pareil(D.normaliserTechniques(' papier peint - Lettrage adhésif.'), ['Papier peint', 'Lettrage adhésif']);
});

test('admin : chaque fiche du catalogue se relit sans perte de champ et se réécrit de façon stable', () => {
  const fiches = D.lireCatalogue(lire('data/catalogue.js')).entries;
  for (const f of fiches) {
    const ecrit = D.ecrireDetails(D.lireDetails(f.details));
    assert.equal(JSON.stringify(D.ecrireDetails(D.lireDetails(ecrit))), JSON.stringify(ecrit), `${f.key} : écriture instable`);
    assert.equal(JSON.stringify(D.lireDetails(ecrit)), JSON.stringify(D.lireDetails(f.details)), `${f.key} : champs perdus`);
  }
});

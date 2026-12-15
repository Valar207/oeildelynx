# Oeil de Lynx

Site statique, sans dépendances de build. Ouvrir `index.html` pour le catalogue; `project.html?project=<key>` affiche une fiche.

## Arborescence
- `index.html`, `project.html`: structure des pages.
- `assets/css/`, `assets/js/`: styles et comportement, séparés par page.
- `assets/js/config.js`: réglages partagés par toutes les pages (voir « Design system »).
- `data/catalogue.js`: catalogue unique, un objet par projet. L’ordre du tableau est l’ordre d’affichage.
- `photos/<project-key>/`: originaux; `web/` contient les JPEG optimisées référencées par le site.
- `assets/brand/`: éléments d’identité; `assets/source/` et `docs/`: sources conservées.

## Ajouter un projet
Ajouter un objet dans `data/catalogue.js` avec les champs `key` (`<année>-<slug>`), `year`, `sous_titre`, `details`, et facultativement `openingDate`, `titre` (lieu/institution, affiché avant le sous-titre) et `photos`. Placer l'objet à l'endroit voulu dans le tableau: il s'affiche dans cet ordre. Placer les originaux dans `photos/<key>/`, puis lancer `sh tools/optimize-photos.sh <key>`. Référencer les fichiers de `photos/<key>/web/` dans `photos`. Vérifier ensuite avec `python3 tools/check-catalog.py`.

## Design system
Chaque réglage est défini une seule fois, puis réutilisé partout ; ne jamais le recopier en dur.
- `assets/js/config.js` :
  - `oeilConfig.premiereAnneeRecente` (2024) : première année qui a son bouton de filtre ; les années antérieures et les projets sans année vont dans « Archives ».
  - `oeilEstArchive(année)` : vrai si un projet de cette année est rangé dans les archives (accueil, fiche projet, lien de date).
- Styles : `assets/css/fonts.css` (polices), `spacing.css` (espacements), `shared.css` (commun aux deux pages), puis `index.css` et `project.css` par page.

- Formulaire de contact (`index.html`, section `#contact`) : envoi via FormSubmit (`formsubmit.co`), sans backend. Le premier message doit être confirmé depuis la boîte mail oeil2lynxsarl@gmail.com ; sans cette confirmation, les messages ne sont pas livrés.

## Tests
`tests/lancer.sh` vérifie le catalogue puis teste le site dans Chromium, sur ordinateur et sur iPhone émulé (vrais touchers) : filtres d'années, archives, fiches, pas de débordement, pas d'erreur ni de fichier manquant. `tests/lancer.sh ligne` lance les mêmes tests sur le site en ligne. À lancer avant chaque commit ; chaque bug corrigé ajoute son test.

test

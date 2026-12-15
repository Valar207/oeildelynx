# Oeil de Lynx

Site statique, sans dépendances de build. Ouvrir `index.html` pour le catalogue; `project.html?project=<key>` affiche une fiche.

## Arborescence
- `index.html`, `project.html`: structure des pages.
- `assets/css/`, `assets/js/`: styles et comportement, séparés par page.
- `data/catalogue.js`: catalogue unique, un objet par projet. L’ordre du tableau est l’ordre d’affichage.
- `photos/<project-key>/`: originaux; `web/` contient les JPEG optimisées référencées par le site.
- `assets/brand/`: éléments d’identité; `assets/source/` et `docs/`: sources conservées.

## Ajouter un projet
Ajouter un objet dans `data/catalogue.js` avec les champs `key` (`<année>-<slug>`), `year`, `sous_titre`, `details`, et facultativement `openingDate`, `titre` (lieu/institution, affiché avant le sous-titre) et `photos`. Placer l'objet à l'endroit voulu dans le tableau: il s'affiche dans cet ordre. Placer les originaux dans `photos/<key>/`, puis lancer `sh tools/optimize-photos.sh <key>`. Référencer les fichiers de `photos/<key>/web/` dans `photos`. Vérifier ensuite avec `python3 tools/check-catalog.py`.

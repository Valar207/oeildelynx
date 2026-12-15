# Consignes du projet Oeil de Lynx (pour toutes les IA : GitHub Copilot et Claude)

Ce fichier est la source unique des règles. `CLAUDE.md` y renvoie. Deux personnes et leurs IA travaillent sur ce dépôt : une règle ajoutée ici vaut pour tout le monde. Le fonctionnement détaillé est dans `README.md`.

## Avant et après chaque modification
- Avant : récupérer la dernière version (`git pull` / Sync Changes).
- Après : lancer les tests, `cd tests && npm test`. Ils doivent tous passer avant le commit. Première fois sur un poste : `cd tests && npm install && npm run installer-navigateur` (Node.js 20 ou plus).
- Corriger un bug = ajouter dans `tests/` le test qui l'aurait attrapé. Nouvelle fonction = nouveaux tests (ordinateur et iPhone émulé, comme dans `tests/*.test.mjs`).
- Commits petits, avec un message clair. Chaque push sur `main` met le site en ligne (Cloudflare Pages, environ 1 minute) : passer par une branche pour ce qui doit être validé avant publication.
- Mettre à jour `README.md` quand on ajoute ou change un fichier, un réglage, un composant ou une fonction.

## Structure
- Site statique sans build : `index.html` (catalogue), `project.html?project=<clé>` (fiche), `admin.html` (administration). Garder les chemins relatifs. `tests/package.json` ne sert qu'aux tests, le site n'a aucune dépendance.
- `functions/` : fonctions Cloudflare de l'administration (`/api/session` pour la connexion, `/api/github/…` pour publier). Le jeton GitHub, l'identifiant et le mot de passe sont des secrets Cloudflare (`GITHUB_TOKEN`, `ADMIN_USER`, `ADMIN_PASS`) : ne jamais les écrire dans le code, ne jamais redemander de jeton dans la page.

## Design system : une seule source pour chaque chose
- Réglages et textes partagés : `assets/js/config.js` (`oeilConfig` : année des archives, coordonnées, formulaire Web3Forms, dépôt de l'admin). Les lire là, ne jamais les recopier en dur.
- Couleurs, rayons, largeurs : variables de `assets/css/shared.css` ; espacements : `assets/css/spacing.css`. Pas de valeur en dur dans les CSS.
- Composants partagés : bloc Contact (`assets/js/contact.js` + `assets/css/contact.css`, dans chaque `<div data-contact>`). Réutiliser ou compléter l'existant plutôt que créer un cas particulier.
- Mobile : `:hover` seulement dans `@media (hover: hover)` ; pas de `mouseover` ; rien qui change de hauteur après le chargement ; champs de formulaire en 16 px minimum.

## Contenu
- Nouvelle fiche : un objet dans `data/catalogue.js` (l'ordre du tableau est l'ordre d'affichage), clé `<année>-<slug>`, champs `year`, `sous_titre`, `details`, facultatifs `openingDate`, `titre`, `photos`. Vérifier avec `python3 tools/check-catalog.py` (lancé aussi par les tests).
- Pour une fiche, lire seulement son entrée par `key`, pas tout le catalogue.
- N'ajouter aucun texte, crédit, date ou titre non vérifié : pas de slogan ni de texte de remplissage, uniquement les vrais textes du client.
- Crédit photographique : libellé `Crédit photographique :` au singulier, nom du/de la photographe précédé de `©` sans espace (ex. `©Blandine Soulage`), sans mention de lieu ni de courtoisie ; conserver `©Adagp, Paris, <année>` quand il est cité.
- Photos : le site affiche `photos/<clé>/web/` (JPEG 2560 px). Les originaux restent hors de Git (`.gitignore`) : aucun fichier de plus de 25 Mo dans le dépôt, sinon Cloudflare refuse la mise en ligne.
- Jamais de données de test sur le site en ligne (fiches, photos, messages) ; les tests simulent l'envoi du formulaire et utilisent un faux GitHub.

## Sécurité
- Aucun secret dans Git (`.env`, jetons, mots de passe) : le dépôt est public. La clé Web3Forms de `config.js` est publique par conception.
- Respecter le design et les fonctions déjà validés : ne pas les simplifier ni les redessiner sans demande. Éviter les refactorings hors demande.
- `project.html` et `assets/js/project.js` ont des fins de ligne Windows (CRLF) : les conserver.

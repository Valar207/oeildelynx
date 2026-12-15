# Oeil de Lynx

Site statique, sans dépendances de build. Ouvrir `index.html` pour le catalogue; `project.html?project=<key>` affiche une fiche.

## Arborescence
- `index.html`, `project.html`: structure des pages.
- `assets/css/`, `assets/js/`: styles et comportement, séparés par page.
- `assets/js/config.js`: réglages partagés par toutes les pages (voir « Design system »).
- `assets/js/contact.js`, `assets/css/contact.css`: bloc Contact partagé par les deux pages.
- `data/catalogue.js`: catalogue unique, un objet par projet. L’ordre du tableau est l’ordre d’affichage.
- `photos/<project-key>/web/`: JPEG optimisées (2560 px) référencées par le site, seules présentes dans Git. Les originaux restent hors de Git (`.gitignore`, sur le NAS ou l'ordinateur de chacun) : Cloudflare refuse tout fichier de plus de 25 Mo.
- `admin.html`, `assets/js/admin.js`, `assets/js/admin-donnees.js`, `assets/css/admin.css`: page d'administration (voir « Administration »).
- `functions/`: fonctions Cloudflare de l'administration (connexion, relais GitHub).
- `assets/brand/`: éléments d’identité; `assets/source/` et `docs/`: sources conservées.

## Ajouter un projet
Ajouter un objet dans `data/catalogue.js` avec les champs `key` (`<année>-<slug>`), `year`, `sous_titre`, `details`, et facultativement `openingDate`, `titre` (lieu/institution, affiché avant le sous-titre) et `photos`. Placer l'objet à l'endroit voulu dans le tableau: il s'affiche dans cet ordre. Placer les originaux dans `photos/<key>/`, puis lancer `sh tools/optimize-photos.sh <key>`. Référencer les fichiers de `photos/<key>/web/` dans `photos`. Vérifier ensuite avec `python3 tools/check-catalog.py`.

## Administration
`admin.html` (à ouvrir sur le site en ligne ou en local) permet de modifier les fiches du catalogue (ajout, modification, suppression, ordre), leurs photos (la version web 2560 px est générée dans le navigateur, et c'est la seule envoyée : l'original reste sur l'ordinateur) et les réglages de `config.js` (contact, année de départ des archives, formulaire), puis de tout publier en un seul commit sur `main` via l'API GitHub (le site se met alors en ligne). `oeilConfig.admin` (`config.js`) fixe le dépôt et la branche.

Connexion : identifiant et mot de passe. La page appelle `/api/session` (connexion, cookie de session signé de 30 jours, `HttpOnly`) et `/api/github/…`, deux fonctions Cloudflare (`functions/`) qui publient avec un jeton GitHub gardé par Cloudflare : il n'est ni dans le code, ni dans le navigateur. Le relais n'accepte que les opérations Git (`git/ref`, `refs`, `commits`, `trees`, `blobs`) du dépôt `DEPOT` (`functions/_lib/admin.js`, égal à `oeilConfig.admin.depot`).

Secrets à définir dans Cloudflare (projet `oeil-de-lynx` > Settings > Variables and Secrets, type « Secret », environnement Production) : `ADMIN_USER` (identifiant), `ADMIN_PASS` (mot de passe), `GITHUB_TOKEN` (jeton GitHub « fine-grained » limité à ce dépôt, permission « Contents : Read and write »). Changer l'un d'eux déconnecte tout le monde ; il faut ensuite redéployer (Deployments > Retry deployment) pour qu'il soit pris en compte. Si quelqu'un d'autre a poussé depuis le chargement de la page, la publication est refusée : recharger puis refaire la modification. L'année et la clé d'une fiche existante ne sont pas modifiables depuis la page (elles déterminent le dossier photos).

## Formulaire de contact
Envoyé par [Web3Forms](https://web3forms.com) (gratuit, sans serveur) vers l'adresse de `oeilConfig.contact.email`. La clé est dans `oeilConfig.formulaire.cle` (`assets/js/config.js`) ; le compte Web3Forms est celui de Valentin, et l'adresse de réception se règle dans le tableau de bord Web3Forms (Linked Emails, puis Settings du formulaire), sans toucher au site. La clé est publique par conception. Tant qu'elle est vide, le formulaire affiche un message d'erreur avec l'adresse e-mail. Le visiteur reçoit la réponse directement (le champ E-mail sert d'adresse de réponse).

## Design system
Chaque réglage est défini une seule fois, puis réutilisé partout ; ne jamais le recopier en dur.
- `assets/js/config.js` :
  - `oeilConfig.premiereAnneeRecente` (2024) : première année qui a son bouton de filtre ; les années antérieures et les projets sans année vont dans « Archives ».
  - `oeilEstArchive(année)` : vrai si un projet de cette année est rangé dans les archives (accueil, fiche projet, lien de date).
  - `oeilConfig.contact` : nom, adresse, téléphone et e-mail affichés dans le bloc Contact.
  - `oeilConfig.formulaire` : adresse d'envoi Web3Forms, `cle` (clé publique Web3Forms) et objet des e-mails.
- `assets/js/contact.js` + `assets/css/contact.css` : bloc Contact unique (coordonnées, carte Google, formulaire), construit dans chaque `<div data-contact>` des deux pages.
- Variables CSS : `shared.css` (`--bg`, `--ink`, `--muted`, `--line`, `--gold`, `--gold-soft`, `--panel-soft`, `--radius`, `--contact-form-width`…) et `spacing.css` (`--space-*`, `--page-gutter`).
- Styles : `assets/css/fonts.css` (polices), `spacing.css` (espacements), `shared.css` (commun aux deux pages), puis `index.css` et `project.css` par page.

## Tests
Première fois sur un poste : `cd tests && npm install && npm run installer-navigateur` (Node.js 20 ou plus ; sur le NAS, les outils de `/volume1/Claude/_outils` servent si `tests/node_modules` est absent, voir `tests/outils.sh`). Ensuite, avant chaque commit : `cd tests && npm test`. Le script vérifie le catalogue puis teste le site dans Chromium, servi en local par le moteur Cloudflare (`tests/serveur.sh`) avec un faux GitHub (`tests/faux-github.mjs`) et le compte de test Testeur / motdepasse-test : sur ordinateur et sur iPhone émulé (vrais touchers), filtres d'années, archives, fiches, contact, formulaire (envoi simulé), connexion à l'administration, pas de débordement, pas d'erreur ni de fichier manquant. `npm run test:ligne` lance les tests sans connexion sur le site en ligne. Chaque bug corrigé ajoute son test.

Règles communes aux personnes et aux IA : `.github/copilot-instructions.md` (lu automatiquement par Copilot ; `CLAUDE.md` y renvoie).

# AGENTS.md : l'unique fichier de consignes pour tout agent, quel que soit son modèle

**OBLIGATOIRE : lire ce fichier en entier AVANT toute réponse, exploration ou modification, puis le mettre à jour en fin de tâche. Sans cela, ne rien modifier.**

Ce fichier est autonome : règles, fonctionnement, état, pièges, journal. Rien d'essentiel n'est ailleurs.

## Fichiers liés aux agents (liste fermée : ne pas en créer d'autres)
| Fichier | Rôle | Pour qui |
|---|---|---|
| `AGENTS.md` | **Seule source** : tout y est écrit et mis à jour | tous les agents (Copilot, Codex, Cursor, Gemini, …) |
| `CLAUDE.md` | Contient seulement `@AGENTS.md` (Claude Code ne lit pas `AGENTS.md`) | Claude |
| `README.md` | Présentation publique, rien de technique | visiteurs GitHub |

Ne pas créer `AGENT_README.md`, `.github/copilot-instructions.md` ni d'autre fichier de consignes. Ne rien ajouter dans `CLAUDE.md`.

## Démarrage
1. `git pull` (ou Sync Changes), lire ce fichier.
2. S'imprégner du dépôt sans tout lire : `git log --oneline -15`, `git status`, l'arborescence ci-dessous, puis seulement les fichiers utiles (une fiche = son entrée de `data/catalogue.js` par `key`, pas tout le catalogue).

## Fin de tâche (si le dépôt a changé)
1. `cd tests && npm test` : tout doit passer.
2. Ajouter UNE entrée en haut du « Journal » : `AAAA-MM-JJ · sujet · fichiers clés · pourquoi` (1 à 3 lignes, sans code, sans secret). Mettre à jour « Arborescence », « Fonctionnement » et « Pièges » si ce qu'ils décrivent a changé. Fusionner les anciennes entrées au-delà de ~60 lignes.
3. Commiter le journal avec le reste.

## Règles
**Tests et commits**
- Avant de commiter : tests verts (voir « Fin de tâche »). Première fois sur un poste : `cd tests && npm install && npm run installer-navigateur` (Node.js 22.12+ : exigé par wrangler, le moteur Cloudflare local).
- Bug corrigé = test ajouté dans `tests/`. Nouvelle fonction = nouveaux tests (ordinateur et iPhone émulé, comme `tests/*.test.mjs`).
- Commits petits, message clair. Un push sur `main` met le site en ligne (Cloudflare Pages, ~1 min) : passer par une branche pour ce qui doit être validé avant.
- Mettre à jour ce fichier quand on ajoute ou change un fichier, un réglage, un composant ou une fonction.

**Structure**
- Site statique sans build ; chemins relatifs. `tests/package.json` ne sert qu'aux tests.
- Secrets Cloudflare `GITHUB_TOKEN`, `ADMIN_USER`, `ADMIN_PASS` : jamais dans le code, jamais redemandés dans la page.

**Design system : une seule source par chose**
- Réglages et textes partagés dans `assets/js/config.js` : les lire là, ne jamais les recopier.
- Couleurs, rayons, largeurs : variables de `assets/css/shared.css` ; espacements : `assets/css/spacing.css`. Pas de valeur en dur dans les CSS.
- Composants partagés (bloc Contact) : réutiliser ou compléter, pas de cas particulier.
- Mobile : `:hover` seulement dans `@media (hover: hover)` ; pas de `mouseover` ; rien qui change de hauteur après le chargement ; champs de formulaire ≥ 16 px.

**Contenu**
- Nouvelle fiche : objet dans `data/catalogue.js`, clé `<année>-<slug>`, champs `year`, `sous_titre`, `details`, facultatifs `openingDate`, `titre`, `photos`. Vérifier : `python3 tools/check-catalog.py` (lancé aussi par les tests).
- Aucun texte, crédit, date ou titre non vérifié : ni slogan ni remplissage, seulement les vrais textes du client.
- Crédit : `Crédit photographique :` au singulier, nom précédé de `©` sans espace (`©Blandine Soulage`), sans lieu ni courtoisie ; garder `©Adagp, Paris, <année>` quand cité.
- Photos : le site affiche `photos/<clé>/web/` (JPEG 2560 px). Originaux hors Git (`.gitignore`) ; aucun fichier > 25 Mo (Cloudflare refuse).
- Jamais de données de test sur le site en ligne ; les tests simulent le formulaire et utilisent un faux GitHub.

**Sécurité**
- Aucun secret dans Git (dépôt public). La clé Web3Forms de `config.js` est publique par conception.
- Respecter le design et les fonctions validés : ne pas les simplifier ni les redessiner sans demande ; pas de refactoring hors demande.
- `project.html` et `assets/js/project.js` : fins de ligne CRLF à conserver.

## Arborescence
- `index.html` (catalogue), `project.html?project=<clé>` (fiche), `admin.html` (administration).
- `assets/css/` (`fonts`, `spacing`, `shared`, `index`, `project`, `contact`, `admin`, `ancien-site`) ; `assets/js/` (`config`, `index`, `project`, `contact`, `admin`, `admin-donnees`, `ancien-site`) ; `assets/brand/` : logo et croix.
- `data/catalogue.js` : un objet par projet, l'ordre du tableau = ordre d'affichage (~3100 lignes).
- `photos/<clé>/web/` : JPEG optimisées, seules dans Git. Outils : `tools/optimize-photos.sh <clé>`, `tools/check-catalog.py`.
- `ancien-site/photos/<slug>/` + `data/ancien-site.js` : copie de l'ancien site WordPress (136 projets, ~50 Mo), générées par `tools/ancien-site.py <dossier de travail>` (à relancer seulement tant que oeildelynx.fr est l'ancien site).
- `functions/` : fonctions Cloudflare (`api/session.js`, `api/github/[[chemin]].js`, `_lib/admin.js`).
- `tests/` : Playwright/Chromium (`archives`, `contact`, `admin`, `admin-connexion`, `ancien-site` `.test.mjs`), `outils.mjs`, `lancer.sh`, `serveur.sh` (moteur Cloudflare local), `faux-github.mjs`.

## Fonctionnement
- **Réglages** (`assets/js/config.js`) : `oeilConfig.premiereAnneeRecente` (2024) = première année avec bouton ; avant et sans année = « Archives » ; `oeilEstArchive(année)` ; `oeilPagePrecedente()` (page précédente sur le site ?) ; `oeilConfig.contact` (nom, adresse, téléphone, e-mail) ; `oeilConfig.formulaire` (adresse Web3Forms, `cle` publique, objet des e-mails) ; `oeilConfig.admin` (dépôt `Valar207/oeildelynx`, branche).
- **Barre des années** : sur l'accueil, chaque filtre est une étape de l'historique (`index.html?year=…`, retour arrière géré). La croix × revient à la page précédente du site (`history.back()`) : filtre précédent, fiche, ancien site. Sans page précédente sur le site (arrivée directe) : sur l'accueil elle retire le filtre, sur une fiche elle mène à l'accueil.
- **Bandeau du logo** : onglets « À propos » / « Contact » en `--nav-tab-taille` (mobile `--nav-tab-taille-mobile`) ; leur zone garde `--nav-links-hauteur` pour que le bandeau ne change pas de hauteur.
- **Ancien site** : bouton `oeilConfig.ancienSite.bouton` (« Ancien site ») après « Archives », sur l'accueil (remplace la grille par `#ancien-site`) et sur les fiches (lien `index.html?ancien`). `assets/js/ancien-site.js` reprend l'ancien thème : grille de vignettes 145 px, fiche texte à gauche + diaporama en fondu (clic = suivante, numéros), sans « Recent works » ; le bouton « Ancien site » ramène toujours à la grille de l'ancien site, même depuis une de ses fiches. Adresses : `index.html?ancien`, `index.html?ancien=<slug>` ; les anciennes `?portfolio=<slug>` ouvrent la même fiche (utile quand le domaine pointera sur le nouveau site). Retour arrière géré (`history`). Pages « Oeil de lynx », « Contact », « Plan » non reprises ; liens externes des textes gardés. Mesures/couleurs : variables `--ancien-*` de `shared.css`. Ne pas éditer `data/ancien-site.js` à la main.
- **Photos d'une nouvelle fiche** : le choix de fichiers reste grisé tant que l'identifiant (slug) est vide ; il se remplit seul d'après titre + sous-titre.
- **Contact** : bloc unique `contact.js` + `contact.css` dans chaque `<div data-contact>` : coordonnées à gauche, formulaire à droite (dessous sur téléphone), sans carte ni titre « Contact » (l'onglet du haut suffit). Envoi par Web3Forms vers `oeilConfig.contact.email` ; compte Web3Forms de Valentin, adresse de réception réglée dans son tableau de bord. Clé vide = message d'erreur avec l'e-mail.
- **Administration** : modifie fiches (ajout, édition, suppression, ordre), photos (version web 2560 px générée dans le navigateur, seule envoyée) et réglages, puis publie en un commit sur `main` via l'API GitHub. Connexion identifiant/mot de passe : `/api/session` (cookie signé 30 jours, `HttpOnly`) et `/api/github/…` (relais n'acceptant que `git/ref`, `refs`, `commits`, `trees`, `blobs` du dépôt `DEPOT` de `functions/_lib/admin.js`, égal à `oeilConfig.admin.depot`). Année et clé d'une fiche existante non modifiables (elles fixent le dossier photos). Interface : en-tête avec logo et « Voir le site », liste avec vignette (1re photo) et badges année / nouvelle / modifiée, zone « Choisir des photos ou les glisser ici » (le vrai `input[type=file]` est posé dessus, invisible), barre « Publier sur le site » (message de commit automatique, liste des changements) ; champs avec exemples en gris (placeholder), sans aide « Texte libre » ; couleurs de l'admin en variables de `shared.css` (`--danger`, `--success`, `--on-gold`, `--field`, `--admin-width`…).
- **Fiche dans l'admin** : plus de champ « Détails ». Champs : date affichée, Technique(s) (menu déroulant alimenté par `oeilConfig.techniques` de `config.js` + « Autre technique », qui l'ajoute au menu ; une technique ajoutée se range à sa place dans l'ordre du menu (Sérigraphie, Transfert à sec…), une technique absente du menu reste où elle est ; ordre modifiable ensuite par les flèches ; le menu se gère dans Réglages, supprimer une technique du menu ne touche pas les fiches), Commissariat, Scénographie, Graphisme, Crédit photographique, « Texte existant » (seulement si la fiche a des lignes de texte : pas de champ de saisie pour les nouvelles fiches) et « Autres lignes » (seulement si la fiche en a : étiquettes que le site n'affiche pas). Le catalogue garde le format `details` (lignes) lu par `project.js` : `lireDetails`/`ecrireDetails` (`assets/js/admin-donnees.js`) convertissent. Règles appliquées à l'écriture : `Technique(s) : A - B` (séparées par « - », première lettre en majuscule), étiquettes canoniques, ponctuation finale retirée, `Crédit photographique : ©Nom` (© ajouté, jamais « © Nom »). Ordre écrit : date, texte, autres, Technique(s), Commissariat, Scénographie, Graphisme, Crédit (le site réordonne à l'affichage). Une fiche ouverte sans changement n'est pas réécrite.
- **Secrets** (Cloudflare, projet `oeil-de-lynx` > Settings > Variables and Secrets, type Secret, Production) : `ADMIN_USER`, `ADMIN_PASS`, `GITHUB_TOKEN` (fine-grained, ce dépôt, Contents : Read and write). Changer l'un déconnecte tout le monde et demande de redéployer (Deployments > Retry deployment).
- **Tests** : `npm test` vérifie le catalogue puis teste Chromium (ordinateur + iPhone émulé, vrais touchers) servi par `tests/serveur.sh` avec faux GitHub et compte de test Testeur / motdepasse-test : filtres d'années, archives, fiches, contact, formulaire simulé, connexion admin, pas de débordement ni d'erreur. `npm run test:ligne` : tests sans connexion sur le site en ligne. Sur le NAS, `tests/outils.sh` utilise `/volume1/Claude/_outils` si `tests/node_modules` est absent.

## Pièges connus
- `.wrangler/` (cache du serveur de test local) a été poussé par erreur puis retiré et ignoré : ne jamais le recommiter.
- Les commits « Admin : mise à jour du site » (Valar207) viennent de la page admin et modifient `data/catalogue.js`/`photos/` : `git pull` avant de travailler.
- Publication admin refusée si quelqu'un a poussé entre-temps : recharger puis refaire.
- Tests : `npm test` échoue (« serveur local n'a pas démarré », voir `tests/serveur.log`) avec Node < 22.12 ; Node n'est pas forcément installé sur le Mac (pas de brew) : télécharger l'archive depuis nodejs.org dans `/tmp` plutôt que d'installer.
- `2026-test` est une fiche de test visible en ligne (règle : pas de données de test) : à supprimer par la personne qui l'a créée.
- Tests : attendre la fin du chargement, pas de délai fixe (échec ponctuel en ligne).
- `index.html` : le panneau affiché au chargement est celui qui porte `active` dans le HTML (`references`) ; `index.js` ne le corrige qu'après chargement du catalogue, d'où un flash si ce n'est pas le bon. « À propos » (`index.html`, `project.html`) contient encore des textes provisoires non vérifiés.
- Admin (`admin.js`) : `replaceChildren` écrit `null` en texte : filtrer les valeurs vides (`.filter(Boolean)`) ; un groupe de boutons n'est pas un `<label>` (`groupe()` et non `champ()`), sinon toucher le libellé déclenche le premier bouton. CSS : un `fieldset` garde la largeur de son contenu (`min-width: 0`), et `.champ` est une grille `minmax(0, 1fr)` pour qu'un menu long ne déborde pas sur iPhone.
- Croix qui tournent : le dessin n'est pas au centre de sa boîte (« × » de Manrope 0,0073 em plus bas ; X de `logo-cross.svg` à 49,75 %) ; l'axe (`transform-origin` dans `shared.css`) suit le dessin. Changer la police, la taille ou le SVG = remesurer (test « tourne sur place »).
- Tests : au clic d'une page à l'autre, Chromium de test signale « ViewTransition opt-in disabled » (fondu `@view-transition` abandonné) ; sans effet visible, ignoré dans le test du logo.

## Journal (le plus récent en haut)
- 2026-12-22 · PDF de référence retirés du dépôt (`docs/odl - reference 2026.pdf`, `assets/source/odl - logo en-tete.pdf`) : inutilisés par le site mais publiés en ligne · `docs/`, `assets/source/` · demande de la personne qui décide du contenu ; récupérables dans l'historique Git.
- 2026-12-22 · Nettoyage : styles morts de l'ancien modèle retirés d'`index.css` (`section-heading`, `mini-card`, `cta-box`, règle en double), variable inutilisée de `project.js`, image `assets/brand/compte-fil.png`, polices jamais affichées (Cormorant Garamond 400, Manrope 500) et couleurs `--panel`, `--sand` · `assets/css/index.css`, `fonts.css`, `shared.css`, `assets/js/project.js`, `assets/brand/`, `assets/fonts/` · rendu vérifié identique au pixel sur toutes les pages (ordinateur et iPhone), polices chargées inchangées.
- 2026-12-22 · Croix × de la barre des années = retour à la page précédente (plus de renvoi d'office à l'accueil), filtres de l'accueil dans l'historique ; onglets « À propos » / « Contact » réduits, bandeau de même hauteur ; croix du logo sans saut d'un demi-pixel (`will-change`) · `config.js`, `index.js`, `project.js`, `ancien-site.js`, `shared.css`, `index.css`, `project.css`, `tests/archives.test.mjs` · demandes de la personne qui décide du contenu.
- 2026-12-22 · Croix qui tournent (× des années, X du logo) : axe de rotation placé au centre de leur dessin (`transform-origin`), la croix des années ne remonte plus d'1 px en tournant · `assets/css/shared.css`, `tests/archives.test.mjs` · demande de la personne qui décide du contenu.
- 2026-12-22 · Ancien site : le bouton « Ancien site » ramène à sa grille depuis une fiche ; « Recent works » retiré ; croix × de la barre des années recentrée (décalage `translateY(-2px)` retiré) ; pied de page « © Oeil de Lynx depuis 1997 » · `assets/js/ancien-site.js`, `index.js`, `ancien-site.css`, `index.css`, `project.css`, `index.html`, `project.html`, `tests/ancien-site.test.mjs`, `tests/archives.test.mjs` · demandes de la personne qui décide du contenu.
- 2026-12-22 · Ancien site : bouton « Ancien site » après les années et copie consultable de l'ancien WordPress (portfolio seul, photos d'origine, diaporama, liens, anciennes adresses `?portfolio=`) · `tools/ancien-site.py`, `data/ancien-site.js`, `ancien-site/photos/`, `assets/js/ancien-site.js`, `assets/css/ancien-site.css`, `index.html`, `index.js`, `project.js`, `config.js`, `tests/ancien-site.test.mjs` · garder une trace consultable de l'ancien site avant qu'il soit remplacé.
- 2026-12-22 · Admin : techniques ajoutées rangées dans l'ordre du menu ; aides « Texte libre » remplacées par des exemples en gris ; champ « Note sur cette publication » retiré · `assets/js/admin.js`, `assets/css/admin.css`, `tests/admin-connexion.test.mjs` · demandes de la personne qui décide du contenu.
- 2026-12-22 · Contact : carte Google retirée, formulaire à droite des coordonnées, titre « Contact » retiré de la fiche projet · `assets/js/contact.js`, `assets/css/contact.css`, `project.html`, `tests/contact.test.mjs` · demande de la personne qui décide du contenu (titre redondant avec l'onglet).
- 2026-12-22 · Admin : petite refonte graphique (en-tête avec logo, onglets soulignés, liste avec vignettes et badges, zone de dépôt des photos, vocabulaire simple : « Publier sur le site », « Note sur cette publication ») ; bug « null » affiché sous les techniques corrigé ; plus de débordement sur iPhone · `admin.html`, `assets/css/admin.css`, `assets/css/shared.css`, `assets/js/admin.js`, `tests/admin-connexion.test.mjs` · admin plus lisible pour des personnes non techniques.
- 2026-12-21 · Accueil : ancien bandeau « Le regard qui donne vie… » (chiffres et textes de modèle) supprimé du HTML avec ses styles, au lieu d'être seulement masqué · `index.html`, `assets/css/index.css`, `tests/archives.test.mjs` · la page fantôme ne peut plus réapparaître.
- 2026-12-20 · Accueil : plus de « page fantôme » au clic sur le logo (l'ancien bandeau « Le regard qui donne vie… » s'affichait le temps que `index.js` s'exécute) : le panneau des projets est actif dès le HTML · `index.html`, `tests/archives.test.mjs` · le bandeau `data-panel="accueil"` reste dans le code mais n'est jamais affiché.
- 2026-12-16 · Admin : champ texte libre retiré (texte existant conservé et éditable), menu des techniques stocké dans `config.js` (`techniques`) et gérable dans Réglages, identifiant auto d'après le titre pour débloquer l'envoi de photos d'une nouvelle fiche · `assets/js/admin.js`, `admin-donnees.js`, `config.js`, `tests/admin*.test.mjs` · le sélecteur de fichiers était grisé tant que le slug d'une nouvelle fiche était vide.
- 2026-12-16 · Admin : champs structurés à la place de « Détails » (techniques en liste déroulante extensible, crédit en ©, etc.) · `assets/js/admin.js`, `admin-donnees.js`, `admin.css`, `tests/admin*.test.mjs`, `tests/faux-github.mjs` · rendu de la fiche vérifié identique à l'ancien pour les 133 fiches dont l'écriture change ; seule `2026-test` (donnée de test, étiquette « crédit photto » inconnue du site) change d'affichage ; `2019-caprice-des-dieux` (`Graphisme :` vide) devra recevoir un champ avant d'être republiée.
- 2026-12-16 · Consignes regroupées dans `AGENTS.md` (seule source, lu par tous les agents) ; `CLAUDE.md` = `@AGENTS.md` ; `README.md` = présentation publique + renvoi pour les agents ; suppression de `AGENT_README.md` et de `.github/copilot-instructions.md` · 2 fichiers de consignes au lieu de 4 ; pas de liens symboliques (cassés sous Windows).
- 2026-12-15 · Admin n'envoie plus que la version web des photos · `assets/js/admin.js`, `tests/faux-github.mjs` · l'original reste sur l'ordinateur.
- 2026-12-15 · Consignes communes Copilot+Claude ; tests utilisables sur Mac (npm) · `tests/package.json`, `tests/outils.sh`.
- 2026-12-15 · 3 mises à jour du site via l'admin · `data/catalogue.js`, `photos/`.
- 2026-12-15 · Retrait de `.wrangler/` · `.gitignore`.
- 2026-12-15 · Connexion admin identifiant + mot de passe · `functions/`, `assets/js/admin.js` · jeton GitHub gardé côté Cloudflare.
- 2026-12-15 · Page d'administration `admin.html` · `assets/js/admin*.js`, `assets/css/admin.css`.
- 2026-12-15 · Contact : clé Web3Forms activée ; tests attendent la fin du chargement · `config.js`, `tests/outils.mjs`.
- 2026-12-15 · Contact : formulaire Web3Forms, carte Google, bloc partagé · `contact.js`, `contact.css`, `tests/contact.test.mjs`.
- 2026-12-15 · Archives : boutons 2024–2026 seulement · `config.js`, `index.js`, `project.js`, `tests/archives.test.mjs`.
- 2026-12-15 · Consignes Copilot : travail à plusieurs, vérification avant commit.
- 2026-12-15 · Import initial du site (catalogue, pages, CSS/JS, polices, photos web).

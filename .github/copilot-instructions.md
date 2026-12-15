# Copilot Instructions

- Site statique sans build ni dépendances: conserver les chemins relatifs et le fonctionnement par fichiers locaux.
- Lire seulement le fichier concerné: `assets/css/` pour le style, `assets/js/` pour le comportement, l’entrée par `key` de `data/catalogue.js` pour les fiches.
- Nouvelle fiche: un objet dans `data/catalogue.js`, clé `<année>-<slug>`, champs `year`, `sous_titre`, `details`, et facultatifs `openingDate`, `titre`, `photos`. Dossier photos: `photos/<key>/` (originaux) et `photos/<key>/web/` (généré). Vérifier avec `python3 tools/check-catalog.py`.
- Ne pas parcourir le catalogue entier pour une modification de page; consulter uniquement l’entrée par `key`.
- N’ajouter aucun crédit, date ou titre non vérifié. Garder les originaux dans `photos/<key>/`; le site utilise `photos/<key>/web/`, généré par `sh tools/optimize-photos.sh <key>`.
- Crédit photographique: libellé `Crédit photographique :` au singulier, nom du/de la photographe précédé de `©` sans espace (ex. `©Blandine Soulage`), sans mention de lieu ni de courtoisie; conserver `©Adagp, Paris, <année>` quand il est cité.
- Après modification, vérifier les diagnostics et la page affectée; éviter les refactorings hors demande.

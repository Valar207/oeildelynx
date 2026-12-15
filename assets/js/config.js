// Réglages partagés par toutes les pages : une seule source, à modifier ici uniquement.
window.oeilConfig = Object.freeze({
  // Première année affichée comme bouton de filtre ; les années antérieures (et les projets sans année) vont dans « Archives ».
  premiereAnneeRecente: 2024
});

// Vrai si un projet de cette année doit être rangé dans les archives.
window.oeilEstArchive = (year) => !year || Number(year) < window.oeilConfig.premiereAnneeRecente;

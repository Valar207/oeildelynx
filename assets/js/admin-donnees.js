// Logique pure de la page d'administration (sans DOM ni réseau) : lecture et écriture de
// data/catalogue.js et assets/js/config.js, validation identique à tools/check-catalog.py.
(function (global) {
  const CHAMPS = ['key', 'year', 'openingDate', 'details', 'photos', 'titre', 'sous_titre'];
  const RE_CLE = /^(\d{4}|sans-date)-[a-z0-9]+(-[a-z0-9]+)*$/;
  const RE_CATALOGUE = /window\.oeilCatalogue\s*=\s*(\[[\s\S]*\])\s*;/;
  const LITTERAL = "'((?:[^'\\\\]|\\\\.)*)'";

  function lireCatalogue(texte) {
    const m = RE_CATALOGUE.exec(texte);
    if (!m) throw new Error('Déclaration window.oeilCatalogue introuvable.');
    return { entete: texte.slice(0, m.index), entries: JSON.parse(m[1]) };
  }

  const ordonner = (fiche) => Object.fromEntries(CHAMPS.filter((c) => fiche[c] !== undefined).map((c) => [c, fiche[c]]));

  const identiques = (a, b) => JSON.stringify(ordonner(a)) === JSON.stringify(ordonner(b));

  // `originaux` : Map clé → fiche telle que lue ; une fiche au contenu inchangé est réécrite à l'identique.
  function ecrireCatalogue(entete, entries, originaux = new Map()) {
    const fiches = entries.map((f) => {
      const original = originaux.get(f.key);
      return original && identiques(original, f) ? original : ordonner(f);
    });
    return `${entete}window.oeilCatalogue = ${JSON.stringify(fiches, null, 2)};\n`;
  }

  const slug = (texte) => String(texte).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  // Nom de fichier photo : caractères sûrs seulement, extension en minuscules.
  function decouperNom(nom) {
    const point = nom.lastIndexOf('.');
    const radical = (point > 0 ? nom.slice(0, point) : nom).replace(/\s+/g, '-').replace(/[^A-Za-z0-9._-]/g, '') || 'photo';
    return { radical, extension: point > 0 ? nom.slice(point).toLowerCase().replace(/[^a-z0-9.]/g, '') : '' };
  }

  // `fichiers` : ensemble des chemins existants (dépôt + photos en attente).
  function valider(entries, fichiers) {
    const erreurs = [];
    const vues = new Set();
    entries.forEach((f, i) => {
      const etiquette = `${f.key || '#' + (i + 1)} (entrée ${i + 1})`;
      if (!f.key) erreurs.push(`${etiquette} : clé manquante`);
      else if (!RE_CLE.test(f.key)) erreurs.push(`${etiquette} : clé non conforme à <année>-<slug>`);
      if (vues.has(f.key)) erreurs.push(`${etiquette} : clé dupliquée`);
      vues.add(f.key);
      if (!f.sous_titre) erreurs.push(`${etiquette} : sous-titre manquant`);
      if (!Array.isArray(f.details) || !f.details.length || !f.details.every((d) => typeof d === 'string' && d.trim())) {
        erreurs.push(`${etiquette} : au moins une ligne de détails est nécessaire`);
      }
      if (!Number.isInteger(f.year)) erreurs.push(`${etiquette} : année manquante`);
      else if (f.key && !f.key.startsWith(`${f.year}-`)) erreurs.push(`${etiquette} : la clé ne commence pas par l’année ${f.year}`);
      if (f.openingDate) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(f.openingDate)) erreurs.push(`${etiquette} : date d’ouverture invalide`);
        else if (Number.isInteger(f.year) && Number(f.openingDate.slice(0, 4)) !== f.year) erreurs.push(`${etiquette} : l’année de la date d’ouverture diffère de ${f.year}`);
      }
      for (const photo of f.photos || []) {
        if (!photo.startsWith(`photos/${f.key}/web/`)) erreurs.push(`${etiquette} : photo hors de photos/${f.key}/web/ : ${photo}`);
        if (!fichiers.has(photo)) erreurs.push(`${etiquette} : fichier photo introuvable : ${photo}`);
      }
    });
    return erreurs;
  }

  const litteral = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\s*\n\s*/g, ' ') + "'";
  const delitteral = (s) => s.replace(/\\(.)/g, '$1');
  const motifTexte = (champ) => new RegExp(`(\\b${champ}:\\s*)${LITTERAL}`);
  const MOTIF_ANNEE = /(\bpremiereAnneeRecente:\s*)(\d+)/;
  const MOTIF_ADRESSE = /(\badresse:\s*Object\.freeze\(\[)([^\]]*)(\]\))/;
  const CHAMPS_TEXTE = ['nom', 'telephone', 'email', 'cle', 'objet'];

  function lireConfig(texte) {
    const annee = MOTIF_ANNEE.exec(texte);
    const adresse = MOTIF_ADRESSE.exec(texte);
    if (!annee || !adresse) throw new Error('config.js : structure inattendue (année ou adresse introuvable).');
    const reglages = {
      premiereAnneeRecente: Number(annee[2]),
      adresse: [...adresse[2].matchAll(new RegExp(LITTERAL, 'g'))].map((m) => delitteral(m[1]))
    };
    for (const champ of CHAMPS_TEXTE) {
      const m = motifTexte(champ).exec(texte);
      if (!m) throw new Error(`config.js : champ « ${champ} » introuvable.`);
      reglages[champ] = delitteral(m[2]);
    }
    return reglages;
  }

  function ecrireConfig(texte, reglages) {
    if (!Number.isInteger(reglages.premiereAnneeRecente)) throw new Error('L’année de départ doit être un nombre entier.');
    let resultat = texte.replace(MOTIF_ANNEE, (_, tete) => `${tete}${reglages.premiereAnneeRecente}`);
    resultat = resultat.replace(MOTIF_ADRESSE, (_, tete, __, fin) => `${tete}${reglages.adresse.map(litteral).join(', ')}${fin}`);
    for (const champ of CHAMPS_TEXTE) resultat = resultat.replace(motifTexte(champ), (_, tete) => `${tete}${litteral(reglages[champ])}`);
    return resultat;
  }

  global.oeilAdminDonnees = Object.freeze({ lireCatalogue, ecrireCatalogue, identiques, slug, decouperNom, valider, lireConfig, ecrireConfig });
})(window);

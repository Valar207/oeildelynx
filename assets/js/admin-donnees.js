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
        erreurs.push(`${etiquette} : renseigner au moins un champ d’information (date, texte, technique…)`);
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

  // ---------- Détails d'une fiche : champs de la page d'administration <-> lignes de `details` ----------
  // Le catalogue garde `details` (liste de lignes) : c'est ce que lit project.js. Les champs n'en sont qu'une vue.
  // Lignes produites : date, texte libre, autres lignes conservées (à cette place, comme le texte libre qu'elles
  // peuvent encadrer), « Technique(s) : A - B », « Commissariat : … », « Scénographie : … », « Graphisme : … »,
  // « Crédit photographique : ©… ».
  const ETIQUETTES = {
    'technique(s)': 'techniques', techniques: 'techniques', 'marché': 'techniques',
    commissariat: 'commissariat', commissaire: 'commissariat',
    'scénographie': 'scenographie', graphisme: 'graphisme',
    'crédit photographique': 'credit'
  };
  const SEPARATEUR_TECHNIQUES = ' - ';
  const RE_TIRET = /\s+[-–—]\s+/;
  const RE_ANNEE = /(?:19|20)\d{2}/;
  const decouperLigne = (ligne) => { const m = /^([^:]+?)\s*:\s*(.*)$/.exec(ligne); return m ? { nom: m[1].trim(), valeur: m[2].trim() } : null; };
  const typeLigne = (ligne) => { const e = decouperLigne(ligne); return e ? ETIQUETTES[e.nom.toLocaleLowerCase('fr')] || 'autre' : null; };
  const nettoyer = (texte) => String(texte).replace(/\s+/g, ' ').trim().replace(/[;,.\s]+$/u, '');
  const majuscule = (texte) => (texte ? texte[0].toLocaleUpperCase('fr') + texte.slice(1) : texte);

  // Crédit photographique : ©Nom, jamais « © Nom », © toujours présent (©Adagp, Paris, <année> reste tel quel).
  function normaliserCredit(texte) {
    const valeur = nettoyer(texte).replace(/©\s*/g, '©');
    return valeur && !valeur.startsWith('©') ? `©${valeur}` : valeur;
  }

  // Une technique saisie : phrase courte avec majuscule initiale ; « A - B » en donne deux (le tiret sépare les techniques).
  const normaliserTechniques = (texte) => String(texte).split(RE_TIRET).map((t) => majuscule(nettoyer(t))).filter(Boolean);

  function lireDetails(details) {
    const lignes = (Array.isArray(details) ? details : []).map((l) => String(l).trim()).filter(Boolean);
    const champs = { date: '', texte: [], techniques: [], commissariat: '', scenographie: '', graphisme: '', autres: [], credit: '' };
    if (lignes.length && typeLigne(lignes[0]) === null && RE_ANNEE.test(lignes[0])) champs.date = lignes.shift();
    const valeurs = { commissariat: [], scenographie: [], graphisme: [], credit: [] };
    for (let i = 0; i < lignes.length;) {
      const debut = i++;
      const type = typeLigne(lignes[debut]);
      if (type === null) { champs.texte.push(lignes[debut]); continue; }
      while (i < lignes.length && typeLigne(lignes[i]) === null) i++;
      const bloc = lignes.slice(debut, i);
      if (type === 'autre') { champs.autres.push(...bloc); continue; }
      const suite = [decouperLigne(bloc[0]).valeur, ...bloc.slice(1)].filter(Boolean);
      if (type === 'techniques') for (const v of suite) champs.techniques.push(...v.split(RE_TIRET).map(nettoyer).filter(Boolean));
      else valeurs[type].push(...suite.map(nettoyer).filter(Boolean));
    }
    for (const [type, liste] of Object.entries(valeurs)) champs[type] = liste.join(', ');
    return champs;
  }

  function ecrireDetails(champs) {
    const lignes = [];
    const ajouter = (etiquette, valeur) => { if (valeur) lignes.push(`${etiquette} : ${valeur}`); };
    const date = String(champs.date || '').trim();
    if (date) lignes.push(date);
    for (const l of champs.texte || []) if (String(l).trim()) lignes.push(String(l).trim());
    for (const l of champs.autres || []) if (String(l).trim()) lignes.push(String(l).trim());
    ajouter('Technique(s)', (champs.techniques || []).map(nettoyer).filter(Boolean).join(SEPARATEUR_TECHNIQUES));
    ajouter('Commissariat', nettoyer(champs.commissariat || ''));
    ajouter('Scénographie', nettoyer(champs.scenographie || ''));
    ajouter('Graphisme', nettoyer(champs.graphisme || ''));
    ajouter('Crédit photographique', normaliserCredit(champs.credit || ''));
    return lignes;
  }

  const litteral = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\s*\n\s*/g, ' ') + "'";
  const delitteral = (s) => s.replace(/\\(.)/g, '$1');
  const motifTexte = (champ) => new RegExp(`(\\b${champ}:\\s*)${LITTERAL}`);
  const MOTIF_ANNEE = /(\bpremiereAnneeRecente:\s*)(\d+)/;
  const MOTIF_TECHNIQUES = /(\btechniques:\s*Object\.freeze\(\[)([^\]]*)(\]\))/;
  const MOTIF_ADRESSE = /(\badresse:\s*Object\.freeze\(\[)([^\]]*)(\]\))/;
  const CHAMPS_TEXTE = ['nom', 'telephone', 'email', 'cle', 'objet'];

  function lireConfig(texte) {
    const annee = MOTIF_ANNEE.exec(texte);
    const adresse = MOTIF_ADRESSE.exec(texte);
    const techniques = MOTIF_TECHNIQUES.exec(texte);
    if (!annee || !adresse || !techniques) throw new Error('config.js : structure inattendue (année, adresse ou techniques introuvable).');
    const reglages = {
      premiereAnneeRecente: Number(annee[2]),
      adresse: [...adresse[2].matchAll(new RegExp(LITTERAL, 'g'))].map((m) => delitteral(m[1])),
      techniques: [...techniques[2].matchAll(new RegExp(LITTERAL, 'g'))].map((m) => delitteral(m[1]))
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
    resultat = resultat.replace(MOTIF_TECHNIQUES, (_, tete, __, fin) => `${tete}${reglages.techniques.length ? `\n    ${reglages.techniques.map(litteral).join(',\n    ')}\n  ` : ''}${fin}`);
    for (const champ of CHAMPS_TEXTE) resultat = resultat.replace(motifTexte(champ), (_, tete) => `${tete}${litteral(reglages[champ])}`);
    return resultat;
  }

  global.oeilAdminDonnees = Object.freeze({ lireCatalogue, ecrireCatalogue, identiques, slug, decouperNom, valider, lireConfig, ecrireConfig, lireDetails, ecrireDetails, normaliserCredit, normaliserTechniques });
})(window);

// Page d'administration : modifie catalogue, photos et réglages, puis publie en un seul commit via l'API GitHub.
// Connexion par identifiant et mot de passe (/api/session) ; les appels GitHub passent par /api/github, qui garde le jeton côté Cloudflare.
(function () {
  const D = window.oeilAdminDonnees;
  const ANCIEN_JETON = 'oeil-admin-jeton'; // ancienne connexion par jeton, effacée au chargement
  const RE_CLE = /^\d{4}-[a-z0-9]+(-[a-z0-9]+)*$/;
  const TAILLE_WEB = 2560;
  const QUALITE_WEB = 0.82;

  let depot = '';
  let branche = '';
  let etat = null;
  let vue = { nom: 'liste', recherche: '' };
  let occupe = false;
  const nouvelles = new WeakSet();
  const enAttente = new Map(); // chemin web → { cle, web, url } : seule la version web est envoyée, les originaux restent sur l'ordinateur

  const racine = document.getElementById('admin');

  function h(balise, attributs = {}, ...enfants) {
    const noeud = document.createElement(balise);
    for (const [nom, valeur] of Object.entries(attributs)) {
      if (nom.startsWith('on')) noeud.addEventListener(nom.slice(2), valeur);
      else if (nom === 'class') noeud.className = valeur;
      else if (valeur === true) noeud.setAttribute(nom, '');
      else if (valeur !== false && valeur != null) noeud.setAttribute(nom, valeur);
    }
    noeud.append(...enfants.flat().filter((e) => e != null && e !== false));
    return noeud;
  }

  const champ = (libelle, controle, aide) => h('label', { class: 'champ' }, h('span', {}, libelle), controle, aide ? h('small', {}, aide) : null);
  const groupe = (libelle, contenu, aide) => h('div', { class: 'champ', role: 'group', 'aria-label': libelle }, h('span', {}, libelle), contenu, aide ? h('small', {}, aide) : null);
  const bouton = (texte, surClic, options = {}) => h('button', { type: 'button', onclick: surClic, ...options }, texte);

  // ---------- GitHub ----------

  async function gh(chemin, options = {}) {
    const reponse = await fetch(`/api/github${chemin}`, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    if (!reponse.ok) {
      let detail = '';
      try { detail = (await reponse.json()).message; } catch { /* corps non JSON */ }
      const aide = { 401: 'session expirée ou jeton GitHub de Cloudflare refusé', 403: 'action refusée', 404: 'dépôt ou branche introuvable (le jeton GitHub de Cloudflare doit avoir accès au dépôt)' }[reponse.status];
      throw new Error(`GitHub ${reponse.status}${aide ? ` (${aide})` : ''}${detail ? ` : ${detail}` : ''}`);
    }
    return reponse.json();
  }

  const decoder = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
  const versBase64 = (blob) => new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onload = () => ok(String(lecteur.result).split(',')[1]);
    lecteur.onerror = () => ko(lecteur.error);
    lecteur.readAsDataURL(blob);
  });

  async function charger() {
    const ref = await gh(`/git/ref/heads/${encodeURI(branche)}`);
    const commit = await gh(`/git/commits/${ref.object.sha}`);
    const arbre = await gh(`/git/trees/${commit.tree.sha}?recursive=1`);
    if (arbre.truncated) throw new Error('Arborescence trop volumineuse pour l’API GitHub.');
    const fichiers = new Map(arbre.tree.filter((t) => t.type === 'blob').map((t) => [t.path, t.sha]));
    const [catalogueTexte, configTexte] = await Promise.all(['data/catalogue.js', 'assets/js/config.js'].map(async (chemin) => {
      if (!fichiers.has(chemin)) throw new Error(`${chemin} introuvable dans le dépôt.`);
      return decoder((await gh(`/git/blobs/${fichiers.get(chemin)}`)).content);
    }));
    const { entete, entries } = D.lireCatalogue(catalogueTexte);
    const originaux = new Map(D.lireCatalogue(catalogueTexte).entries.map((f) => [f.key, f]));
    for (const { url } of enAttente.values()) URL.revokeObjectURL(url);
    enAttente.clear();
    const reglages = D.lireConfig(configTexte);
    etat = {
      tete: ref.object.sha,
      fichiers,
      entete,
      entries,
      originaux,
      ordreInitial: entries.map((f) => f.key),
      catalogueTexte,
      configTexte,
      reglages,
      reglagesInitiaux: JSON.stringify(reglages)
    };
    vue = { nom: 'liste', recherche: '' };
  }

  // ---------- Changements ----------

  const photosUtilisees = () => new Set(etat.entries.flatMap((f) => f.photos || []));

  function changements() {
    const cles = new Set(etat.entries.map((f) => f.key));
    const ajoutees = etat.entries.filter((f) => !etat.originaux.has(f.key));
    const supprimees = [...etat.originaux.keys()].filter((k) => !cles.has(k));
    const modifiees = etat.entries.filter((f) => etat.originaux.has(f.key) && !D.identiques(etat.originaux.get(f.key), f));
    const ordreChange = etat.entries.filter((f) => etat.originaux.has(f.key)).map((f) => f.key).join('|') !== etat.ordreInitial.filter((k) => cles.has(k)).join('|');
    const utilisees = photosUtilisees();
    const photos = [...enAttente.keys()].filter((c) => utilisees.has(c)).length;
    const retirees = cheminsASupprimer().length;
    const liste = [];
    if (ajoutees.length) liste.push(`fiches ajoutées : ${ajoutees.map((f) => f.key || '(sans clé)').join(', ')}`);
    if (modifiees.length) liste.push(`fiches modifiées : ${modifiees.map((f) => f.key).join(', ')}`);
    if (supprimees.length) liste.push(`fiches supprimées : ${supprimees.join(', ')}`);
    if (ordreChange) liste.push('ordre des fiches modifié');
    if (photos) liste.push(`${photos} photo(s) ajoutée(s)`);
    if (retirees) liste.push(`${retirees} fichier(s) photo supprimé(s)`);
    if (JSON.stringify(etat.reglages) !== etat.reglagesInitiaux) liste.push('réglages modifiés');
    return liste;
  }

  function cheminsASupprimer() {
    const sup = new Set();
    const cles = new Set(etat.entries.map((f) => f.key));
    for (const cle of etat.originaux.keys()) {
      if (cles.has(cle)) continue;
      for (const chemin of etat.fichiers.keys()) if (chemin.startsWith(`photos/${cle}/`)) sup.add(chemin);
    }
    for (const fiche of etat.entries) {
      const original = etat.originaux.get(fiche.key);
      if (!original) continue;
      const dossier = `photos/${fiche.key}/`;
      for (const photo of original.photos || []) {
        if ((fiche.photos || []).includes(photo)) continue;
        if (etat.fichiers.has(photo)) sup.add(photo);
        const radical = D.decouperNom(photo.split('/').pop()).radical;
        for (const chemin of etat.fichiers.keys()) {
          const reste = chemin.slice(dossier.length);
          if (chemin.startsWith(dossier) && !reste.includes('/') && D.decouperNom(reste).radical === radical) sup.add(chemin);
        }
      }
    }
    return [...sup];
  }

  // ---------- Notifications et barre de publication ----------

  const zone = (id) => document.getElementById(id);

  function notifier(texte, type = 'info', details = []) {
    const noeud = zone('notice');
    if (!noeud) return;
    noeud.className = `notice ${type}`;
    noeud.replaceChildren(...[h('span', {}, texte), details.length ? h('ul', {}, details.map((d) => h('li', {}, d))) : null].filter(Boolean));
  }

  function majBarre() {
    const barre = zone('barre');
    if (!barre || !etat) return;
    const liste = changements();
    zone('resume').textContent = liste.length ? `À publier : ${liste.join(' · ')}` : 'Aucune modification en attente.';
    barre.classList.toggle('a-publier', liste.length > 0);
    zone('publier').disabled = occupe || !liste.length;
    zone('annuler').disabled = occupe || !liste.length;
  }

  // ---------- Photos ----------

  async function versJpeg(fichier) {
    const image = await createImageBitmap(fichier);
    const echelle = Math.min(1, TAILLE_WEB / Math.max(image.width, image.height));
    const toile = document.createElement('canvas');
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    const contexte = toile.getContext('2d');
    contexte.fillStyle = '#fff';
    contexte.fillRect(0, 0, toile.width, toile.height);
    contexte.drawImage(image, 0, 0, toile.width, toile.height);
    image.close();
    const blob = await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', QUALITE_WEB));
    if (!blob) throw new Error('encodage JPEG impossible');
    return blob;
  }

  const cheminPris = (chemin) => etat.fichiers.has(chemin) || enAttente.has(chemin);

  async function ajouterPhotos(fiche, fichiers, etatAjout) {
    const erreurs = [];
    let nombre = 0;
    for (const fichier of fichiers) {
      etatAjout.textContent = `Traitement de ${fichier.name} (${++nombre}/${fichiers.length})…`;
      let web;
      try { web = await versJpeg(fichier); } catch (e) { erreurs.push(`${fichier.name} : ${e.message || 'format non lisible par ce navigateur'}`); continue; }
      const { radical } = D.decouperNom(fichier.name);
      let nom = radical;
      for (let i = 2; cheminPris(`photos/${fiche.key}/web/${nom}.jpg`); i++) nom = `${radical}-${i}`;
      const chemin = `photos/${fiche.key}/web/${nom}.jpg`;
      enAttente.set(chemin, { cle: fiche.key, web, url: URL.createObjectURL(web) });
      (fiche.photos ||= []).push(chemin);
    }
    etatAjout.textContent = '';
    if (erreurs.length) notifier(`${erreurs.length} photo(s) ignorée(s).`, 'erreur', erreurs);
  }

  function retirerPhoto(fiche, chemin) {
    fiche.photos = fiche.photos.filter((p) => p !== chemin);
    if (!fiche.photos.length) delete fiche.photos;
    const attente = enAttente.get(chemin);
    if (attente) { URL.revokeObjectURL(attente.url); enAttente.delete(chemin); }
  }

  function deplacer(tableau, index, sens) {
    const cible = index + sens;
    if (cible < 0 || cible >= tableau.length) return;
    [tableau[index], tableau[cible]] = [tableau[cible], tableau[index]];
  }

  // ---------- Vues ----------

  function vueConnexion(erreur) {
    const champIdentifiant = h('input', { type: 'text', id: 'identifiant', autocomplete: 'username', autocapitalize: 'none', required: true });
    const champMotDePasse = h('input', { type: 'password', id: 'motdepasse', autocomplete: 'current-password', required: true });
    const formulaire = h('form', { class: 'carte connexion', onsubmit: async (e) => {
      e.preventDefault();
      const reponse = await fetch('/api/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiant: champIdentifiant.value, motdepasse: champMotDePasse.value })
      }).catch(() => null);
      const resultat = reponse ? await reponse.json().catch(() => ({})) : {};
      if (!reponse?.ok) return vueConnexion(resultat.erreur || 'Connexion impossible.');
      await ouvrirSession();
    } },
    h('h2', {}, 'Connexion'),
    h('p', { class: 'aide' }, 'Espace réservé à la mise à jour du site.'),
    champ('Identifiant', champIdentifiant),
    champ('Mot de passe', champMotDePasse),
    erreur ? h('p', { class: 'notice erreur', role: 'alert' }, erreur) : null,
    h('button', { type: 'submit', class: 'principal' }, 'Se connecter'));
    racine.replaceChildren(formulaire);
  }

  function vueApplication() {
    const onglet = (nom, libelle) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(vue.nom === nom || (nom === 'liste' && vue.nom === 'fiche')), onclick: () => { vue = { nom, recherche: '' }; afficher(); } }, libelle);
    const contenu = vue.nom === 'reglages' ? vueReglages() : vue.nom === 'fiche' ? vueFiche() : vueListe();
    racine.replaceChildren(
      h('div', { class: 'entete-admin' },
        h('p', { class: 'depot', title: `${depot} · ${branche} · ${etat.tete}` }, `Version du site chargée : ${etat.tete.slice(0, 7)}`),
        h('div', { class: 'actions' },
          bouton('Recharger', async () => { if (!changements().length || confirm('Abandonner les modifications en attente ?')) await ouvrirSession(); }),
          bouton('Se déconnecter', async () => { await fetch('/api/session', { method: 'DELETE', credentials: 'same-origin' }).catch(() => null); etat = null; vueConnexion(); }))),
      h('div', { class: 'onglets', role: 'tablist' }, onglet('liste', 'Fiches'), onglet('reglages', 'Réglages')),
      contenu,
      h('div', { class: 'barre', id: 'barre' },
        h('div', { id: 'notice', class: 'notice', role: 'status' }),
        h('p', { id: 'resume' }),
        h('div', { class: 'barre-actions' },
          bouton('Tout annuler', async () => { if (confirm('Abandonner toutes les modifications en attente ?')) await ouvrirSession(); }, { id: 'annuler' }),
          bouton('Publier sur le site', publier, { id: 'publier', class: 'principal' }))));
    majBarre();
  }

  function afficher() {
    if (!etat) return vueConnexion();
    vueApplication();
  }

  // Première photo de la fiche (version en attente si elle vient d'être ajoutée)
  const vignette = (fiche) => {
    const premiere = fiche.photos?.[0];
    return h('span', { class: 'vignette', 'aria-hidden': 'true' },
      premiere ? h('img', { src: enAttente.get(premiere)?.url || premiere, alt: '', loading: 'lazy', decoding: 'async' }) : null);
  };

  function vueListe() {
    const requete = vue.recherche.trim().toLowerCase();
    const filtre = Boolean(requete);
    const lignes = etat.entries.map((fiche, index) => ({ fiche, index })).filter(({ fiche }) => !filtre || [fiche.key, fiche.titre, fiche.sous_titre].join(' ').toLowerCase().includes(requete));
    const liste = h('ol', { class: 'liste' }, lignes.map(({ fiche, index }) => h('li', { class: 'ligne' },
      h('span', { class: 'rang' }, String(index + 1)),
      vignette(fiche),
      h('span', { class: 'intitule' },
        h('strong', {}, [fiche.titre, fiche.sous_titre].filter(Boolean).join(' — ') || '(sans titre)'),
        h('small', {}, fiche.year ? h('span', { class: 'badge' }, String(fiche.year)) : null, fiche.key || '(clé à définir)',
          nouvelles.has(fiche) ? h('span', { class: 'badge nouvelle' }, 'nouvelle') : etat.originaux.has(fiche.key) && D.identiques(etat.originaux.get(fiche.key), fiche) ? null : h('span', { class: 'badge modifiee' }, 'modifiée'))),
      h('span', { class: 'actions' },
        h('span', { class: 'ordre' },
        bouton('↑', () => { deplacer(etat.entries, index, -1); afficher(); }, { 'aria-label': 'Monter', disabled: filtre || index === 0 }),
        bouton('↓', () => { deplacer(etat.entries, index, 1); afficher(); }, { 'aria-label': 'Descendre', disabled: filtre || index === etat.entries.length - 1 })),
        bouton('Modifier', () => { vue = { nom: 'fiche', fiche }; afficher(); }),
        bouton('Supprimer', () => {
          if (!confirm(`Supprimer la fiche « ${fiche.key || fiche.sous_titre} » et ses photos ?`)) return;
          for (const [chemin, p] of [...enAttente]) if (p.cle === fiche.key) { URL.revokeObjectURL(p.url); enAttente.delete(chemin); }
          etat.entries.splice(index, 1);
          afficher();
        }, { class: 'danger' })))));
    return h('section', {},
      h('div', { class: 'outils' },
        h('input', { type: 'search', placeholder: 'Rechercher une fiche…', 'aria-label': 'Rechercher', value: vue.recherche, oninput: (e) => { vue.recherche = e.target.value; const pos = e.target.selectionStart; afficher(); const champRecherche = racine.querySelector('input[type=search]'); champRecherche.focus(); champRecherche.setSelectionRange(pos, pos); } }),
        bouton('Nouvelle fiche', () => {
          const fiche = { key: '', year: new Date().getFullYear(), sous_titre: '', details: [] };
          nouvelles.add(fiche);
          etat.entries.unshift(fiche);
          vue = { nom: 'fiche', fiche };
          afficher();
        }, { class: 'principal' })),
      h('p', { class: 'aide compte' }, filtre ? `${lignes.length} fiche(s) trouvée(s) sur ${etat.entries.length} · le changement d’ordre est désactivé pendant une recherche.` : `${etat.entries.length} fiches · l’ordre de la liste est celui du site.`),
      liste);
  }

  function vueFiche() {
    const fiche = vue.fiche;
    const nouvelle = nouvelles.has(fiche);
    const apercuCle = h('code', {}, fiche.key || '—');
    const grille = h('div', { class: 'photos' });
    const etatAjout = h('p', { class: 'aide', role: 'status' });
    let champAnnee;
    let champSlug;
    let slugManuel = false;
    const slugAuto = () => {
      if (!nouvelle || slugManuel || fiche.photos?.length) return;
      champSlug.value = D.slug([fiche.titre, fiche.sous_titre].filter(Boolean).join(' '));
      recalculer();
    };
    const cleValide = () => !nouvelle || RE_CLE.test(fiche.key);
    const recalculer = () => {
      if (!nouvelle) return;
      const radical = D.slug(champSlug.value);
      fiche.key = Number.isInteger(fiche.year) && radical ? `${fiche.year}-${radical}` : '';
      apercuCle.textContent = fiche.key || '—';
      champFichiers.disabled = !cleValide();
    };
    const champFichiers = h('input', { type: 'file', multiple: true, accept: 'image/*,.heic,.heif', disabled: !cleValide(), onchange: async (e) => {
      const choisis = [...e.target.files];
      e.target.value = '';
      champFichiers.disabled = true;
      try { await ajouterPhotos(fiche, choisis, etatAjout); } catch (erreur) { notifier(`Échec de l’ajout des photos : ${erreur.message}`, 'erreur'); }
      rendrePhotos();
      majBarre();
    } });

    function rendrePhotos() {
      const verrou = nouvelle && Boolean(fiche.photos?.length);
      if (nouvelle) {
        champAnnee.disabled = verrou;
        champSlug.disabled = verrou;
      }
      champFichiers.disabled = !cleValide();
      grille.replaceChildren(...(fiche.photos || []).map((chemin, index, toutes) => {
        const attente = enAttente.get(chemin);
        return h('figure', {},
          h('img', { src: attente ? attente.url : chemin, alt: '', loading: 'lazy', decoding: 'async' }),
          h('figcaption', {}, h('span', { class: 'numero' }, String(index + 1)), chemin.split('/').pop(), attente ? h('span', { class: 'badge nouvelle' }, 'nouvelle') : null),
          h('div', { class: 'actions' },
            bouton('←', () => { deplacer(fiche.photos, index, -1); rendrePhotos(); majBarre(); }, { 'aria-label': 'Reculer', disabled: index === 0 }),
            bouton('→', () => { deplacer(fiche.photos, index, 1); rendrePhotos(); majBarre(); }, { 'aria-label': 'Avancer', disabled: index === toutes.length - 1 }),
            bouton('Retirer', () => { retirerPhoto(fiche, chemin); rendrePhotos(); majBarre(); }, { class: 'danger' })));
      }));
    }

    const texte = (nomChamp, optionnel) => (e) => {
      const valeur = e.target.value.trim();
      if (optionnel && !valeur) delete fiche[nomChamp]; else fiche[nomChamp] = optionnel ? valeur : e.target.value;
      majBarre();
    };

    champAnnee = h('input', { type: 'number', min: '1900', max: '2100', value: fiche.year ?? '', disabled: !nouvelle, oninput: (e) => {
      const ancienne = String(fiche.year ?? '');
      fiche.year = e.target.value === '' ? undefined : Number(e.target.value);
      if (nouvelle && champsDetails.date === ancienne) { champsDetails.date = e.target.value; champDate.value = e.target.value; majDetails(); }
      recalculer();
      majBarre();
    } });
    if (nouvelle) {
      champSlug = h('input', { type: 'text', placeholder: 'ex. fondation-carmignac', oninput: () => { slugManuel = true; recalculer(); majBarre(); } });
    }
    const champsDetails = D.lireDetails(fiche.details);
    if (nouvelle && !fiche.details.length) { champsDetails.date = String(fiche.year ?? ''); fiche.details = D.ecrireDetails(champsDetails); }
    const majDetails = () => { fiche.details = D.ecrireDetails(champsDetails); majBarre(); };
    const champDate = h('input', { type: 'text', value: champsDetails.date, placeholder: 'ex. 2026', oninput: (e) => { champsDetails.date = e.target.value; majDetails(); } });
    const ligneLibre = (cle, libelle, exemple) => champ(libelle, h('input', { type: 'text', value: champsDetails[cle], placeholder: exemple, oninput: (e) => { champsDetails[cle] = e.target.value; majDetails(); } }));
    const champCredit = h('input', { type: 'text', value: champsDetails.credit, placeholder: 'ex. Blandine Soulage', oninput: (e) => { champsDetails.credit = e.target.value; majDetails(); }, onchange: (e) => { e.target.value = D.normaliserCredit(e.target.value); } });
    const zoneTechniques = h('div', {});
    let nouvelleTechnique = false;
    function rendreTechniques() {
      const choisies = champsDetails.techniques;
      const dejaChoisie = (t) => choisies.some((c) => c.toLocaleLowerCase('fr') === t.toLocaleLowerCase('fr'));
      const connues = etat.reglages.techniques.filter((t) => !dejaChoisie(t));
      const ajouter = (texte) => {
        for (const t of D.normaliserTechniques(texte)) {
          const connue = etat.reglages.techniques.find((k) => k.toLocaleLowerCase('fr') === t.toLocaleLowerCase('fr'));
          if (!connue) etat.reglages.techniques.push(t);
          if (dejaChoisie(t)) continue;
          // Rangée à sa place dans l'ordre du menu (Sérigraphie, Transfert à sec…), pas à la fin.
          const rang = (x) => etat.reglages.techniques.findIndex((k) => k.toLocaleLowerCase('fr') === x.toLocaleLowerCase('fr'));
          const place = choisies.findIndex((c) => rang(c) > rang(connue || t)); // une technique absente du menu reste où elle est
          if (place < 0) choisies.push(connue || t); else choisies.splice(place, 0, connue || t);
        }
        nouvelleTechnique = false;
        majDetails();
        rendreTechniques();
      };
      const menu = h('select', { 'aria-label': 'Ajouter une technique', onchange: (e) => {
        if (e.target.value === '__nouvelle__') { nouvelleTechnique = true; rendreTechniques(); zoneTechniques.querySelector('.technique-nouvelle input').focus(); } else if (e.target.value) ajouter(e.target.value);
      } },
      h('option', { value: '' }, 'Ajouter une technique…'),
      connues.map((t) => h('option', { value: t }, t)),
      h('option', { value: '__nouvelle__' }, 'Autre technique (ajoutée au menu)…'));
      const saisie = h('input', { type: 'text', placeholder: 'Nom de la technique', 'aria-label': 'Nouvelle technique', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(saisie.value); } } });
      zoneTechniques.replaceChildren(...[
        choisies.length ? h('ol', { class: 'techniques-choisies' }, choisies.map((t, index) => h('li', {},
          h('span', {}, t),
          bouton('←', () => { deplacer(choisies, index, -1); majDetails(); rendreTechniques(); }, { 'aria-label': `Monter ${t}`, disabled: index === 0 }),
          bouton('→', () => { deplacer(choisies, index, 1); majDetails(); rendreTechniques(); }, { 'aria-label': `Descendre ${t}`, disabled: index === choisies.length - 1 }),
          bouton('Retirer', () => { choisies.splice(index, 1); majDetails(); rendreTechniques(); }, { class: 'danger', 'aria-label': `Retirer ${t}` })))) : null,
        h('div', { class: 'technique-menu' }, menu, bouton('Modifier le menu', () => { vue = { nom: 'reglages', recherche: '' }; afficher(); })),
        nouvelleTechnique ? h('div', { class: 'technique-nouvelle' }, saisie, bouton('Ajouter', () => ajouter(saisie.value)), bouton('Annuler', () => { nouvelleTechnique = false; rendreTechniques(); })) : null].filter(Boolean));
    }
    rendreTechniques();
    const formulaire = h('div', { class: 'carte' },
      h('button', { type: 'button', class: 'retour', onclick: () => { vue = { nom: 'liste', recherche: '' }; afficher(); } }, '← Retour à la liste'),
      h('h2', {}, fiche.sous_titre || 'Nouvelle fiche'),
      h('div', { class: 'grille-champs' },
        champ('Année', champAnnee, nouvelle ? null : 'Non modifiable (elle fait partie de la clé et du dossier photos).'),
        nouvelle ? champ('Identifiant (slug)', champSlug, 'Rempli d’après le titre et le sous-titre, modifiable. Lettres, chiffres et tirets. Non modifiable après ajout de photos.') : null,
        champ('Clé', h('p', { class: 'cle' }, apercuCle)),
        champ('Date d’ouverture', h('input', { type: 'date', value: fiche.openingDate || '', oninput: (e) => { if (e.target.value) fiche.openingDate = e.target.value; else delete fiche.openingDate; majBarre(); } })),
        champ('Titre (lieu / institution, facultatif)', h('input', { type: 'text', value: fiche.titre || '', placeholder: 'ex. Château d’Aubenas', oninput: (e) => { texte('titre', true)(e); slugAuto(); } })),
        champ('Sous-titre', h('input', { type: 'text', value: fiche.sous_titre || '', placeholder: 'ex. Parcours permanent', oninput: (e) => { texte('sous_titre', false)(e); slugAuto(); } }))),
      h('fieldset', { class: 'informations' },
        h('legend', {}, 'Informations affichées sur la fiche'),
        champ('Date affichée', champDate, 'Généralement l’année (ex. 2026). Laisser vide pour ne rien afficher.'),
        champsDetails.texte.length ? champ('Texte existant (affiché sur la fiche)', h('textarea', { rows: '3', oninput: (e) => { champsDetails.texte = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean); majDetails(); } }, champsDetails.texte.join('\n')), 'Ancien texte de la fiche, conservé ; effacer le contenu pour le supprimer.') : null,
        groupe('Technique(s)', zoneTechniques, 'Choisir dans le menu ou ajouter une nouvelle technique (elle rejoint le menu). Elles s’affichent séparées par un tiret (ex. Sérigraphie - Papier peint).'),
        ligneLibre('commissariat', 'Commissariat', 'ex. Anne Dupont et Paul Martin'),
        ligneLibre('scenographie', 'Scénographie', 'ex. Atelier Martin'),
        ligneLibre('graphisme', 'Graphisme', 'ex. Studio Dupont'),
        champ('Crédit photographique', champCredit, 'Nom du ou de la photographe : © est ajouté automatiquement (©Adagp, Paris, <année> se saisit à la suite si cité).'),
        champsDetails.autres.length ? champ('Autres lignes (conservées, non affichées)', h('textarea', { rows: '3', oninput: (e) => { champsDetails.autres = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean); majDetails(); } }, champsDetails.autres.join('\n')), 'Lignes d’anciennes fiches que le site n’affiche pas ; les supprimer ici si elles sont inutiles.') : null),
      h('h3', {}, 'Photos'),
      h('p', { class: 'aide' }, 'Seule la version web (2560 px, JPEG), générée ici, est envoyée ; les originaux restent sur votre ordinateur. Une photo retirée est supprimée du dépôt.'),
      champ('Ajouter des photos', h('span', { class: 'depot-photos' }, champFichiers, h('span', { class: 'depot-texte' }, h('strong', {}, 'Choisir des photos'), ' ou les glisser ici')), nouvelle ? 'Disponible dès que l’année et l’identifiant (ou le sous-titre) sont renseignés.' : null),
      etatAjout,
      grille);
    rendrePhotos();
    return formulaire;
  }

  function zoneListeTechniques() {
    const zoneListe = h('div', {});
    const rendre = () => {
      const liste = etat.reglages.techniques;
      const saisie = h('input', { type: 'text', placeholder: 'Nouvelle technique', 'aria-label': 'Nouvelle technique du menu', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } } });
      function ajouter() {
        for (const t of D.normaliserTechniques(saisie.value)) if (!liste.some((k) => k.toLocaleLowerCase('fr') === t.toLocaleLowerCase('fr'))) liste.push(t);
        majBarre();
        rendre();
      }
      zoneListe.replaceChildren(
        liste.length ? h('ul', { class: 'techniques-choisies' }, liste.map((t, index) => h('li', {},
          h('span', {}, t),
          bouton('←', () => { deplacer(liste, index, -1); majBarre(); rendre(); }, { 'aria-label': `Monter ${t}`, disabled: index === 0 }),
          bouton('→', () => { deplacer(liste, index, 1); majBarre(); rendre(); }, { 'aria-label': `Descendre ${t}`, disabled: index === liste.length - 1 }),
          bouton('Supprimer du menu', () => { liste.splice(index, 1); majBarre(); rendre(); }, { class: 'danger', 'aria-label': `Supprimer ${t} du menu` })))) : h('p', { class: 'aide' }, 'Menu vide.'),
        h('div', { class: 'technique-nouvelle' }, saisie, bouton('Ajouter au menu', ajouter)));
    };
    rendre();
    return zoneListe;
  }

  function vueReglages() {
    const r = etat.reglages;
    const saisie = (nomChamp, type = 'text') => h('input', { type, value: r[nomChamp] ?? '', oninput: (e) => { r[nomChamp] = type === 'number' ? Number(e.target.value) : e.target.value; majBarre(); } });
    return h('section', { class: 'carte' },
      h('h2', {}, 'Réglages du site'),
      h('h3', {}, 'Catalogue'),
      champ('Première année avec son bouton de filtre', saisie('premiereAnneeRecente', 'number'), 'Les années antérieures et les projets sans année vont dans « Archives ».'),
      h('h3', {}, 'Techniques proposées dans les fiches'),
      h('p', { class: 'aide' }, 'Menu des fiches. Supprimer une technique du menu ne la retire pas des fiches qui l’utilisent déjà.'),
      zoneListeTechniques(),
      h('h3', {}, 'Contact'),
      h('div', { class: 'grille-champs' },
        champ('Nom', saisie('nom')),
        champ('Téléphone', saisie('telephone')),
        champ('E-mail', saisie('email'))),
      champ('Adresse (une ligne par ligne d’adresse)', h('textarea', { rows: '3', oninput: (e) => { r.adresse = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean); majBarre(); } }, r.adresse.join('\n'))),
      h('h3', {}, 'Formulaire de contact (Web3Forms)'),
      h('div', { class: 'grille-champs' },
        champ('Clé publique', saisie('cle')),
        champ('Objet des e-mails', saisie('objet'))));
  }

  // ---------- Publication ----------

  async function publier() {
    if (occupe) return;
    const liste = changements();
    if (!liste.length) return;
    const erreurs = D.valider(etat.entries, new Set([...etat.fichiers.keys(), ...enAttente.keys()]));
    let config;
    try { config = D.ecrireConfig(etat.configTexte, etat.reglages); } catch (e) { erreurs.push(e.message); }
    if (erreurs.length) return notifier('Publication impossible : corrigez les points suivants.', 'erreur', erreurs);

    occupe = true;
    majBarre();
    try {
      notifier('Vérification de la branche…');
      const ref = await gh(`/git/ref/heads/${encodeURI(branche)}`);
      if (ref.object.sha !== etat.tete) throw new Error('Le dépôt a changé depuis le chargement (modification de quelqu’un d’autre). Rechargez avant de publier.');

      const noeuds = [];
      const catalogue = D.ecrireCatalogue(etat.entete, etat.entries, etat.originaux);
      if (catalogue !== etat.catalogueTexte) noeuds.push({ path: 'data/catalogue.js', mode: '100644', type: 'blob', content: catalogue });
      if (config !== etat.configTexte) noeuds.push({ path: 'assets/js/config.js', mode: '100644', type: 'blob', content: config });

      const utilisees = photosUtilisees();
      const aEnvoyer = [...enAttente.entries()].filter(([chemin]) => utilisees.has(chemin)).map(([chemin, p]) => [chemin, p.web]);
      let faits = 0;
      for (const [chemin, blob] of aEnvoyer) {
        notifier(`Envoi des photos (${++faits}/${aEnvoyer.length})…`);
        const { sha } = await gh('/git/blobs', { method: 'POST', body: { content: await versBase64(blob), encoding: 'base64' } });
        noeuds.push({ path: chemin, mode: '100644', type: 'blob', sha });
      }
      for (const chemin of cheminsASupprimer()) noeuds.push({ path: chemin, mode: '100644', type: 'blob', sha: null });

      notifier('Création du commit…');
      const commitParent = await gh(`/git/commits/${etat.tete}`);
      const arbre = await gh('/git/trees', { method: 'POST', body: { base_tree: commitParent.tree.sha, tree: noeuds } });
      const message = `Admin : mise à jour du site\n\n${liste.map((l) => `- ${l}`).join('\n')}`;
      const commit = await gh('/git/commits', { method: 'POST', body: { message, tree: arbre.sha, parents: [etat.tete] } });
      await gh(`/git/refs/heads/${encodeURI(branche)}`, { method: 'PATCH', body: { sha: commit.sha } });

      await charger();
      occupe = false;
      afficher();
      const lien = h('a', { href: `https://github.com/${depot}/commit/${commit.sha}`, target: '_blank', rel: 'noopener' }, commit.sha.slice(0, 7));
      notifier('', 'succes');
      zone('notice').replaceChildren('Publié (commit ', lien, '). Le site sera à jour dans environ une minute.');
    } catch (e) {
      occupe = false;
      majBarre();
      notifier(`Échec : ${e.message}`, 'erreur');
    }
  }

  async function ouvrirSession() {
    racine.replaceChildren(h('p', { class: 'aide', role: 'status' }, 'Chargement du dépôt…'));
    try {
      await charger();
      afficher();
    } catch (e) {
      etat = null;
      vueConnexion(e.message);
    }
  }

  window.addEventListener('beforeunload', (e) => { if (etat && changements().length) { e.preventDefault(); e.returnValue = ''; } });

  window.addEventListener('DOMContentLoaded', () => {
    depot = window.oeilConfig.admin.depot;
    branche = window.oeilConfig.admin.branche;
    localStorage.removeItem(ANCIEN_JETON);
    fetch('/api/session', { credentials: 'same-origin' })
      .then((reponse) => reponse.json())
      .then(({ connecte }) => (connecte ? ouvrirSession() : vueConnexion()))
      .catch(() => vueConnexion());
  });
})();

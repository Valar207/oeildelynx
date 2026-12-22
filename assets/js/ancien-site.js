// Copie consultable de l'ancien site (https://oeildelynx.fr), affichée sur l'accueil sous la barre des années.
// Données : window.oeilAncienSite (data/ancien-site.js, généré par tools/ancien-site.py).
// Adresses : index.html?ancien (grille de l'ancien accueil), index.html?ancien=<slug> (un projet).
// Les anciennes adresses WordPress (?portfolio=<slug>) ouvrent le même projet.
(() => {
  const projets = window.oeilAncienSite || [];
  const { titreRecents } = window.oeilConfig.ancienSite;
  const NB_RECENTS = 12; // l'ancien site montrait les 12 derniers projets sous chaque fiche
  const vue = document.querySelector('#ancien-site');
  const grilleNouveauSite = document.querySelector('#expositions .feature-grid');
  if (!vue || !grilleNouveauSite) return;

  const element = (balise, attributs = {}, ...enfants) => {
    const noeud = document.createElement(balise);
    Object.entries(attributs).forEach(([nom, valeur]) => {
      if (nom === 'texte') noeud.textContent = valeur;
      else if (nom.startsWith('on')) noeud.addEventListener(nom.slice(2), valeur);
      else noeud.setAttribute(nom, valeur);
    });
    noeud.append(...enfants.filter(Boolean));
    return noeud;
  };

  const adresse = (slug) => (slug ? `index.html?ancien=${encodeURIComponent(slug)}` : 'index.html?ancien');
  const slugDemande = () => {
    const parametres = new URLSearchParams(window.location.search);
    return parametres.get('ancien') || parametres.get('portfolio') || '';
  };

  // Lien interne : change l'adresse sans recharger la page.
  const lien = (slug, attributs, ...enfants) => element('a', {
    href: adresse(slug),
    ...attributs,
    onclick: (evenement) => {
      if (evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.button > 0) return;
      evenement.preventDefault();
      history.pushState({ ancien: slug }, '', adresse(slug));
      afficher(slug);
      window.scrollTo({ top: 0 });
    }
  }, ...enfants);

  const vignette = (projet) => element('div', { class: 'ancien-vignette' },
    lien(projet.slug, { class: 'ancien-vignette-image', title: projet.titre },
      element('img', { src: projet.vignette, alt: projet.titre, width: '145', height: '145', loading: 'lazy', decoding: 'async' })),
    element('h2', {}, lien(projet.slug, { texte: projet.titre })));

  const grille = (liste) => element('div', { class: 'ancien-grille' }, ...liste.map(vignette));

  // Diaporama comme sur l'ancien site : fondu, clic sur la photo = photo suivante, numéros dessous.
  function diaporama(projet) {
    let courante = 0;
    const photos = projet.photos.map((src, index) => element('img', {
      src, alt: `${projet.titre} — photo ${index + 1}`, class: index === 0 ? 'active' : '', decoding: 'async', loading: index === 0 ? 'eager' : 'lazy'
    }));
    const numeros = projet.photos.map((_, index) => element('button', {
      type: 'button', class: index === 0 ? 'active' : '', texte: String(index + 1), 'aria-label': `Photo ${index + 1}`, onclick: () => montrer(index)
    }));
    function montrer(index) {
      courante = (index + photos.length) % photos.length;
      photos.forEach((photo, i) => photo.classList.toggle('active', i === courante));
      numeros.forEach((numero, i) => {
        numero.classList.toggle('active', i === courante);
        numero.setAttribute('aria-current', i === courante ? 'true' : 'false');
      });
    }
    const scene = element('button', {
      type: 'button', class: 'ancien-scene', 'aria-label': 'Photo suivante', onclick: () => montrer(courante + 1)
    }, ...photos);
    montrer(0);
    return element('div', { class: 'ancien-diaporama' }, scene, photos.length > 1 ? element('nav', { class: 'ancien-numeros', 'aria-label': 'Photos' }, ...numeros) : null);
  }

  function fiche(projet) {
    const texte = element('div', { class: 'ancien-texte' },
      element('h2', { texte: projet.titre }),
      element('p', { class: 'ancien-separateur', texte: '—', 'aria-hidden': 'true' }),
      ...projet.texte.map((lignes) => element('p', {}, ...lignes.flatMap((ligne, i) => {
        // Ligne avec lien externe (ex. éditeur) : { texte, lien }, ouvert dans un nouvel onglet
        const contenu = typeof ligne === 'string' ? ligne : element('a', { href: ligne.lien, target: '_blank', rel: 'noreferrer', texte: ligne.texte });
        return i ? [element('br'), contenu] : [contenu];
      }))));
    return element('div', { class: 'ancien-fiche' },
      element('article', { class: 'ancien-projet', 'aria-label': projet.titre }, texte, diaporama(projet)),
      element('section', { class: 'ancien-recents', 'aria-label': titreRecents },
        element('h3', { texte: titreRecents }),
        grille(projets.slice(0, NB_RECENTS))));
  }

  function afficher(slug) {
    const projet = projets.find((p) => p.slug === slug);
    vue.replaceChildren(projet ? fiche(projet) : grille(projets));
    vue.dataset.vue = projet ? 'projet' : 'accueil';
    document.title = projet ? `${projet.titre} — Ancien site — Oeil de Lynx` : 'Ancien site — Oeil de Lynx';
  }

  const titreInitial = document.title;
  window.oeilAncienSiteVue = Object.freeze({
    // Appelé par index.js au clic sur le bouton « Ancien site ».
    ouvrir(slug = slugDemande()) {
      grilleNouveauSite.hidden = true;
      vue.hidden = false;
      afficher(slug);
      if (!new URLSearchParams(window.location.search).has('ancien') && !slug) history.pushState({ ancien: '' }, '', adresse(''));
    },
    // Appelé par index.js au clic sur une année, « Archives » ou ×.
    fermer() {
      if (vue.hidden) return;
      vue.hidden = true;
      vue.replaceChildren();
      grilleNouveauSite.hidden = false;
      document.title = titreInitial;
      if (slugDemande() || new URLSearchParams(window.location.search).has('ancien')) history.pushState({}, '', 'index.html');
    },
    demande: () => new URLSearchParams(window.location.search).has('ancien') || Boolean(slugDemande())
  });

  // Retour / Suivant du navigateur.
  window.addEventListener('popstate', () => {
    const bouton = document.querySelector('.project-filter[data-year="ancien"]');
    if (window.oeilAncienSiteVue.demande()) {
      bouton?.setAttribute('aria-pressed', 'true');
      grilleNouveauSite.hidden = true;
      vue.hidden = false;
      afficher(slugDemande());
    } else if (!vue.hidden) {
      bouton?.setAttribute('aria-pressed', 'false');
      vue.hidden = true;
      vue.replaceChildren();
      grilleNouveauSite.hidden = false;
      document.title = titreInitial;
    }
  });
})();

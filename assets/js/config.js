// Réglages partagés par toutes les pages : une seule source, à modifier ici uniquement.
window.oeilConfig = Object.freeze({
  // Première année affichée comme bouton de filtre ; les années antérieures (et les projets sans année) vont dans « Archives ».
  premiereAnneeRecente: 2024,

  // Techniques proposées dans le menu des fiches de l'administration (modifiable dans Réglages). Les fiches gardent leurs propres techniques.
  techniques: Object.freeze([
    'Sérigraphie',
    'Transfert à sec',
    'Lettrage adhésif',
    'Peinture au pochoir',
    'Papier peint',
    'Impression directe sur support',
    'Lettres en volume',
    'Toile tendue'
  ]),

  // Coordonnées affichées dans le bloc Contact (accueil et fiches projet).
  contact: Object.freeze({
    nom: 'Oeil de Lynx',
    adresse: Object.freeze(['21 rue Poulin', '93100 Montreuil']),
    telephone: '01 55 86 31 49',
    email: 'oeil2lynxsarl@gmail.com'
  }),

  // Formulaire de contact : envoyé par Web3Forms vers contact.email.
  // La clé (publique, sans risque dans le code) se crée sur web3forms.com avec l'adresse contact.email.
  formulaire: Object.freeze({
    adresseEnvoi: 'https://api.web3forms.com/submit',
    cle: '12a977fa-0328-4d45-968e-6c4f227b1e83',
    objet: 'Message envoyé depuis le site Oeil de Lynx'
  }),

  // Copie de l'ancien site (data/ancien-site.js) : bouton placé après les années, sur l'accueil et les fiches.
  ancienSite: Object.freeze({
    bouton: 'Ancien site'
  }),

  // Page d'administration (admin.html) : dépôt GitHub et branche où elle publie (chaque push sur main met le site en ligne).
  admin: Object.freeze({
    depot: 'Valar207/oeildelynx',
    branche: 'main'
  })
});

// Vrai si un projet de cette année doit être rangé dans les archives.
// Croix × de la barre des années : y a-t-il une page précédente sur le site (étape interne
// de l'historique, ou page d'origine du même site) ? Sinon la croix ne quitte pas le site.
window.oeilPagePrecedente = () => {
  if (history.state) return true;
  try {
    return Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin
      && history.length > 1;
  } catch {
    return false;
  }
};
window.oeilEstArchive = (year) => !year || Number(year) < window.oeilConfig.premiereAnneeRecente;

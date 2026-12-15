// Bloc Contact partagé : coordonnées, carte et formulaire, construits dans chaque élément [data-contact].
// Les données viennent de window.oeilConfig (assets/js/config.js).
(() => {
  const { contact, formulaire } = window.oeilConfig;
  const adressePostale = [...contact.adresse].join(', ');

  const element = (balise, attributs = {}, ...enfants) => {
    const noeud = document.createElement(balise);
    Object.entries(attributs).forEach(([nom, valeur]) => {
      if (nom === 'texte') noeud.textContent = valeur;
      else noeud.setAttribute(nom, valeur);
    });
    noeud.append(...enfants);
    return noeud;
  };

  const coordonnees = () => element('address', { class: 'contact-coordonnees' },
    element('span', { texte: contact.nom }),
    ...contact.adresse.map((ligne) => element('span', { texte: ligne })),
    element('a', { href: `tel:+33${contact.telephone.replace(/\D/g, '').slice(1)}`, texte: contact.telephone }),
    element('a', { href: `mailto:${contact.email}`, texte: contact.email }));

  // La carte Google se dimensionne à son chargement : on ne la charge que lorsque le bloc est visible
  // (le panneau Contact est caché au départ), sinon elle reste minuscule.
  const carte = () => {
    const iframe = element('iframe', {
      title: `Plan d’accès : ${adressePostale}`,
      referrerpolicy: 'no-referrer-when-downgrade'
    });
    const cadre = element('div', { class: 'contact-carte' }, iframe);
    const observateur = new IntersectionObserver((entrees) => {
      if (!entrees.some((entree) => entree.isIntersecting)) return;
      iframe.src = `https://maps.google.com/maps?q=${encodeURIComponent(`${contact.nom}, ${adressePostale}`)}&hl=fr&output=embed`;
      observateur.disconnect();
    });
    observateur.observe(cadre);
    return cadre;
  };

  const champ = (id, libelle, controle) => element('div', { class: 'contact-champ' },
    element('label', { for: id, texte: libelle }), controle);

  const formulaireContact = (numero) => {
    const id = (nom) => `contact-${nom}-${numero}`;
    const statut = element('p', { class: 'contact-statut', role: 'status', 'aria-live': 'polite' });
    const bouton = element('button', { class: 'contact-envoyer', type: 'submit', texte: 'Envoyer' });
    const form = element('form', { class: 'contact-formulaire', novalidate: '' },
      champ(id('nom'), 'Nom', element('input', { id: id('nom'), name: 'name', type: 'text', autocomplete: 'name', required: '' })),
      champ(id('email'), 'E-mail', element('input', { id: id('email'), name: 'email', type: 'email', autocomplete: 'email', inputmode: 'email', required: '' })),
      champ(id('message'), 'Message', element('textarea', { id: id('message'), name: 'message', rows: '6', required: '' })),
      // Piège à robots : invisible pour les visiteurs, un robot le coche et son envoi est refusé.
      element('input', { class: 'contact-piege', name: 'botcheck', type: 'checkbox', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' }),
      element('div', { class: 'contact-actions' }, bouton, statut));

    const annoncer = (texte, etat) => {
      statut.textContent = texte;
      statut.dataset.etat = etat;
    };
    const echec = () => annoncer(`L’envoi a échoué. Écrivez-nous directement à ${contact.email}.`, 'erreur');

    form.addEventListener('submit', async (evenement) => {
      evenement.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      if (!formulaire.cle) {
        echec();
        return;
      }
      const donnees = new FormData(form);
      donnees.append('access_key', formulaire.cle);
      donnees.append('subject', formulaire.objet);
      donnees.append('from_name', contact.nom);
      bouton.disabled = true;
      annoncer('Envoi en cours…', 'envoi');
      try {
        const reponse = await fetch(formulaire.adresseEnvoi, { method: 'POST', headers: { Accept: 'application/json' }, body: donnees });
        const resultat = await reponse.json().catch(() => ({}));
        if (!reponse.ok || !resultat.success) throw new Error(resultat.message || reponse.status);
        form.reset();
        annoncer('Votre message a bien été envoyé.', 'envoye');
      } catch {
        echec();
      } finally {
        bouton.disabled = false;
      }
    });
    return form;
  };

  document.querySelectorAll('[data-contact]').forEach((conteneur, numero) => {
    conteneur.replaceChildren(
      element('div', { class: 'contact-infos' }, coordonnees(), carte()),
      formulaireContact(numero));
  });
})();

// Bloc Contact partagé : coordonnées à gauche, formulaire à droite, construits dans chaque élément [data-contact].
// Les données viennent de window.oeilConfig (assets/js/config.js).
(() => {
  const { contact, formulaire } = window.oeilConfig;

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
      element('div', { class: 'contact-infos' }, coordonnees()),
      formulaireContact(numero));
  });
})();

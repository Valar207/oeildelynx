const featureGrid = document.querySelector('.feature-grid');
      const projectFilters = document.querySelector('.project-filters');
      const requestedYear = new URLSearchParams(window.location.search).get('year');
      const yearOf = (project) => (project.year ? String(project.year) : null);
      const setProjectHeading = (heading, project) => {
        const nodes = [];
        if (project.titre) {
          const institution = document.createElement('span');
          institution.textContent = project.titre;
          const exhibition = document.createElement('em');
          exhibition.textContent = project.sous_titre;
          nodes.push(institution, exhibition);
        } else {
          nodes.push(document.createTextNode(project.sous_titre));
        }
        heading.replaceChildren(...nodes);
      };

      // Tri : année décroissante, puis openingDate décroissante (fiches sans date en fin d’année).
      const sortedProjects = [...window.oeilCatalogue].sort((first, second) =>
        (Number(second.year) || 0) - (Number(first.year) || 0)
        || (second.openingDate ?? '').localeCompare(first.openingDate ?? ''));
      const cards = sortedProjects.map((project) => {
        const card = document.createElement('a');
        card.className = 'feature-card';
        card.dataset.year = yearOf(project) || 'undated';
        card.href = `project.html?${new URLSearchParams({ project: project.key })}`;

        const image = document.createElement('div');
        image.className = 'image-wrap';
        image.setAttribute('aria-hidden', 'true');

        if (project.photos?.length) {
          const thumbnail = document.createElement('img');
          thumbnail.src = project.photos[0];
          thumbnail.alt = '';
          thumbnail.loading = 'lazy';
          thumbnail.decoding = 'async';
          image.append(thumbnail);
        }

        const body = document.createElement('div');
        body.className = 'card-body';

        const heading = document.createElement('h3');
        setProjectHeading(heading, project);

        body.append(heading);
        card.append(image, body);
        featureGrid.append(card);
        return card;
      });

      const availableYears = [...new Set(cards
        .map((card) => card.dataset.year)
        .filter((year) => year !== 'undated'))]
        .sort((first, second) => Number(second) - Number(first));
      const recentYears = availableYears.filter((year) => !window.oeilEstArchive(year));
      const archivedYears = availableYears.filter((year) => window.oeilEstArchive(year));
      const hasUndatedProjects = cards.some((card) => card.dataset.year === 'undated');
      const filters = [
        ...recentYears.map((year) => ({ label: year, year })),
        ...(archivedYears.length || hasUndatedProjects ? [{ label: 'Archives', year: 'archive' }] : []),
        // Copie de l'ancien site (assets/js/ancien-site.js), affichée à la place de la grille.
        ...(window.oeilAncienSiteVue ? [{ label: window.oeilConfig.ancienSite.bouton, year: 'ancien' }] : [])
      ];

      filters.forEach(({ label, year }) => {
        const button = document.createElement('button');
        button.className = 'project-filter';
        button.type = 'button';
        button.textContent = label;
        button.dataset.year = year;
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
          if (year === 'ancien') {
            marquerFiltre(year);
            window.oeilAncienSiteVue.accueil();
            window.scrollTo({ top: 0 });
            return;
          }
          // Chaque filtre est une étape de l'historique : la croix × et « Retour » y reviennent.
          const adresse = `index.html?year=${encodeURIComponent(year)}`;
          if (new URLSearchParams(window.location.search).get('year') !== year) history.pushState({ annee: year }, '', adresse);
          appliquerFiltre(year);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        projectFilters.append(button);
      });

      function marquerFiltre(year) {
        projectFilters.querySelectorAll('.project-filter').forEach((filter) => {
          filter.setAttribute('aria-pressed', filter.dataset.year === year ? 'true' : 'false');
        });
      }

      // Affiche les cartes de l'année demandée (null = toutes) et ferme l'ancien site.
      function appliquerFiltre(year) {
        marquerFiltre(year);
        window.oeilAncienSiteVue?.fermer();
        cards.forEach((card) => {
          const matchesYear = year === 'archive'
            ? card.dataset.year === 'undated' || window.oeilEstArchive(card.dataset.year)
            : card.dataset.year === year;
          card.hidden = Boolean(year) && !matchesYear;
        });
      }

      // Retour / Suivant du navigateur entre filtres (l'ancien site gère ses propres adresses).
      window.addEventListener('popstate', () => {
        if (window.oeilAncienSiteVue?.demande()) return;
        appliquerFiltre(new URLSearchParams(window.location.search).get('year'));
      });

      const resetFilter = document.createElement('button');
      resetFilter.className = 'project-filter-reset';
      resetFilter.type = 'button';
      const resetIcon = document.createElement('span');
      resetIcon.textContent = '×';
      resetFilter.append(resetIcon);
      resetFilter.setAttribute('aria-label', 'Revenir à la page précédente');
      // × = page précédente du site (filtre, fiche, ancien site…) ; sans page précédente
      // sur le site (arrivée directe), elle retire seulement le filtre.
      resetFilter.addEventListener('click', () => {
        if (window.oeilPagePrecedente()) {
          history.back();
          return;
        }
        if (window.location.search) history.replaceState(null, '', 'index.html');
        appliquerFiltre(null);
      });
      projectFilters.append(resetFilter);

      const requestedYearFilter = [...projectFilters.querySelectorAll('.project-filter')]
        .find((button) => button.dataset.year === requestedYear || button.textContent === requestedYear);
      if (window.oeilAncienSiteVue?.demande()) {
        projectFilters.querySelector('.project-filter[data-year="ancien"]').setAttribute('aria-pressed', 'true');
        window.oeilAncienSiteVue.ouvrir();
      } else if (requestedYearFilter) {
        appliquerFiltre(requestedYearFilter.dataset.year);
      }

      window.addEventListener('pageshow', () => {
        if (!requestedYear) return;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const tabs = document.querySelectorAll('.nav-tab');
      const panels = document.querySelectorAll('.tab-panel');
      const setTab = (target, animate = true) => {
        const update = () => {
          tabs.forEach((tab) => {
            const active = tab.dataset.tab === target;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
          });

          panels.forEach((panel) => {
            const isActive = panel.dataset.panel === target;
            panel.classList.toggle('active', isActive);
          });
        };

        if (animate && document.startViewTransition) {
          document.startViewTransition(update);
        } else {
          update();
        }
      };

      tabs.forEach((tab) => {
        tab.addEventListener('click', () => setTab(tab.dataset.tab));
      });

      setTab('references', false);

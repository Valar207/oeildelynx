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
        ...(archivedYears.length || hasUndatedProjects ? [{ label: 'Archives', year: 'archive' }] : [])
      ];

      filters.forEach(({ label, year }) => {
        const button = document.createElement('button');
        button.className = 'project-filter';
        button.type = 'button';
        button.textContent = label;
        button.dataset.year = year;
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
          projectFilters.querySelectorAll('.project-filter').forEach((filter) => {
            filter.setAttribute('aria-pressed', filter === button ? 'true' : 'false');
          });
          cards.forEach((card) => {
            const matchesYear = year === 'archive'
              ? card.dataset.year === 'undated' || window.oeilEstArchive(card.dataset.year)
              : card.dataset.year === year;
            card.hidden = year !== 'all' && !matchesYear;
          });
          if (year !== 'all') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
        projectFilters.append(button);
      });

      const resetFilter = document.createElement('button');
      resetFilter.className = 'project-filter-reset';
      resetFilter.type = 'button';
      const resetIcon = document.createElement('span');
      resetIcon.textContent = '×';
      resetFilter.append(resetIcon);
      resetFilter.setAttribute('aria-label', 'Annuler le filtre et afficher tous les projets');
      resetFilter.addEventListener('click', () => {
        projectFilters.querySelectorAll('.project-filter').forEach((filter) => {
          filter.setAttribute('aria-pressed', 'false');
        });
        cards.forEach((card) => {
          card.hidden = false;
        });
      });
      projectFilters.append(resetFilter);

      const requestedYearFilter = [...projectFilters.querySelectorAll('.project-filter')]
        .find((button) => button.dataset.year === requestedYear || button.textContent === requestedYear);
      if (requestedYearFilter) {
        requestedYearFilter.click();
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

      const contactForm = document.querySelector('.contact-form');
      if (contactForm) {
        const contactStatus = contactForm.querySelector('.form-status');
        const contactSubmit = contactForm.querySelector('button[type="submit"]');
        // Envoi sans quitter la page ; FormSubmit exige une fois la confirmation de l’adresse.
        contactForm.addEventListener('submit', async (event) => {
          event.preventDefault();
          contactSubmit.disabled = true;
          contactStatus.classList.remove('error');
          contactStatus.textContent = 'Envoi en cours…';
          try {
            const response = await fetch(contactForm.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
              method: 'POST',
              headers: { Accept: 'application/json' },
              body: new FormData(contactForm)
            });
            const result = await response.json();
            if (!response.ok || String(result.success) !== 'true') throw new Error(result.message);
            contactForm.reset();
            contactStatus.textContent = 'Merci, votre message a bien été envoyé.';
          } catch {
            contactStatus.classList.add('error');
            contactStatus.textContent = 'Le message n’a pas pu être envoyé. Écrivez-nous directement à oeil2lynxsarl@gmail.com.';
          } finally {
            contactSubmit.disabled = false;
          }
        });
      }

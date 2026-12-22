const projectKey = new URLSearchParams(window.location.search).get('project');
      const project = window.oeilCatalogue.find((entry) => entry.key === projectKey);
      const projectArticle = document.querySelector('#project');
      const notFound = document.querySelector('#project-not-found');
      const projectFilters = document.querySelector('.project-filters');
      const tabs = document.querySelectorAll('.nav-tab');
      const panels = document.querySelectorAll('.tab-panel');
      const projectYears = [...new Set(window.oeilCatalogue
        .map((entry) => (entry.year ? String(entry.year) : null))
        .filter(Boolean))]
        .sort((first, second) => Number(second) - Number(first));
      const recentYears = projectYears.filter((year) => !window.oeilEstArchive(year));
      const archivedYears = projectYears.filter((year) => window.oeilEstArchive(year));
      const projectYear = project?.year ? String(project.year) : undefined;
      const hasUndatedProjects = window.oeilCatalogue.some((entry) => !entry.year);
      const yearFilterLinks = [
        ...recentYears.map((year) => ({ label: year, year })),
        ...(archivedYears.length || hasUndatedProjects ? [{ label: 'Archives', year: 'archive' }] : []),
        { label: window.oeilConfig.ancienSite.bouton, lien: 'index.html?ancien' }
      ];

      yearFilterLinks.forEach(({ label, year, lien }) => {
        const link = document.createElement('a');
        link.className = 'project-filter';
        link.href = lien || (year ? `index.html?year=${encodeURIComponent(year)}` : 'index.html');
        link.textContent = label;
        if (
          (year === 'archive' && window.oeilEstArchive(projectYear))
          || projectYear === year
        ) {
          link.setAttribute('aria-current', 'page');
        }
        projectFilters.append(link);
      });

      const resetFilter = document.createElement('a');
      resetFilter.className = 'project-filter-reset';
      resetFilter.href = 'index.html';
      const resetIcon = document.createElement('span');
      resetIcon.textContent = '×';
      resetFilter.append(resetIcon);
      resetFilter.setAttribute('aria-label', 'Revenir à la page précédente');
      // × = page précédente du site ; arrivée directe sur la fiche : lien vers l'accueil.
      resetFilter.addEventListener('click', (event) => {
        if (!window.oeilPagePrecedente()) return;
        event.preventDefault();
        history.back();
      });
      projectFilters.append(resetFilter);

      const monthNames = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';
      const detailLabelNames = new Map([
        ['graphisme', 'Graphisme'],
        ['signalétique et traduction', 'Signalétique et traduction'],
        ['marché', 'Technique(s)'],
        ['techniques', 'Technique(s)'],
        ['technique(s)', 'Technique(s)'],
        ['scénographie', 'Scénographie'],
        ['commissariat', 'Commissariat'],
        ['montage', 'Montage'],
        ['régie d’exposition', 'Régie d’exposition'],
        ['mise en lumière', 'Mise en lumière'],
        ['architecture', 'Architecture'],
        ['architecture et scénographie', 'Architecture et scénographie'],
        ['scénographie et graphisme', 'Scénographie et graphisme'],
        ['agencement', 'Agencement'],
        ['paysage', 'Paysage'],
        ['direction', 'Direction'],
        ['direction de la communication', 'Direction de la communication'],
        ['conservation', 'Conservation'],
        ['artiste', 'Artiste'],
        ['éditeur', 'Éditeur'],
        ['éditions', 'Éditions'],
        ['conception', 'Conception'],
        ['production', 'Production'],
        ['architecte', 'Architecture'],
        ['graphisme et scénographie', 'Graphisme et scénographie'],
        ['directeur', 'Direction'],
        ['directrice de la communication', 'Direction de la communication'],
        ['conservateur', 'Conservation'],
        ['conservatrice', 'Conservation'],
        ['commissaire', 'Commissariat'],
        ['paysagiste', 'Paysage'],
        ['crédit photographique', 'Crédit photographique'],
        ['maître verrier', 'Maître verrier'],
        ['serrurier d’art', 'Serrurier d’art'],
        ['architecte scénographe', 'Architecture et scénographie']
      ]);

      const getDetailLabel = (line) => {
        const match = line.match(/^([^:]+)\s*:\s*(.*)$/);
        if (!match) return null;
        const label = detailLabelNames.get(match[1].trim().toLocaleLowerCase('fr'));
        return label ? { label, value: match[2].trim() } : null;
      };

      const cleanDetailText = (line) => line.trim().replace(/[;,.\s]+$/u, '');

      const appendProjectDetails = (container, projectDetails) => {
        const lines = projectDetails.map((line) => line.trim()).filter(Boolean);
        const datePattern = new RegExp(`^(?:(?:${monthNames})\\s+)?((?:19|20)\\d{2})$`, 'i');
        const editionDate = lines[0]?.match(/^(?:édition|edition)\s+([^,]+),?\s+((?:19|20)\d{2})$/i);
        const dateMatch = lines[0]?.match(datePattern);
        const periodYear = !dateMatch && !editionDate && lines[0] && !getDetailLabel(lines[0])
          ? lines[0].match(/(?:19|20)\d{2}/)?.[0]
          : null;
        const date = dateMatch
          ? (lines.shift(), dateMatch[1])
          : editionDate
            ? (lines[0] = `Édition ${editionDate[1]}`, editionDate[2])
            : periodYear
              ? (lines.shift(), periodYear)
              : null;

        let dateLink = null;
        if (date) {
          dateLink = document.createElement('a');
          dateLink.className = 'project-date';
          const filterYear = window.oeilEstArchive(date) ? 'archive' : date;
          dateLink.href = `index.html?year=${encodeURIComponent(filterYear)}`;
          dateLink.textContent = date;
          dateLink.setAttribute('aria-label', `Voir les projets de ${date}`);
        }

        const groups = {
          subject: [],
          techniques: [],
          information: [],
        };
        const techniquePattern = /\b(sérigraph(?:ie|ié|iée|iés|iées)|pochoir|papier peint|lettrage|lettres?\s+(?:adhésiv\w*|transfert\w*|en\s+(?:bois|acier|volume))|cartels?\s+(?:transfert\w*|sérigraphi\w*)|impression|transfert|toiles?|peinture|fabrication|pose|vernis|dibond|plexiglass|bois|verre|imprimé|gravure|intissé|adhésif|supports peints?)\b/i;
        const continuationPattern = /(?:[:,—-]|\b(?:de|du|des|d’|d'|l’|l'|et|sur|à|au|aux|pour|en|dans|avec))$/iu;
        const isTechnical = (value) => techniquePattern.test(value);
        const addInformation = (label, value) => {
          if (!['Commissariat', 'Scénographie', 'Graphisme', 'Crédit photographique'].includes(label)) return;
          const target = groups.information;
          const existing = target.find((item) => item.label === label);
          if (existing) {
            existing.value = `${existing.value}, ${value}`;
          } else {
            target.push({ label, value });
          }
        };

        for (let index = 0; index < lines.length;) {
          const field = getDetailLabel(lines[index]);
          if (field) {
            const values = field.value ? [cleanDetailText(field.value)] : [];
            index += 1;
            while (index < lines.length && !getDetailLabel(lines[index])) {
              values.push(cleanDetailText(lines[index]));
              index += 1;
            }

            if (field.label === 'Technique(s)') {
              values.filter(Boolean).forEach((value) => groups.techniques.push(value));
            } else {
              const value = values.filter(Boolean).join(', ');
              if (value) addInformation(field.label, value);
            }
            continue;
          }

          let text = cleanDetailText(lines[index]);
          index += 1;
          while (index < lines.length && !getDetailLabel(lines[index])) {
            const next = lines[index].trim();
            const continuesPhrase = continuationPattern.test(text);
            if (!continuesPhrase && (isTechnical(next) || !/^[a-zà-öø-ÿ]/u.test(next))) break;
            text = `${text.replace(/[,;]\s*$/u, ',')} ${cleanDetailText(next)}`;
            index += 1;
          }

          if (text && isTechnical(text)) {
            groups.techniques.push(text);
          } else if (text) {
            groups.subject.push(text);
          }
        }

        const formatSentence = (value) => {
          const text = value.trim();
          return `${text[0].toLocaleUpperCase('fr')}${text.slice(1)}`;
        };

        const appendGroup = (values, extraClass = '') => {
          if (!values.length) return null;
          const section = document.createElement('section');
          section.className = [
            'project-detail-group',
            values.some((item) => typeof item !== 'string') ? 'project-detail-credits' : '',
            extraClass
          ].filter(Boolean).join(' ');

          values.forEach((item) => {
            const paragraph = document.createElement('p');
            if (typeof item === 'string') {
              paragraph.textContent = formatSentence(item);
            } else {
              paragraph.className = 'project-credit';
              const label = document.createElement('strong');
              label.textContent = `${item.label} : `;
              paragraph.append(label, document.createTextNode(formatSentence(item.value)));
            }
            section.append(paragraph);
          });
          container.append(section);
          return section;
        };

        const techniqueItems = groups.techniques.length
          ? [{ label: 'Technique(s)', value: groups.techniques.join(' - ') }]
          : [];
        const informationOrder = ['Commissariat', 'Scénographie', 'Graphisme'];
        const orderedInformation = informationOrder
          .map((label) => groups.information.find((item) => item.label === label))
          .filter(Boolean);
        const creditItems = groups.information.filter((item) => item.label === 'Crédit photographique');
        appendGroup(groups.subject);
        let techniqueSection = appendGroup(techniqueItems);
        if (dateLink && !techniqueSection) {
          techniqueSection = document.createElement('section');
          techniqueSection.className = 'project-detail-group';
          const paragraph = document.createElement('p');
          paragraph.className = 'project-credit';
          const label = document.createElement('strong');
          label.textContent = 'Technique(s) : ';
          paragraph.append(label);
          techniqueSection.append(paragraph);
          container.append(techniqueSection);
        }
        if (dateLink && techniqueSection) {
          techniqueSection.classList.add('project-detail-techniques');
          techniqueSection.append(dateLink);
        }
        appendGroup(orderedInformation, 'project-detail-inline');
        appendGroup(creditItems);
        return dateLink;
      };

      const setPanel = (target) => {
        const update = () => {
          panels.forEach((panel) => {
            panel.hidden = panel.dataset.panel !== target;
          });
          tabs.forEach((tab) => {
            const active = tab.id === `${target}-tab`;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
          });
        };

        if (document.startViewTransition) {
          document.startViewTransition(update);
        } else {
          update();
        }
      };

      tabs.forEach((tab) => {
        tab.addEventListener('click', () => setPanel(tab.id === 'about-tab' ? 'about' : 'contact'));
      });

      if (!project) {
        notFound.hidden = false;
      } else {
        const pageTitle = project.titre
          ? `${project.titre} ${project.sous_titre}`
          : project.sous_titre;
        document.title = `${pageTitle} — Oeil de Lynx`;
        const projectHeading = document.querySelector('#project-title');
        const projectHeadingText = document.createElement('span');
        projectHeadingText.className = 'project-title-text';
        const nodes = [];
        if (project.titre) {
          const institution = document.createElement('span');
          institution.textContent = project.titre;
          nodes.push(institution, document.createElement('br'));
        }
        const name = document.createElement(project.titre ? 'em' : 'span');
        name.className = 'project-title-name';
        name.textContent = project.sous_titre;
        nodes.push(name);
        projectHeadingText.replaceChildren(...nodes);
        projectHeading.replaceChildren(projectHeadingText);
        const details = document.querySelector('#project-details');

        if (project.details.length) {
          const dateLink = appendProjectDetails(details, project.details);
          if (dateLink) {
            // Évite le doublon « Titre 2008 2008 » quand l’année est déjà dans le titre.
            const titleEnd = projectHeadingText.querySelector('.project-title-name');
            titleEnd.textContent = titleEnd.textContent.replace(
              new RegExp(`\\s*[-–—]?\\s*${dateLink.textContent}$`),
              ''
            );
            if (!dateLink.isConnected) projectHeading.append(dateLink);
          }
        } else {
          const paragraph = document.createElement('p');
          paragraph.textContent = 'Aucune information complémentaire n’est disponible pour ce projet.';
          details.append(paragraph);
        }

        const gallery = document.querySelector('#project-gallery');
        if (project.photos?.length) {
          const photoViewer = document.querySelector('#photo-viewer');
          const photoViewerImage = photoViewer.querySelector('.photo-viewer-image');
          const photoViewerClose = photoViewer.querySelector('.photo-viewer-close');
          const photoViewerPrevious = photoViewer.querySelector('.photo-viewer-previous');
          const photoViewerNext = photoViewer.querySelector('.photo-viewer-next');
          const photoViewerCount = photoViewer.querySelector('.photo-viewer-count');
          let currentPhotoIndex = 0;

          const showPhoto = (index) => {
            currentPhotoIndex = Math.min(Math.max(index, 0), project.photos.length - 1);
            photoViewerImage.src = project.photos[currentPhotoIndex];
            photoViewerImage.alt = `Vue ${currentPhotoIndex + 1} du projet ${project.sous_titre}`;
            photoViewerCount.textContent = `${currentPhotoIndex + 1}/${project.photos.length}`;
            photoViewerPrevious.disabled = currentPhotoIndex === 0;
            photoViewerNext.disabled = currentPhotoIndex === project.photos.length - 1;
          };

          gallery.classList.add('has-gallery');
          gallery.setAttribute('aria-label', `Photographies du projet ${project.sous_titre}`);
          details.classList.add('has-gallery');
          gallery.replaceChildren();
          project.photos.forEach((source, index) => {
            const button = document.createElement('button');
            button.className = 'project-photo-button';
            button.type = 'button';
            button.setAttribute('aria-label', `Agrandir la photo ${index + 1}`);
            const image = document.createElement('img');
            image.src = source;
            image.alt = `Vue ${index + 1} du projet ${project.sous_titre}`;
            image.loading = 'lazy';
            image.decoding = 'async';
            button.append(image);
            button.addEventListener('click', () => {
              showPhoto(index);
              button.blur();
              photoViewer.showModal();
              photoViewer.focus({ preventScroll: true });
            });
            gallery.append(button);
          });

          const closePhotoViewer = () => photoViewer.close();

          photoViewerClose.addEventListener('click', closePhotoViewer);
          photoViewerPrevious.addEventListener('click', () => showPhoto(currentPhotoIndex - 1));
          photoViewerNext.addEventListener('click', () => showPhoto(currentPhotoIndex + 1));
          photoViewerPrevious.disabled = true;
          photoViewerNext.disabled = true;
          photoViewer.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              closePhotoViewer();
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              showPhoto(currentPhotoIndex - 1);
              photoViewer.focus({ preventScroll: true });
            } else if (event.key === 'ArrowRight') {
              event.preventDefault();
              showPhoto(currentPhotoIndex + 1);
              photoViewer.focus({ preventScroll: true });
            }
          });
          photoViewer.addEventListener('click', (event) => {
            if (event.target === photoViewer) closePhotoViewer();
          });
          photoViewer.addEventListener('close', () => {
            const returnToTop = () => {
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              document.documentElement.style.scrollBehavior = 'auto';
              window.scrollTo(0, 0);
              document.documentElement.style.scrollBehavior = '';
            };
            window.requestAnimationFrame(returnToTop);
            window.setTimeout(returnToTop, 50);
          });
        }

        panels.forEach((panel) => {
          panel.hidden = panel.dataset.panel !== 'project';
        });
      }

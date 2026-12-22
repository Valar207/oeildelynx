#!/usr/bin/env python3
"""Copie consultable de l'ancien site WordPress (https://oeildelynx.fr) : projets du portfolio seulement.

Usage : python3 tools/ancien-site.py <dossier de travail>
  - télécharge l'accueil et chaque page « ?portfolio=… » (cache dans le dossier de travail) ;
  - copie vignettes et photos dans ancien-site/photos/<slug>/ (noms en ASCII) ;
  - écrit data/ancien-site.js (window.oeilAncienSite : projets dans l'ordre de l'ancien accueil).
Les pages « Oeil de lynx », « Contact » et « Plan » ne sont pas reprises.
À relancer seulement tant que l'ancien site est en ligne : il sera remplacé par le nouveau.
"""
import html
import json
import os
import re
import shutil
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

SITE = 'https://oeildelynx.fr'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE_PHOTOS = os.path.join(ROOT, 'ancien-site', 'photos')
SORTIE_DONNEES = os.path.join(ROOT, 'data', 'ancien-site.js')


def telecharger(url):
    url = urllib.parse.quote(url.replace('http://', 'https://'), safe=':/?=&')
    for essai in range(3):
        try:
            requete = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(requete, timeout=60) as reponse:
                return reponse.read()
        except Exception as erreur:  # réseau capricieux : on réessaie
            derniere = erreur
            time.sleep(2 * (essai + 1))
    raise derniere


def en_cache(travail, nom, url):
    chemin = os.path.join(travail, nom)
    if not os.path.exists(chemin):
        os.makedirs(os.path.dirname(chemin), exist_ok=True)
        with open(chemin, 'wb') as f:
            f.write(telecharger(url))
    return chemin


def ascii_nom(nom):
    base, ext = os.path.splitext(nom)
    base = unicodedata.normalize('NFKD', base).encode('ascii', 'ignore').decode()
    base = re.sub(r'[^A-Za-z0-9]+', '-', base).strip('-').lower()
    return f'{base}{ext.lower()}'


def texte(fragment):
    return html.unescape(re.sub(r'<[^>]+>', '', fragment)).strip()


def ligne_de(fragment):
    """Une ligne de texte ; une ligne qui porte un lien devient {texte, lien}."""
    lien = re.search(r'<a [^>]*href="([^"]+)"', fragment)
    contenu = texte(fragment)
    return {'texte': contenu, 'lien': lien.group(1)} if lien and contenu else contenu


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    travail = sys.argv[1]
    accueil = open(en_cache(travail, 'accueil.html', f'{SITE}/'), encoding='utf-8', errors='replace').read()
    projets = []
    for bloc in re.findall(r'<div class="post_home">(.*?)</div>', accueil, flags=re.S):
        slug = re.search(r'\?portfolio=([^"]+)"', bloc).group(1)
        projets.append({
            'slug': slug,
            'titre': texte(re.search(r'<h2><a[^>]*>(.*?)</a></h2>', bloc, flags=re.S).group(1)),
            'vignette_source': re.search(r'src="([^"]+)"', bloc).group(1),
        })
    if not projets:
        raise SystemExit("Aucun projet trouvé sur l'accueil de l'ancien site.")

    if os.path.isdir(SORTIE_PHOTOS):
        shutil.rmtree(SORTIE_PHOTOS)
    for projet in projets:
        slug = projet['slug']
        page = open(en_cache(travail, f'pages/{slug}.html', f'{SITE}/?portfolio={slug}'), encoding='utf-8', errors='replace').read()
        diaporama = re.search(r'<div id="show">(.*?)</div>', page, flags=re.S)
        sources = re.findall(r'src="([^"]+)"', diaporama.group(1)) if diaporama else []
        bloc_texte = re.search(r'<div class="post_text">(.*?)(?:<div id="dc_vk_code"|</div>)', page, flags=re.S)
        paragraphes = []
        for para in re.findall(r'<p>(.*?)</p>', bloc_texte.group(1) if bloc_texte else '', flags=re.S):
            lignes = [ligne_de(ligne) for ligne in re.split(r'<br\s*/?>', para)]
            lignes = [ligne for ligne in lignes if ligne]
            if lignes:
                paragraphes.append(lignes)
        titre_page = re.search(r'<div class="post_portfolio">\s*<h2>(.*?)</h2>', page, flags=re.S)

        dossier = os.path.join(SORTIE_PHOTOS, slug)
        os.makedirs(dossier, exist_ok=True)

        def copier(source, prefixe=''):
            relatif = source.split('/wp-content/uploads/')[1]
            fichier = en_cache(travail, f'img/{relatif}', source)
            nom = prefixe + ascii_nom(os.path.basename(relatif))
            shutil.copyfile(fichier, os.path.join(dossier, nom))
            return f'ancien-site/photos/{slug}/{nom}'

        projet['titre'] = texte(titre_page.group(1)) if titre_page else projet['titre']
        projet['texte'] = paragraphes
        projet['vignette'] = copier(projet.pop('vignette_source'), 'vignette-')
        projet['photos'] = []
        for source in sources:
            chemin = copier(source)
            if chemin not in projet['photos']:
                projet['photos'].append(chemin)

    entete = ('// Copie de l’ancien site (https://oeildelynx.fr) : projets du portfolio, dans l’ordre de son accueil.\n'
              '// Généré par tools/ancien-site.py : ne pas modifier à la main.\n')
    with open(SORTIE_DONNEES, 'w', encoding='utf-8') as f:
        f.write(entete + 'window.oeilAncienSite = ' + json.dumps(projets, ensure_ascii=False, indent=1) + ';\n')
    print(f"{len(projets)} projets, {sum(len(p['photos']) for p in projets)} photos copiées.")


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Vérifie le catalogue data/catalogue.js. Usage : python3 tools/check-catalog.py"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOGUE = os.path.join(ROOT, 'data', 'catalogue.js')
PHOTOS = os.path.join(ROOT, 'photos')
KEY_RE = re.compile(r'^(\d{4}|sans-date)-[a-z0-9]+(-[a-z0-9]+)*$')
ALLOWED = {'key', 'year', 'openingDate', 'titre', 'sous_titre', 'details', 'photos'}


def load():
    text = open(CATALOGUE, encoding='utf-8').read()
    match = re.search(r'window\.oeilCatalogue\s*=\s*(\[.*\])\s*;', text, re.S)
    if not match:
        raise SystemExit('Déclaration window.oeilCatalogue introuvable.')
    return json.loads(match.group(1))


def main():
    errors = []
    entries = load()
    seen = {}
    for index, entry in enumerate(entries, 1):
        key = entry.get('key', f'#{index}')
        label = f'{key} (entrée {index})'
        unknown = set(entry) - ALLOWED
        if unknown:
            errors.append(f'{label} : champs inconnus {sorted(unknown)}')
        if not entry.get('key'):
            errors.append(f'{label} : clé manquante')
        elif not KEY_RE.match(entry['key']):
            errors.append(f'{label} : clé non conforme à <année>-<slug>')
        if key in seen:
            errors.append(f'{label} : clé dupliquée (déjà à l’entrée {seen[key]})')
        seen[key] = index
        if not entry.get('sous_titre'):
            errors.append(f'{label} : sous-titre manquant')
        details = entry.get('details')
        if not isinstance(details, list) or not details or not all(isinstance(d, str) and d.strip() for d in details):
            errors.append(f'{label} : details doit être une liste de textes non vides')

        year = entry.get('year')
        if year is None:
            errors.append(f'{label} : année manquante (fiche « sans-date »)')
        elif not isinstance(year, int):
            errors.append(f'{label} : year doit être un nombre entier')
        elif entry.get('key') and not entry['key'].startswith(f'{year}-'):
            errors.append(f'{label} : la clé ne commence pas par l’année {year}')

        opening = entry.get('openingDate')
        if opening:
            if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', opening):
                errors.append(f'{label} : openingDate doit être au format AAAA-MM-JJ')
            elif year is not None and int(opening[:4]) != year:
                errors.append(f'{label} : année de openingDate ({opening[:4]}) différente de year ({year})')

        for photo in entry.get('photos', []):
            if not photo.startswith(f'photos/{entry.get("key")}/web/'):
                errors.append(f'{label} : photo hors du dossier photos/{entry.get("key")}/web/ : {photo}')
            if not os.path.isfile(os.path.join(ROOT, photo)):
                errors.append(f'{label} : fichier photo introuvable : {photo}')

    keys = set(seen)
    if os.path.isdir(PHOTOS):
        for folder in sorted(os.listdir(PHOTOS)):
            if folder.startswith('.'):
                continue
            if folder not in keys:
                errors.append(f'photos/{folder} : aucun projet ne porte cette clé')

    print(f'{len(entries)} entrées, {len(keys)} clés uniques.')
    if errors:
        print(f'{len(errors)} problème(s) :')
        for error in errors:
            print(' - ' + error)
        return 1
    print('Catalogue valide.')
    return 0


if __name__ == '__main__':
    sys.exit(main())

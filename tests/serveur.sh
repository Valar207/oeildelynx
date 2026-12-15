#!/bin/bash
# Site complet en local avec le vrai moteur Cloudflare (pages + fonctions /api) et le faux GitHub.
# Compte de test : Testeur / motdepasse-test (jamais les vrais identifiants).
#   bash tests/serveur.sh [port du site] [port du faux GitHub]   puis ouvrir http://127.0.0.1:8801
cd "$(dirname "$0")/.." && . tests/outils.sh
P=${1:-8801} G=${2:-8802}
node tests/faux-github.mjs "$G" & trap 'kill $! 2>/dev/null' EXIT
node "$WRANGLER" pages dev . --port "$P" --ip 127.0.0.1 \
  --binding ADMIN_USER=Testeur --binding ADMIN_PASS=motdepasse-test --binding GITHUB_TOKEN=jeton-de-test \
  --binding GITHUB_API=http://127.0.0.1:$G

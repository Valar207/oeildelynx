#!/bin/bash
# Site complet en local avec le vrai moteur Cloudflare (pages + fonctions /api) et le faux GitHub.
# Compte de test : Testeur / motdepasse-test (jamais les vrais identifiants).
#   tests/serveur.sh [port du site] [port du faux GitHub]
cd "$(dirname "$0")/.." && O=/volume1/Claude/_outils
export LD_LIBRARY_PATH=$O/lib/x/usr/lib/x86_64-linux-gnu PATH=$O/venv/lib/python3.11/site-packages/playwright/driver:$PATH WRANGLER_SEND_METRICS=false CI=1
P=${1:-8801} G=${2:-8802}
node tests/faux-github.mjs "$G" & trap 'kill $! 2>/dev/null' EXIT
node $O/wrangler/node_modules/wrangler/bin/wrangler.js pages dev . --port "$P" --ip 127.0.0.1 \
  --binding ADMIN_USER=Testeur --binding ADMIN_PASS=motdepasse-test --binding GITHUB_TOKEN=jeton-de-test \
  --binding GITHUB_API=http://127.0.0.1:$G

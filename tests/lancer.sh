#!/bin/bash
# Tous les tests, en une commande :
#   tests/lancer.sh         site local (moteur Cloudflare + faux GitHub, démarrés puis arrêtés tout seuls)
#   tests/lancer.sh ligne   site en ligne (adresse Cloudflare Pages), sans rien publier ni envoyer
cd "$(dirname "$0")/.." && O=/volume1/Claude/_outils
export LD_LIBRARY_PATH=$O/lib/x/usr/lib/x86_64-linux-gnu PATH=$O/venv/lib/python3.11/site-packages/playwright/driver:$PATH
python3 tools/check-catalog.py || exit 1
if [ "$1" = ligne ]; then
  export URL=${URL:-https://oeil-de-lynx.pages.dev}
else
  setsid tests/serveur.sh 8801 8802 > /tmp/oeildelynx-serveur.log 2>&1 & S=$!
  trap 'kill -- -$S 2>/dev/null' EXIT
  for i in $(seq 90); do curl -sf http://127.0.0.1:8801/api/session -o /dev/null && break; sleep 1; done
fi
node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs

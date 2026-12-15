#!/bin/bash
# Tous les tests, en une commande :
#   tests/lancer.sh         site local (servi puis arrêté tout seul)
#   tests/lancer.sh ligne   site en ligne (adresse Cloudflare Pages)
cd "$(dirname "$0")/.." && O=/volume1/Claude/_outils
export LD_LIBRARY_PATH=$O/lib/x/usr/lib/x86_64-linux-gnu PATH=$O/venv/lib/python3.11/site-packages/playwright/driver:$PATH
python3 tools/check-catalog.py || exit 1
if [ "$1" = ligne ]; then
  export URL=${URL:-https://oeil-de-lynx.pages.dev}
else
  python3 -m http.server 8801 --bind 127.0.0.1 > /dev/null 2>&1 & S=$!
  trap 'kill $S 2>/dev/null' EXIT
  for i in $(seq 30); do curl -sf http://127.0.0.1:8801/index.html -o /dev/null && break; sleep 0.3; done
fi
node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs

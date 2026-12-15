#!/bin/bash
# Tous les tests, en une commande (sur le Mac comme sur le NAS) :
#   cd tests && npm test           site local (moteur Cloudflare + faux GitHub, démarrés puis arrêtés tout seuls)
#   cd tests && npm run test:ligne site en ligne, sans rien publier ni envoyer
# (équivalent : bash tests/lancer.sh [ligne])
cd "$(dirname "$0")/.." && . tests/outils.sh
python3 tools/check-catalog.py || exit 1
if [ "$1" = ligne ]; then
  export URL=${URL:-https://oeil-de-lynx.pages.dev}
else
  set -m   # le serveur dans son propre groupe de processus, pour tout arrêter d'un coup
  bash tests/serveur.sh 8801 8802 > tests/serveur.log 2>&1 & S=$!
  set +m
  trap 'kill -- -$S 2>/dev/null' EXIT
  for i in $(seq 90); do curl -sf http://127.0.0.1:8801/api/session -o /dev/null && break; sleep 1; done
  curl -sf http://127.0.0.1:8801/api/session -o /dev/null || { echo "Le serveur local n'a pas démarré, voir tests/serveur.log" >&2; exit 1; }
fi
node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs

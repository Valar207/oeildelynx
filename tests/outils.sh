# Outils des tests, communs à lancer.sh et serveur.sh (à sourcer, depuis la racine du dépôt).
# Sur le Mac : ceux de tests/node_modules (cd tests && npm install && npm run installer-navigateur).
# Sur le NAS : ceux de /volume1/Claude/_outils s'il n'y a pas de tests/node_modules.
NAS=/volume1/Claude/_outils
export WRANGLER_SEND_METRICS=false CI=1
if [ -d "$NAS" ]; then
  export LD_LIBRARY_PATH=$NAS/lib/x/usr/lib/x86_64-linux-gnu PATH=$NAS/venv/lib/python3.11/site-packages/playwright/driver:$PATH
fi
WRANGLER=tests/node_modules/wrangler/bin/wrangler.js
[ -f "$WRANGLER" ] || WRANGLER=$NAS/wrangler/node_modules/wrangler/bin/wrangler.js
if ! command -v node > /dev/null; then echo "Node.js manquant : l'installer depuis https://nodejs.org (version 20 ou plus)." >&2; exit 1; fi
if [ ! -f "$WRANGLER" ]; then echo "Outils de test manquants : cd tests && npm install && npm run installer-navigateur" >&2; exit 1; fi

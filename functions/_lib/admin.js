// Outils serveur de l'administration (Cloudflare Pages Functions).
// Secrets à définir dans Cloudflare (Settings > Variables and Secrets) : ADMIN_USER, ADMIN_PASS, GITHUB_TOKEN.
// Le jeton GitHub ne quitte jamais Cloudflare ; le navigateur ne reçoit qu'un cookie de session signé.

// Seul dépôt que l'administration peut modifier (doit rester égal à oeilConfig.admin.depot, vérifié par les tests).
export const DEPOT = 'Valar207/oeildelynx';
export const DUREE_SESSION = 30 * 24 * 3600; // secondes
const COOKIE = 'oeil_admin';
const PAUSE_APRES_ECHEC = 1000; // ms : ralentit les essais de mot de passe
const texte = new TextEncoder();

const base64url = (octets) => btoa(String.fromCharCode(...new Uint8Array(octets))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const empreinte = async (valeur) => base64url(await crypto.subtle.digest('SHA-256', texte.encode(String(valeur))));

export const configure = (env) => Boolean(env.ADMIN_USER && env.ADMIN_PASS && env.GITHUB_TOKEN);

export const json = (corps, statut = 200, entetes = {}) => new Response(JSON.stringify(corps), {
  status: statut,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...entetes }
});

// Comparaison sur les empreintes : même durée quel que soit le texte.
export const egal = async (a, b) => (await empreinte(a)) === (await empreinte(b));

// La clé de signature dépend des secrets : changer le mot de passe ou le jeton déconnecte tout le monde.
async function signer(env, valeur) {
  const brut = await crypto.subtle.digest('SHA-256', texte.encode(`${env.ADMIN_USER}\n${env.ADMIN_PASS}\n${env.GITHUB_TOKEN}`));
  const cle = await crypto.subtle.importKey('raw', brut, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64url(await crypto.subtle.sign('HMAC', cle, texte.encode(valeur)));
}

const attributs = (duree) => `Max-Age=${duree}; Path=/api; HttpOnly; Secure; SameSite=Strict`;

export async function cookieSession(env) {
  const expiration = String(Math.floor(Date.now() / 1000) + DUREE_SESSION);
  return `${COOKIE}=${expiration}.${await signer(env, expiration)}; ${attributs(DUREE_SESSION)}`;
}

export const cookieEfface = `${COOKIE}=; ${attributs(0)}`;

export async function sessionValide(request, env) {
  if (!configure(env)) return false;
  const trouve = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([\\w-]+)`));
  if (!trouve || Number(trouve[1]) < Date.now() / 1000) return false;
  return egal(await signer(env, trouve[1]), trouve[2]);
}

export const pauseApresEchec = () => new Promise((fin) => setTimeout(fin, PAUSE_APRES_ECHEC));

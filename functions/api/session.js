// /api/session : GET = état de la connexion, POST = se connecter, DELETE = se déconnecter.
import { configure, json, egal, cookieSession, cookieEfface, sessionValide, pauseApresEchec } from '../_lib/admin.js';

export async function onRequestGet({ request, env }) {
  return json({ connecte: await sessionValide(request, env), configure: configure(env) });
}

export async function onRequestPost({ request, env }) {
  if (!configure(env)) {
    return json({ erreur: 'L’administration n’est pas encore configurée sur Cloudflare (ADMIN_USER, ADMIN_PASS, GITHUB_TOKEN).' }, 503);
  }
  const donnees = await request.json().catch(() => ({}));
  const bonIdentifiant = await egal(String(donnees.identifiant ?? '').trim(), env.ADMIN_USER);
  const bonMotDePasse = await egal(String(donnees.motdepasse ?? ''), env.ADMIN_PASS);
  if (!bonIdentifiant || !bonMotDePasse) {
    await pauseApresEchec();
    return json({ erreur: 'Identifiant ou mot de passe incorrect.' }, 401);
  }
  return json({ connecte: true }, 200, { 'Set-Cookie': await cookieSession(env) });
}

export function onRequestDelete() {
  return json({ connecte: false }, 200, { 'Set-Cookie': cookieEfface });
}

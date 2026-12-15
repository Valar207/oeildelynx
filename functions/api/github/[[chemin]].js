// /api/github/<chemin> : relaie vers l'API GitHub du dépôt DEPOT, avec le jeton gardé par Cloudflare.
// Réservé aux sessions ouvertes, et limité aux opérations Git dont l'administration a besoin.
import { DEPOT, json, sessionValide } from '../../_lib/admin.js';

const CHEMINS_AUTORISES = /^git\/(ref|refs|commits|trees|blobs)(\/|$)/;
const METHODES_AUTORISEES = ['GET', 'POST', 'PATCH'];

export async function onRequest({ request, env, params }) {
  if (!(await sessionValide(request, env))) return json({ message: 'Session expirée : reconnectez-vous.' }, 401);
  const chemin = [].concat(params.chemin ?? []).join('/');
  if (!CHEMINS_AUTORISES.test(chemin) || chemin.includes('..') || !METHODES_AUTORISEES.includes(request.method)) {
    return json({ message: 'Action non autorisée.' }, 403);
  }
  const avecCorps = request.method !== 'GET';
  const reponse = await fetch(`${env.GITHUB_API || 'https://api.github.com'}/repos/${DEPOT}/${chemin}${new URL(request.url).search}`, {
    method: request.method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'oeil-de-lynx-admin',
      ...(avecCorps ? { 'Content-Type': 'application/json' } : {})
    },
    body: avecCorps ? await request.text() : undefined
  });
  return new Response(reponse.body, {
    status: reponse.status,
    headers: { 'Content-Type': reponse.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' }
  });
}

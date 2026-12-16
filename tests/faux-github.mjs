/* Faux GitHub pour les tests : sert les fichiers suivis par Git du dossier, refuse tout autre jeton que JETON,
   et note chaque requête (GET /__journal) avec, pour les écritures, la taille envoyée et les chemins de l'arbre.
   Rien n'est écrit : les POST/PATCH sont seulement notés.
     node tests/faux-github.mjs [port] */
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const JETON = 'jeton-de-test';
const RACINE = path.resolve(import.meta.dirname, '..');
const PREFIXE = '/repos/Valar207/oeildelynx/git/';
const fichiers = execFileSync('git', ['ls-files'], { cwd: RACINE, encoding: 'utf8' }).split('\n').filter(Boolean);
const sha = (chemin) => Buffer.from(chemin).toString('hex');
const journal = [];

const serveur = http.createServer(async (req, res) => {
  const envoyer = (statut, corps) => { res.writeHead(statut, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corps)); };
  if (req.url === '/__journal') return envoyer(200, journal);
  let corps = '';
  for await (const morceau of req) corps += morceau;
  const donnees = corps ? JSON.parse(corps) : {};
  journal.push({ methode: req.method, url: req.url, autorisation: req.headers.authorization, taille: corps.length, chemins: Array.isArray(donnees.tree) ? donnees.tree.map((n) => n.path) : undefined, contenus: Array.isArray(donnees.tree) ? Object.fromEntries(donnees.tree.filter((n) => typeof n.content === 'string').map((n) => [n.path, n.content])) : undefined });
  if (req.headers.authorization !== `Bearer ${JETON}`) return envoyer(401, { message: 'Bad credentials' });
  if (!req.url.startsWith(PREFIXE)) return envoyer(404, { message: 'Not Found' });
  const [chemin] = req.url.slice(PREFIXE.length).split('?');
  if (req.method === 'PATCH') return envoyer(200, { object: { sha: donnees.sha } });
  if (req.method !== 'GET') return envoyer(201, { sha: `nouveau${journal.length}` });
  if (chemin.startsWith('ref/heads/')) return envoyer(200, { object: { sha: 'commit0' } });
  if (chemin.startsWith('commits/')) return envoyer(200, { sha: chemin.slice(8), tree: { sha: 'arbre0' } });
  if (chemin === 'trees/arbre0') return envoyer(200, { truncated: false, tree: fichiers.map((f) => ({ path: f, type: 'blob', sha: sha(f) })) });
  if (chemin.startsWith('blobs/')) {
    const fichier = Buffer.from(chemin.slice(6), 'hex').toString();
    if (fichiers.includes(fichier)) return envoyer(200, { content: fs.readFileSync(path.join(RACINE, fichier)).toString('base64'), encoding: 'base64' });
  }
  envoyer(404, { message: 'Not Found' });
});
serveur.listen(Number(process.argv[2] || 8802), '127.0.0.1');

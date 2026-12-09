// Vidéos officielles de l'Assemblée : lecture des listes du portail vidéo
// (videos.assemblee-nationale.fr/seance-publique et /commissions) et rattachement
// de chaque vidéo à la réunion correspondante de l'agenda.
// Aucune vidéo n'est inventée : une réunion sans vidéo trouvée reste sans lien.

import fs from 'node:fs';
import path from 'node:path';

const PORTAIL = 'https://videos.assemblee-nationale.fr/';
const MOIS = { janvier: 1, février: 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, août: 8, aout: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12, decembre: 12 };
const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', egrave: 'è', eacute: 'é', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', icirc: 'î', rsquo: '’', laquo: '«', raquo: '»', Eacute: 'É' };
const decode = (s) => s.replace(/&#0*(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] ?? m);
export const normaliser = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Extrait les vidéos d'une page de liste du portail. */
export function lireListe(html, type) {
  const out = [];
  const re = /<a class="vr"[^>]*?aria-label="Vidéo : ([^"]+)"[\s\S]{0,2000}?href="(video\.[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const label = decode(m[1]).replace(/\s+/g, ' ').trim();
    const d = label.match(/ du (\d{1,2})(?:er)? ([a-zéûô]+) (\d{4})$/i);
    if (!d || !MOIS[d[2].toLowerCase()]) continue;
    const date = `${d[3]}-${String(MOIS[d[2].toLowerCase()]).padStart(2, '0')}-${d[1].padStart(2, '0')}`;
    const titre = label.slice(0, d.index).trim();
    const id = Number((m[2].match(/^video\.(\d+)/) ?? [])[1] ?? 0);
    out.push({ id, url: PORTAIL + m[2], titre, date, type });
  }
  return out;
}

/** Lit toutes les pages téléchargées dans <raw>/videos (seance-*.html, commissions-*.html). */
export function lireVideos(raw) {
  const dir = path.join(raw, 'videos');
  if (!fs.existsSync(dir)) return { videos: [], disponible: false };
  const vus = new Map();
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.html')) continue;
    const type = f.startsWith('seance') ? 'seance' : 'commission';
    for (const v of lireListe(fs.readFileSync(path.join(dir, f), 'utf8'), type)) vus.set(v.url, v);
  }
  return { videos: [...vus.values()].sort((a, b) => a.id - b.id), disponible: vus.size > 0 };
}

const ORDINAL = (t) => { const m = normaliser(t).match(/^(\d+)(?:ere|eme|e) seance/); return m ? Number(m[1]) : /^seance unique/.test(normaliser(t)) ? 1 : 0; };
const mots = (s) => new Set(normaliser(s).split(' ').filter((w) => w.length > 3 && !['commission', 'pour', 'dans', 'avec', 'sur', 'des', 'les'].includes(w)));

/**
 * Rattache les vidéos aux réunions de l'agenda.
 * Séance publique : même jour et même rang (« 1ère séance » = première séance du jour).
 * Commission : même jour, même commission (nom avant les deux-points), dans l'ordre chronologique.
 */
export function rattacher(agenda, organes, videos) {
  const parJour = new Map();
  for (const v of videos) { const l = parJour.get(v.date) ?? []; l.push(v); parJour.set(v.date, l); }
  const prises = new Set();
  const jours = [...new Set(agenda.map((e) => e.date))];
  for (const jour of jours) {
    const vids = parJour.get(jour) ?? [];
    if (!vids.length) continue;
    const seances = agenda.filter((e) => e.date === jour && e.organe === 'seance' && e.etat !== 'annulee');
    for (const v of vids.filter((x) => x.type === 'seance')) {
      const rang = ORDINAL(v.titre);
      const e = rang ? seances[rang - 1] : seances.length === 1 ? seances[0] : undefined;
      if (e && !e.videoUrl) { e.videoUrl = v.url; e.videoTitre = v.titre; prises.add(v.url); }
    }
    const reunions = agenda.filter((e) => e.date === jour && e.organe !== 'seance' && e.etat !== 'annulee');
    for (const v of vids.filter((x) => x.type === 'commission')) {
      const avant = v.titre.split(' : ')[0];
      const cible = mots(avant);
      const candidats = reunions.filter((e) => !e.videoUrl).map((e) => {
        const nom = organes[e.organe]?.nom ?? '';
        const n = mots(nom);
        let score = 0; for (const w of cible) if (n.has(w)) score++;
        // L'objet de la réunion aide à départager deux réunions de la même commission.
        const o = mots(e.objet + ' ' + nom); let bonus = 0; for (const w of mots(v.titre.slice(avant.length))) if (o.has(w)) bonus++;
        // Une CMP est propre à un texte : il faut retrouver le texte dans le titre de la vidéo.
        const cmp = /mixte paritaire/i.test(nom);
        return { e, score: cible.size ? score / cible.size : 0, bonus, cmp };
      }).filter((c) => c.score >= 0.6 && (!c.cmp || c.bonus >= 3)).sort((a, b) => b.score - a.score || b.bonus - a.bonus || (a.e.heure < b.e.heure ? -1 : 1));
      const c = candidats[0];
      if (c) { c.e.videoUrl = v.url; c.e.videoTitre = v.titre; prises.add(v.url); }
    }
  }
  return videos.filter((v) => !prises.has(v.url));
}

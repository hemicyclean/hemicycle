/**
 * Engagements de responsabilité (49.3) et dépôts de motions de censure, lus dans les actualités
 * officielles de l'Assemblée nationale (rubrique « Séance publique » du site), publiées le jour même :
 *   « Vendredi 11 décembre 2026 matin, le Premier ministre a engagé la responsabilité du Gouvernement
 *     […] sur la deuxième partie et l'article liminaire (coordination) du projet de loi de financement
 *     de la sécurité sociale pour 2027, dans le cadre de son examen en nouvelle lecture.
 *     Une motion de censure a été déposée le 11 décembre 2026 à 12 heures par Cyrielle Chatelain,
 *     Mathilde Panot, Stéphane Peu et 115 députés […] La discussion et le vote sur ces motions
 *     auront lieu le lundi 14 décembre, à 9 heures. »
 * C'est la source la plus rapide qui confirme un DÉPÔT OFFICIEL, avec auteurs et heure.
 * Sans dépendance à React : partagé entre l'appli et le serveur de veille (dossier veille/).
 */
import { texteVise } from './annonces';

export interface MotionDeposee { date: string; heure: string; auteurs: string; autres: number; signataires: number; document?: string; /** Scrutin lié par l'Assemblée elle-même (« Voir l'analyse du scrutin »). */ scrutin?: number }
export interface EngagementOfficiel {
  /** Adresse de l'actualité officielle. */
  url: string;
  texte: 'plf' | 'plfss' | null; annee: string | null; intitule: string;
  lecture: string; partie: string;
  engagement: { date: string; moment?: string };
  motions: MotionDeposee[];
  /** Discussion et vote annoncés (« auront lieu le… »). */
  examen?: { date: string; heure?: string };
  /** Motions d'un recours précédent mentionnées sur la même page (historique). */
  precedent?: { partie: string; examen?: string; resultat?: 'rejetees'; motions: MotionDeposee[] };
  /** Première lecture par Hémicycle (serveur de veille). Ce n'est ni l'heure de l'événement ni celle de la publication. */
  recupereLe?: string;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const ENT: Record<string, string> = { nbsp: ' ', amp: '&', quot: '"', apos: "'", rsquo: '’', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û' };
const decoder = (x: string) => x.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
/** « 11 décembre 2026 » → « 2026-12-11 » (l'année manquante est prise dans `defaut`). */
function isoDe(jour: string, mois: string, an?: string, defaut?: string) {
  const m = MOIS.indexOf(mois.toLowerCase());
  const a = an ?? defaut?.slice(0, 4);
  return m < 0 || !a ? '' : `${a}-${String(m + 1).padStart(2, '0')}-${String(Number(jour)).padStart(2, '0')}`;
}
const propre = (s: string) => s.replace(/\s+/g, ' ').replace(/\b([ld])' ?/gi, '$1’').trim();
const heureDe = (h: string, mn?: string) => `${Number(h)}h${(mn ?? '00').padStart(2, '0')}`;

function motionsDans(bloc: string, defaut: string, docs: string[], scrutinDe: Record<string, number> = {}): MotionDeposee[] {
  const out: MotionDeposee[] = [];
  const re = /motion de censure (?:a été )?déposée le (\d{1,2})(?:er)? (\p{L}+) (\d{4}) à (\d{1,2}) ?h(?:eures?)? ?(\d{2})? par (.+?) et (\d+) (?:autres )?députés/giu;
  for (const m of bloc.matchAll(re)) {
    const auteurs = m[6].replace(/\s+/g, ' ').trim();
    const autres = Number(m[7]);
    out.push({ date: isoDe(m[1], m[2], m[3], defaut), heure: heureDe(m[4], m[5]), auteurs, autres, signataires: auteurs.split(/,\s*| et /).length + autres, document: docs[out.length], scrutin: docs[out.length] ? scrutinDe[docs[out.length]] : undefined });
  }
  return out;
}

/** Lit une actualité officielle de dépôt de motions ; null si la page n'en est pas une. */
export function lireActualiteMotions(html: string, url: string): EngagementOfficiel | null {
  const corps = html.replace(/<head[\s\S]*?<\/head>/i, ' ').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ');
  const t = decoder(corps.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  const eng = t.match(/(\p{L}+ )?(\d{1,2})(?:er)? (\p{L}+) (\d{4}) (matin|après-midi|soir)?,? le Premier ministre a engagé la responsabilité du Gouvernement, en application de l.article 49 alinéa 3 de la Constitution, sur (.+?) du (projet de loi .+? pour (\d{4}))(?:\s*,\s*dans le cadre de son examen en (.+?))?\s*\./iu);
  if (!eng) return null;
  const date = isoDe(eng[2], eng[3], eng[4]);
  // Les liens vers les motions, dans l'ordre de la page : ceux du recours décrit en premier d'abord.
  const docs = [...html.matchAll(/\/dyn\/\d+\/textes\/(l\d+b\d+-n\d+)_motion-censure/g)].map((m) => m[1]);
  // Lien « Voir l'analyse du scrutin » placé par l'Assemblée juste après une motion : rattachement certain.
  const scrutinDe: Record<string, number> = {};
  let courant = '';
  for (const m of html.matchAll(/\/dyn\/\d+\/textes\/(l\d+b\d+-n\d+)_motion-censure|\/dyn\/\d+\/scrutins\/(\d+)/g)) {
    if (m[1]) courant = m[1]; else if (courant && !scrutinDe[courant]) { scrutinDe[courant] = Number(m[2]); courant = ''; }
  }
  const [actuel, ...reste] = t.split(/\*\*\*/);
  const motions = motionsDans(actuel, date, docs, scrutinDe);
  const ex = actuel.match(/auront lieu le (?:\p{L}+ )?(\d{1,2})(?:er)? (\p{L}+)(?: (\d{4}))?\s*,? à (\d{1,2}) ?h(?:eures?)? ?(\d{2})?/iu);
  const tv = texteVise(eng[7]);
  let precedent: EngagementOfficiel['precedent'];
  const avant = reste.join(' ');
  const pm = avant.match(/(?:(\d{1,2})(?:er)? (\p{L}+) (\d{4}) (?:matin|après-midi|soir)?,? )?l.Assemblée nationale a examiné et (rejeté|adopté) (?:deux |trois |une )?motions? de censure déposées? (?:suite à |suite )?l.engagement de responsabilité du Gouvernement sur (.+?) du projet de loi/iu);
  if (pm) {
    precedent = { partie: propre(pm[5]), examen: pm[1] ? isoDe(pm[1], pm[2], pm[3]) : undefined, resultat: /rejet/i.test(pm[4]) ? 'rejetees' : undefined, motions: motionsDans(avant, date, docs.slice(motions.length), scrutinDe) };
  }
  return {
    url, texte: tv.texte, annee: eng[8] ?? tv.annee, intitule: eng[7].trim(),
    lecture: (eng[9] ?? '').trim(), partie: propre(eng[6]),
    engagement: { date, moment: eng[5] },
    motions, examen: ex ? { date: isoDe(ex[1], ex[2], ex[3], date), heure: heureDe(ex[4], ex[5]) } : undefined,
    precedent,
  };
}

/** Adresses des actualités officielles qui annoncent un dépôt de motions de censure. */
export function liensDepotsMotions(hub: string): string[] {
  return [...new Set([...hub.matchAll(/\/dyn\/actualites-accueil-hub\/[a-z0-9.\-]*motions?-de-censure[a-z0-9.\-]*/g)].map((m) => `https://www.assemblee-nationale.fr${m[0]}`))];
}

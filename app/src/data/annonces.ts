/**
 * Annonces de motions de censure dans le dérouleur officiel de la séance (bloc « Prochaine séance »).
 * Exemple réel (11 décembre 2026) :
 *   LIBRE « Deux motions de censure »
 *   LIBRE « (art. 49, al. 3, de la Constitution) (discussion commune et votes) »
 *   LIBRE « (deuxième partie du PLFSS pour 2027) »
 * Sans dépendance à React : partagé entre l'appli et le serveur de veille (dossier veille/).
 */
export interface AnnonceMotions {
  /** Jour de la séance annoncée (AAAA-MM-JJ) et heure d'ouverture (« 9 h »). */
  date: string; heure: string;
  nombre: number; article: '49-3' | '49-2' | null;
  /** Ce sur quoi le Gouvernement a engagé sa responsabilité, en clair (« la deuxième partie du projet de loi… »). */
  objet: string;
  /** Texte visé, reconnu dans l'annonce. */
  texte: 'plfss' | 'plf' | null; annee: string | null;
  /** Jour où l'Assemblée a publié l'annonce (en pratique, le jour de l'engagement de responsabilité). */
  publieLe: string;
  /** Dernière mise à jour du dérouleur par l'Assemblée (date et heure). */
  majLe?: string;
  /** Identifiant stable de l'annonce. */
  cle: string;
}

const liste = <T,>(x: T | T[] | undefined | null): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const NOMBRES: Record<string, number> = { une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };
export const RE_493 = /49,?\s?(alin[ée]a|al\.)?\s?3|49\.3|engag\w* (la |sa )?responsabilit/i;
const RE_492 = /49,?\s?(alin[ée]a|al\.)?\s?2\b/i;

/** Sigles officiels écrits en toutes lettres, pour un citoyen. */
export function enClair(s: string) {
  return s.replace(/\bPLFSS\b/g, 'projet de loi de financement de la sécurité sociale').replace(/\bPLFR\b/g, 'projet de loi de finances rectificative').replace(/\bPLF\b/g, 'projet de loi de finances');
}

export function texteVise(s: string): { texte: 'plfss' | 'plf' | null; annee: string | null } {
  const annee = s.match(/\b(20\d\d)\b/)?.[1] ?? null;
  if (/PLFSS|financement de la s[ée]curit[ée] sociale/i.test(s)) return { texte: 'plfss', annee };
  if (/\bPLF\b|loi de finances/i.test(s)) return { texte: 'plf', annee };
  return { texte: null, annee };
}

export function lireAnnonces(derouleur: any): AnnonceMotions[] {
  const r = derouleur?.racine;
  if (!r) return [];
  const date = String(r.jaune?.jaune_date_time ?? '').slice(0, 10);
  const publieLe = String(r.jaune?.extract_date_time ?? '').slice(0, 10) || date;
  const majLe = r.jaune?.extract_date_time ? String(r.jaune.extract_date_time) : undefined;
  const info = liste<any>(r.contenu?.phase).filter((p) => p?.phase_type === 'IS').flatMap((p) => liste<any>(p.ligne));
  const heure = info.filter((l) => /^NEXTSEANCEL3/.test(l.ligne_type ?? '')).map((l) => String(l.ligne_libelle_1 ?? '').toLowerCase().replace(/^à\s*/, '').replace(/\s*heures?/, ' h').trim())[0] ?? '';
  const lignes = info.filter((l) => l.ligne_type === 'LIBRE').map((l) => String(l.ligne_libelle_1 ?? '').trim()).filter(Boolean);
  const out: AnnonceMotions[] = [];
  for (let i = 0; i < lignes.length; i++) {
    const m = lignes[i].match(/^(une|deux|trois|quatre|cinq|six|\d+)\s+motions?\s+de\s+censure/i);
    if (!m) continue;
    // Les lignes entre parenthèses qui suivent précisent l'article et l'objet.
    const precisions: string[] = [lignes[i].slice(m[0].length)];
    for (let k = i + 1; k < lignes.length && /^\(/.test(lignes[k]); k++) precisions.push(lignes[k]);
    const tout = precisions.join(' ');
    const objets = [...tout.matchAll(/\(([^()]+)\)/g)].map((x) => x[1].trim()).filter((x) => !/^art\.|constitution|discussion commune|votes?$/i.test(x));
    const objet = objets.join(', ');
    const nombre = NOMBRES[m[1].toLowerCase()] ?? (Number(m[1]) || 1);
    const article = RE_493.test(tout) ? '49-3' : RE_492.test(tout) ? '49-2' : null;
    const tv = texteVise(objet || tout);
    // Articles ajoutés pour une phrase française : « article liminaire et première partie » → « l’article liminaire et la première partie ».
    const avecArticle = objet.replace(/^article/i, 'l’article').replace(/\bet ((?:premi|deuxi|second|troisi|quatri)\S* partie)/gi, 'et la $1').replace(/^((?:premi|deuxi|second|troisi|quatri)\S* partie|(?:nouvelle |premi\S+ |seconde |deuxi\S+ )?lecture)/i, 'la $1');
    out.push({ date, publieLe, majLe, heure, nombre, article, objet: enClair(avecArticle), ...tv, cle: `${date}-${(objet || String(out.length)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}` });
  }
  return out;
}

/** Nom complet du texte visé par une annonce (« Projet de loi de finances 2027 »). */
export function nomTexteVise(a: Pick<AnnonceMotions, 'texte' | 'annee'>): string | null {
  if (!a.texte) return null;
  return `${a.texte === 'plfss' ? 'Projet de loi de financement de la sécurité sociale' : 'Projet de loi de finances'}${a.annee ? ` ${a.annee}` : ''}`;
}

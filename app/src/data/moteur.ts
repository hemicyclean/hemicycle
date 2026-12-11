/**
 * Moteur de recherche d'Hémicycle.
 *
 * 1. `comprendre()` lit la demande telle qu'elle est écrite (fautes, sigles, formulations
 *    approximatives) et en tire une intention : un député, une commission, un lieu, une notion
 *    à expliquer, ou une recherche documentaire avec ses critères (sujet, période, statut…).
 * 2. `executer()` applique ces critères aux vraies données : celles de la législature en cours
 *    et l'index des archives officielles (législatures XIV à XVII).
 *
 * Tout se fait sur le téléphone, instantanément. Rien n'est inventé : une liste n'est jamais
 * présentée comme exhaustive, et la période couverte est toujours indiquée.
 * Ce fichier n'importe que des modules sans dépendance à React Native (il est testé hors appli).
 */
import CP_CIRCO from './cpCirco.json';
import { NOTIONS, type Notion } from './glossaire';
import type { Depute, Donnees, Texte } from './types';

/* ------------------------------------------------------------------ */
/* Texte : normalisation, mots, tolérance aux fautes                   */
/* ------------------------------------------------------------------ */

export const norm = (s: string) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ');
export const motsDe = (s: string) => norm(s).replace(/[^a-z0-9 -]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);

/** Distance d'édition bornée. */
export function distance(a: string, b: string, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); min = Math.min(min, cur[j]); }
    if (min > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const tolerance = (m: string) => (m.length >= 8 ? 2 : m.length >= 5 ? 1 : 0);
/** Le mot de la requête figure-t-il dans le texte (préfixe, ou à une faute de frappe près) ? */
export const correspondMot = (m: string, mots: string[]) => mots.some((w) => (m.length < 4 ? w === m : w.startsWith(m)) || (tolerance(m) > 0 && distance(m, w.slice(0, m.length + 1), tolerance(m)) <= tolerance(m)));
export const correspond = (requete: string[], texte: string) => { const mots = motsDe(texte); return requete.length > 0 && requete.every((m) => correspondMot(m, mots)); };

/** Mots sans valeur de recherche. */
const VIDES = new Set(('le la les de des du d l un une sur a au aux et en pour par que qui quoi est il elle ils elles ce ces cet cette son sa ses leur leurs mon ma mes notre nos votre vos ' +
  'quand quel quelle quels quelles s se y on ne pas plus tous toutes tout toute meme aussi deja encore avec dans entre depuis avant apres jusqu ' +
  'sors sortir moi retrouve retrouver trouve trouver cherche chercher montre montrer affiche donne donner liste lister voir veux voudrais je j m me peux peut ' +
  'ont ete etait sont sera seront fait faire a-t-il ont-ils t il est-ce comment pourquoi combien ou quoi ' +
  'textes texte lois loi relatifs relatives relatif relative concernant concerne concernent sujet propos lien lies liees qu aient ait').split(' '));
/** Mots qui décrivent la demande (type, statut, période) et non son sujet. */
const OUTILS = new Set(('vote votes votee votees voter votant ont-vote adopte adoptes adoptee adoptees adoption rejete rejetes rejetee rejetees rejet examine examines examinee examinees ' +
  'promulgue promulguee promulguees devenu devenus devenue devenues deposes depose deposee deposees discussion cours actuellement amendement amendements question questions ecrite ecrites ' +
  'orale orales scrutin scrutins proposition propositions projet projets resolution resolutions depute deputes deputee legislature legislatures contre pour abstention ' +
  'non jamais mandat debut prochain prochains prochaine prochaines semaine mois annee annees parlementaire parlementaires travaux important importants ' +
  'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre').split(' '));

/* ------------------------------------------------------------------ */
/* Dictionnaires : sujets, commissions, sigles                         */
/* ------------------------------------------------------------------ */

/** Sujets reconnus : chaque mot de la demande ouvre une famille d'expressions officielles. */
export const SUJETS: { cle: string; libelle: string; mots: RegExp; motif: RegExp }[] = [
  { cle: 'agriculture', libelle: 'l’agriculture', mots: /^(agri|agricult|agricole|paysan|eleveur|elevage|ferme|pac)/, motif: /agricult|agricole|paysan|[ée]levage|[ée]leveur|exploitations? agricoles?|foncier agricole|viticult|semences|phytosanitaire|pesticide|alimentation|agroalimentaire|p[êe]che maritime/i },
  { cle: 'islamisme', libelle: 'l’islamisme et le séparatisme', mots: /^(islamis|separatis|radicalis|jihad|djihad|entrisme|freres)/, motif: /islamis|s[ée]paratism|radicalisation|principes de la R[ée]publique|entrisme|fr[èe]res musulmans|djihad|jihad/i },
  { cle: 'immigration', libelle: 'l’immigration', mots: /^(immigr|migra|migrant|etranger|asile|sans-papier|clandestin|oqtf|regularisation)/, motif: /immigr|migra|[ée]trangers?\b|asile|nationalit|titre de s[ée]jour|r[ée]gularisation|r[ée]tention administrative|\bOQTF\b/i },
  { cle: 'retraites', libelle: 'les retraites', mots: /^(retraite|pension)/, motif: /retraite|pension de (?:retraite|vieillesse|r[ée]version)|minimum vieillesse|[âa]ge l[ée]gal/i },
  { cle: 'pouvoir-achat', libelle: 'le pouvoir d’achat', mots: /^(pouvoir d achat|achat|prix|salaire|smic|inflation|carburant|vie chere)/, motif: /pouvoir d.achat|\bprix\b|salaires?|\bsmic\b|carburant|inflation|vie ch[èe]re|revenus?|consommat|indexation/i },
  { cle: 'sante', libelle: 'la santé', mots: /^(sante|hopita|medec|medic|soins|patient|desert|infirm|pharma)/, motif: /sant[ée]|h[ôo]pita|m[ée]dec|m[ée]dic|soins|patients?|infirmi|pharma|offre de soins/i },
  { cle: 'deserts-medicaux', libelle: 'les déserts médicaux', mots: /^(desert)/, motif: /d[ée]serts? m[ée]dica|acc[èe]s aux soins|d[ée]mographie m[ée]dicale|installation des m[ée]decins|offre de soins|r[ée]gulation (de l.)?installation|m[ée]decins? g[ée]n[ée]raliste|pénurie de m[ée]decins/i },
  { cle: 'logement', libelle: 'le logement', mots: /^(logement|loyer|locat|hlm|copropri|habitat|bail)/, motif: /logement|loyer|locatai|habitat|copropri[ée]t|\bHLM\b|bailleur|baux|meubl[ée]s de tourisme/i },
  { cle: 'securite', libelle: 'la sécurité', mots: /^(securite|police|gendarm|delinqu|insecurit|violence|crimin|narco|drogue)/, motif: /s[ée]curit[ée] (int[ée]rieure|publique|globale|quotidienne)|police|gendarm|d[ée]linqu|criminalit|narcotrafic|stup[ée]fiants|violences?/i },
  { cle: 'justice', libelle: 'la justice', mots: /^(justice|penal|prison|tribuna|magistra|juge)/, motif: /justice|p[ée]nal|prison|p[ée]nitentiaire|magistra|juridiction|tribunal|proc[ée]dure p[ée]nale/i },
  { cle: 'education', libelle: 'l’école et l’éducation', mots: /^(ecole|educat|scolaire|eleve|enseign|college|lycee|universit|etudiant)/, motif: /[ée]cole|scolaire|[ée]ducation|enseign|[ée]l[èe]ves?|coll[èe]ge|lyc[ée]e|universit|[ée]tudiant/i },
  { cle: 'environnement', libelle: 'l’environnement', mots: /^(environ|climat|ecolog|biodivers|pollution|dechet|eau)/, motif: /environnement|climat|biodiversit|pollution|d[ée]chets|\beau\b|[ée]cologi|plastique|for[êe]t/i },
  { cle: 'energie', libelle: 'l’énergie', mots: /^(energie|electric|nucleaire|eolien|solaire|gaz|petrole|renouvelable)/, motif: /[ée]nergi|[ée]lectricit|nucl[ée]aire|[ée]olien|solaire|renouvelable|hydrog[èe]ne|gaz\b/i },
  { cle: 'budget', libelle: 'le budget', mots: /^(budget|budgetaire|finances|plf|plfss|impot|fiscal|taxe|dette|deficit)/, motif: /loi de finances|financement de la s[ée]curit[ée] sociale|budg[ée]t|finances publiques|fiscal|imp[ôo]ts?|taxes?\b|dette|d[ée]ficit|comptes de l.[ÉE]tat|programmation des finances/i },
  { cle: 'epargne-salariale', libelle: 'l’épargne salariale', mots: /^(interessement|epargne-salariale|pee|perco|actionnariat)$/, motif: /[ée]pargne salariale|int[ée]ressement|participation des salari|partage de la valeur|actionnariat salari/i },
  { cle: 'travail', libelle: 'le travail et l’emploi', mots: /^(travail|emploi|chomage|salarie|entreprise|apprenti)/, motif: /travail|emploi|ch[ôo]mage|salari[ée]s?|apprentissage|formation professionnelle|dialogue social/i },
  { cle: 'defense', libelle: 'la défense', mots: /^(defense|armee|militaire|soldat|guerre)/, motif: /d[ée]fense|arm[ée]es?\b|militaire|programmation militaire|anciens combattants/i },
  { cle: 'numerique', libelle: 'le numérique', mots: /^(numerique|internet|reseaux sociaux|ia|intelligence artificielle|donnees|cyber|ecran)/, motif: /num[ée]rique|internet|r[ée]seaux sociaux|intelligence artificielle|donn[ée]es personnelles|cyber|[ée]crans|plateformes en ligne/i },
  { cle: 'famille', libelle: 'la famille et l’égalité', mots: /^(famille|enfant|parent|egalite|femme|feminicide|violences conjugales)/, motif: /famill|enfants?|parent|[ée]galit[ée]|femmes|violences conjugales|f[ée]minicide|protection de l.enfance/i },
  { cle: 'fin-de-vie', libelle: 'la fin de vie', mots: /^(fin de vie|euthanas|suicide assiste|aide a mourir|palliatif)/, motif: /fin de vie|aide [àa] mourir|soins palliatifs|euthanas|suicide assist/i },
  { cle: 'outre-mer', libelle: 'les outre-mer', mots: /^(outre-mer|outremer|caledonie|mayotte|guadeloupe|martinique|guyane|polynesie)/, motif: /outre-mer|Cal[ée]donie|Mayotte|Guadeloupe|Martinique|Guyane|La R[ée]union|Polyn[ée]sie|Wallis|Saint-Pierre/i },
  { cle: 'collectivites', libelle: 'les collectivités', mots: /^(collectivit|commune|maire|elus locaux|departement|region|intercommun)/, motif: /collectivit|communes?\b|maires?\b|[ée]lus locaux|intercommunal|d[ée]centralisation/i },
  { cle: 'transports', libelle: 'les transports', mots: /^(transport|train|sncf|route|voiture|automobil|aerien|velo)/, motif: /transports?|ferroviaire|\bSNCF\b|routi[èe]re|automobil|a[ée]rien|mobilit/i },
  { cle: 'culture', libelle: 'la culture', mots: /^(culture|cinema|audiovisuel|patrimoine|presse|musee|livre|sport)/, motif: /cultur|cin[ée]ma|audiovisuel|patrimoine|presse|mus[ée]es?|livre|sport/i },
  { cle: 'institutions', libelle: 'les institutions', mots: /^(constitution|institution|election|vote electronique|proportionnelle|referendum|parlement)/, motif: /constitution|[ée]lection|[ée]lectoral|r[ée]f[ée]rendum|proportionnelle|institutions?|mandat/i },
];

/** Commissions : sigles et mots usuels (« comdef », « défense »…). */
export const COMMISSIONS: { alias: string[]; motif: RegExp }[] = [
  { alias: ['comdef', 'cdef', 'defense', 'defense nationale', 'armees', 'forces armees', 'commission defense', 'commission de la defense'], motif: /d[ée]fense nationale/i },
  { alias: ['comfi', 'cofi', 'cfin', 'finances', 'commission finances', 'commission des finances', 'budget commission'], motif: /commission des finances/i },
  { alias: ['comlois', 'cl', 'lois', 'commission des lois', 'commission lois'], motif: /commission des lois/i },
  { alias: ['cas', 'affaires sociales', 'commission des affaires sociales', 'comsoc', 'sociales'], motif: /affaires sociales/i },
  { alias: ['cae', 'affaires economiques', 'commission des affaires economiques', 'eco'], motif: /affaires [ée]conomiques/i },
  { alias: ['cafe', 'caet', 'affaires etrangeres', 'commission des affaires etrangeres', 'etrangeres'], motif: /affaires [ée]trang[èe]res/i },
  { alias: ['cac', 'cace', 'culture', 'affaires culturelles', 'education', 'commission des affaires culturelles', 'culture et education'], motif: /affaires culturelles/i },
  { alias: ['cdd', 'developpement durable', 'commission du developpement durable', 'amenagement du territoire'], motif: /d[ée]veloppement durable/i },
  { alias: ['cae europe', 'affaires europeennes', 'commission des affaires europeennes', 'europe'], motif: /affaires europ[ée]ennes/i },
];

const SIGLES: [RegExp, string][] = [
  [/\bplfss\b/g, 'financement de la securite sociale'], [/\bplf\b/g, 'loi de finances'], [/\bplfr\b/g, 'loi de finances rectificative'],
  [/\bcmp\b/g, 'commission mixte paritaire'], [/\bqag\b/g, 'questions au gouvernement'], [/\bqe\b/g, 'questions ecrites'], [/\bqosd\b/g, 'questions orales sans debat'],
  [/\b(tickets?|cheques?)[ -]?(resto|restos|restau|restaurants?|dejeuner)\b/g, 'titre restaurant'], [/\btitres?[ -]restaurants?\b/g, 'titre restaurant'],
  [/\bppl\b/g, 'proposition de loi'], [/\bpjl\b/g, 'projet de loi'], [/\bppr\b/g, 'proposition de resolution'], [/\b49 ?[.,]? ?3\b/g, '49-3'], [/\bsecu\b/g, 'securite sociale'],
];

/* ------------------------------------------------------------------ */
/* Index des archives (branche « index »)                              */
/* ------------------------------------------------------------------ */

/** [leg, uid, titre, procédure, dépôt, issue, date de l'issue, loi, thème, auteur, lien Sénat, lien Légifrance, premier passage en séance] */
export type LigneDossier = [number, string, string, string, string, string, string, string, string, string, string, string, string?];
export interface IndexDossiers { genereLe?: string; lignes: LigneDossier[] }
/** [uid, numéro, auteur, date, rubrique, analyse, réponse, ministère, close] */
export type LigneQuestion = [string, number | string, string, string, string, string, string, string, number];
export interface IndexQuestions { leg: number; lignes: LigneQuestion[] }
/** [id, numéro, date, objet, type, résultat, pour, contre, abstention, dossier, titre du dossier, demandeur, catégorie, groupes?] */
export type LigneScrutin = [string, number, string, string, string, string, number, number, number, string, string, string, string, ([string, string, number, number, number, number][])?];
export interface IndexScrutins { lignes: LigneScrutin[] }
/** [uid, numéro, date, dossier, texte, auteur, organe, objet] */
export type LigneAmendement = [string, string, string, string, string, string, string, string];
export interface IndexAmendements { genereLe?: string; lignes: LigneAmendement[] }
export interface Couverture { genereLe: string; legislatures: Record<string, { du: string; au: string; dossiers?: number; scrutins?: number; questions?: number }>; limites: string[]; collaborateurs?: number }

export const LEGISLATURES: Record<number, { nom: string; du: string; au: string }> = {
  14: { nom: 'XIVe législature', du: '2012-06-20', au: '2017-06-20' },
  15: { nom: 'XVe législature', du: '2017-06-21', au: '2022-06-21' },
  16: { nom: 'XVIe législature', du: '2022-06-22', au: '2024-06-09' },
  17: { nom: 'XVIIe législature', du: '2024-07-18', au: '' },
};
export const legDeDate = (d: string) => (d >= '2024-07-18' ? 17 : d >= '2022-06-22' ? 16 : d >= '2017-06-21' ? 15 : 14);

export const ISSUES: Record<string, { libelle: string; tone: 'done' | 'live' | 'senat' | 'com' | 'neutral' | 'rejet' }> = {
  'promulgue': { libelle: 'Devenu loi', tone: 'done' },
  'adopte-definitif': { libelle: 'Adopté définitivement', tone: 'done' },
  'adopte-an': { libelle: 'Adopté par l’Assemblée', tone: 'com' },
  'adopte-senat': { libelle: 'Adopté par le Sénat', tone: 'senat' },
  'rejete-an': { libelle: 'Rejeté par l’Assemblée', tone: 'rejet' },
  'rejete-senat': { libelle: 'Rejeté par le Sénat', tone: 'rejet' },
  'commission': { libelle: 'Examiné en commission, pas en séance', tone: 'com' },
  'depose': { libelle: 'Déposé, jamais examiné', tone: 'neutral' },
};

/* ------------------------------------------------------------------ */
/* Compréhension de la demande                                         */
/* ------------------------------------------------------------------ */

export type Cible = 'textes' | 'amendements' | 'questions' | 'scrutins' | 'tout';
export type Statut = 'adopte' | 'promulgue' | 'rejete' | 'non-examine' | 'en-discussion' | 'seance';
export interface Periode { du?: string; au?: string; libelle: string }
export interface Criteres {
  cible: Cible;
  /** Sujets reconnus (dictionnaire) et mots libres restants. */
  sujets: string[]; mots: string[];
  periode: Periode;
  legislatures?: number[];
  statut?: Statut;
  typeDoc?: 'proposition' | 'projet' | 'resolution';
  /** Député(s) concerné(s) : nommé dans la demande, ou ceux du profil (« mon député », « nos »). */
  deputes: string[];
  position?: 'P' | 'C' | 'A';
  nature?: 'ensemble' | 'amendement' | 'article' | 'censure';
  annee?: string;
  /** Territoire qui doit être nommé dans l'intitulé (« notre circonscription ») : département et communes. */
  lieu?: string; lieux?: string[];
  /** Expression précise de la demande (« police municipale ») : prioritaire sur le sujet général. */
  expression?: string[];
}

export type Intention =
  | { type: 'depute'; depute: Depute; autres: Depute[] }
  | { type: 'commission'; organe: string }
  | { type: 'lieu'; lieu: string; deputes: Depute[] }
  | { type: 'collaborateur'; nom: string; deputes: Depute[] }
  | { type: 'notion'; notions: Notion[]; question: boolean }
  | { type: 'agenda'; organe: string; libelle: string }
  | { type: 'quand-vote'; texte: Texte }
  | { type: 'votes-depute'; depute: Depute; position?: 'P' | 'C' | 'A'; nature?: string }
  | { type: 'groupe'; groupe: string; positions: boolean; position?: 'P' | 'C' | 'A'; nature?: string }
  | { type: 'a-defendre'; deputes: string[] }
  | { type: 'prochains-votes' }
  | { type: 'recherche' };

export interface Comprehension {
  brut: string; q: string;
  intention: Intention;
  criteres: Criteres;
  /** Est-ce une question ouverte, à laquelle l'IA peut répondre en plus des résultats ? */
  question: boolean;
  /** Ce que le moteur a compris, en clair (affiché sous la barre). */
  compris: string[];
  /** Fichiers d'index nécessaires pour exécuter la recherche. */
  besoins: string[];
}

export interface Contexte {
  data: Donnees;
  profil?: { type: string; deputes: string[] } | null;
  communes?: Record<string, string[]> | null;
  collaborateurs?: { parDepute: Record<string, string[]> } | null;
  aujourdhui?: string;
}

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const sansZero = (s?: string) => (s ?? '').replace(/^0+(?=\d)/, '');

/** Période demandée. Sans précision : toutes les données disponibles. */
export function lirePeriode(q: string, aujourdhui: string, depute?: Depute): Periode {
  const an = aujourdhui.slice(0, 4);
  if (/(meme|y compris|aussi) avant|quelle que soit la date|depuis toujours|toutes (les )?(periodes|legislatures)/.test(q)) return { libelle: 'toutes les données disponibles' };
  if (/(depuis|au) (le )?debut (de son|du|de leur|de mon|de notre) mandat/.test(q)) return depute?.depuis ? { du: depute.depuis, libelle: `depuis le début du mandat (${depute.depuis.split('-').reverse().join('/')})` } : { du: LEGISLATURES[17].du, libelle: 'depuis le début de la législature' };
  if (/(depuis|au) (le )?debut de (la|cette) (legislature|mandature)|depuis (les )?(dernieres )?(elections|legislatives)( de 2024)?/.test(q)) return { du: LEGISLATURES[17].du, libelle: 'depuis le début de la législature (juillet 2024)' };
  let m = q.match(/entre (\d{4}) et (\d{4})/);
  if (m) return { du: `${m[1]}-01-01`, au: `${m[2]}-12-31`, libelle: `entre ${m[1]} et ${m[2]}` };
  m = q.match(/(?:depuis|apres|a partir de) (?:le |l )?(?:debut )?(?:(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) )?(\d{4})?/);
  if (m && (m[1] || m[2])) {
    if (m[1]) {
      const mo = MOIS.indexOf(m[1]) + 1;
      let y = m[2] ?? an;
      if (!m[2] && `${y}-${String(mo).padStart(2, '0')}-01` > aujourdhui) y = String(Number(y) - 1);
      return { du: `${y}-${String(mo).padStart(2, '0')}-01`, libelle: `depuis ${m[1].replace('fevrier', 'février').replace('aout', 'août').replace('decembre', 'décembre')} ${y}` };
    }
    return { du: `${m[2]}-01-01`, libelle: `depuis ${m[2]}` };
  }
  m = q.match(/avant (\d{4})/);
  if (m) return { au: `${Number(m[1]) - 1}-12-31`, libelle: `avant ${m[1]}` };
  m = q.match(/\ben (\d{4})\b/);
  if (m && !/pour \d{4}/.test(q)) return { du: `${m[1]}-01-01`, au: `${m[1]}-12-31`, libelle: `en ${m[1]}` };
  if (/cette semaine/.test(q)) return { du: aujourdhui, au: ajouter(aujourdhui, 7), libelle: 'cette semaine' };
  if (/ce mois/.test(q)) return { du: `${aujourdhui.slice(0, 8)}01`, libelle: 'ce mois-ci' };
  if (/cette annee/.test(q)) return { du: `${an}-01-01`, libelle: `en ${an}` };
  return { libelle: 'toutes les données disponibles' };
}
function ajouter(iso: string, n: number) { const [y, mo, d] = iso.split('-').map(Number); const x = new Date(Date.UTC(y, mo - 1, d + n)); return x.toISOString().slice(0, 10); }

/** Député nommé dans la demande (nom complet, nom de famille, fautes tolérées). */
export function deputeDans(deputes: Depute[], phrase: string): { d: Depute; score: number; autres: Depute[] } | undefined {
  const m = motsDe(phrase).filter((x) => !VIDES.has(x));
  const res: { d: Depute; score: number }[] = [];
  for (const d of deputes) {
    const n = motsDe(d.nom).filter((w) => !['de', 'du', 'le', 'la'].includes(w));
    const nomFamille = n.slice(1);
    let score = 0;
    for (const w of n) {
      const fam = nomFamille.includes(w);
      if (m.some((x) => x === w)) score += fam ? 3 : 1;
      else if (fam && w.length >= 6 && m.some((x) => x.length >= 6 && distance(x, w, 1) <= 1)) score += 2;
    }
    if (nomFamille.some((w) => m.some((x) => x === w || (w.length >= 6 && x.length >= 6 && distance(x, w, 1) <= 1))) && score >= 2) res.push({ d, score });
  }
  if (!res.length) return undefined;
  res.sort((a, b) => b.score - a.score);
  return { ...res[0], autres: res.slice(1).filter((x) => x.score === res[0].score).map((x) => x.d) };
}

/** Groupes politiques : sigles et noms usuels. */
const ALIAS_GROUPES: [RegExp, string][] = [
  [/\b(rn|rassemblement national|lepenistes?)\b/, 'RN'], [/\b(lfi|lfi nfp|insoumis\w*|france insoumise|melenchonistes?)\b/, 'LFI-NFP'],
  [/\b(soc|ps|socialistes?|parti socialiste)\b/, 'SOC'], [/\b(epr|renaissance|ensemble pour la republique|macronistes?)\b/, 'EPR'],
  [/\b(dr|lr|droite republicaine|les republicains|republicains)\b/, 'DR'], [/\b(ecos|ecologistes?|verts|eelv|ecologiste et social)\b/, 'ECOS'],
  [/\b(dem|modem|democrates|les democrates)\b/, 'DEM'], [/\b(hor|horizons)\b/, 'HOR'], [/\b(liot)\b/, 'LIOT'],
  [/\b(gdr|communistes?|gauche democrate et republicaine)\b/, 'GDR'], [/\b(udr|ciottistes?|union des droites)\b/, 'UDR'],
];
export function groupeDans(data: Donnees, q: string): string | undefined {
  for (const [re, ab] of ALIAS_GROUPES) if (re.test(q)) return data.groupes.find((g) => g.abrege === ab)?.id;
  return undefined;
}

/** Commission désignée par un sigle ou un mot usuel. */
export function commissionDans(data: Donnees, q: string, strict = false): string | undefined {
  const qq = ` ${q.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  for (const c of COMMISSIONS) {
    const ok = strict ? c.alias.some((a) => qq.trim() === a || qq.trim() === `commission ${a}`) : c.alias.some((a) => a.length > 3 && qq.includes(` ${a} `)) || c.alias.some((a) => qq.trim() === a);
    if (ok) { const o = Object.entries(data.organes).find(([, x]) => c.motif.test(x.nom)); if (o) return o[0]; }
  }
  if (/\bcommission\b/.test(q)) {
    const m = motsDe(q).filter((w) => w.length > 3 && !['commission', 'affaires', 'prochaine', 'prochain', 'reunion', 'travaux', 'quels', 'quelle', 'sont'].includes(w));
    const o = Object.entries(data.organes).find(([, x]) => x.type !== 'seance' && m.length && m.every((w) => correspondMot(w, motsDe(`${x.nom} ${x.court ?? ''}`))));
    if (o) return o[0];
  }
  return undefined;
}

/** Commune nommée dans la demande (« député de Salon-de-Provence »), via la table officielle. */
export function lieuDans(q: string, communes: Record<string, string[]> | null | undefined): { lieu: string; circos: string[] } | undefined {
  const cp = q.match(/\b(\d{5})\b/);
  const parCp = (CP_CIRCO as Record<string, string[]>)[cp?.[1] ?? ''];
  if (cp && parCp) return { lieu: cp[1], circos: parCp };
  if (!communes) return undefined;
  const m = q.match(/deputes? (?:de |d |du |des |a |pour |sur )(?:la |le |l |les )?(.+?)(?:\?|$)/);
  const cand = m ? [m[1].trim()] : [q.trim()];
  // « Paris 11e », « Marseille 3e » : arrondissement.
  for (const c of [...cand]) { const a = c.match(/^(paris|marseille|lyon) (\d{1,2})(e|er|eme)?\b/); if (a) cand.unshift(`${a[1]} ${a[2].padStart(2, '0')}`); }
  for (const c of cand) {
    const k = c.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').replace(/^(saint|sainte) /, (x) => x).trim();
    if (communes[k]) return { lieu: c, circos: communes[k] };
    const k2 = k.replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte');
    if (communes[k2]) return { lieu: c, circos: communes[k2] };
  }
  return undefined;
}
const deputesDesCircos = (deputes: Depute[], circos: string[]) => deputes.filter((d) => circos.includes(`${sansZero(d.numDepartement)}-${sansZero(d.numCirco)}`))
  .sort((a, b) => (a.numDepartement ?? '').localeCompare(b.numDepartement ?? '') || Number(a.numCirco) - Number(b.numCirco));

/** Collaborateur nommé (liste officielle publiée sur les fiches des députés). */
export function collaborateurDans(q: string, collab: Contexte['collaborateurs'], deputes: Depute[]): { nom: string; deputes: Depute[] } | undefined {
  if (!collab?.parDepute) return undefined;
  const m = motsDe(q).filter((x) => !VIDES.has(x) && !['collaborateur', 'collaboratrice', 'assistant', 'assistante', 'parlementaire'].includes(x));
  if (!m.length || m.length > 4) return undefined;
  const trouves = new Map<string, Set<string>>();
  for (const [id, noms] of Object.entries(collab.parDepute)) for (const n of noms) {
    const w = motsDe(n);
    const ok = m.length >= 2 ? m.every((x) => w.some((y) => y === x || (x.length >= 5 && distance(x, y, 1) <= 1))) : w.length > 1 && w.slice(1).some((y) => y === m[0]);
    if (ok) { if (!trouves.has(n)) trouves.set(n, new Set()); trouves.get(n)!.add(id); }
  }
  if (!trouves.size || trouves.size > 3) return undefined;
  const [nom, ids] = [...trouves][0];
  return { nom, deputes: deputes.filter((d) => ids.has(d.id)) };
}

/** Notions du guide pédagogique liées à la demande. */
const NOTIONS_PAR_MOTS: [RegExp, string][] = [
  [/amendements? (qui )?tomb|tombe|tombent|tombes/, 'amendement-tombe'],
  [/sieg\w* (dans|en) (les |une )?commission|choisi\w* .*commission|composition des commissions|membres? d.une commission|repartition .*commission/, 'composition-commissions'],
  [/texte (est |a ete )?rejete|rejet d.un texte|quand un texte est rejete/, 'texte-rejete'],
  [/ordres? du jour|qui decide .*(debat|examin)|conference des presidents/, 'ordre-du-jour'],
  [/projet .*proposition|proposition .*projet/, 'projet-proposition'],
  [/49-3|49 3|quarante-neuf/, '49-3'],
  [/commission mixte|\bcmp\b/, 'cmp'],
  [/niche|journee reservee/, 'journee-reservee'],
  [/navette/, 'navette'],
  [/censure/, 'motion-censure'],
  [/promulg/, 'promulgation'],
  [/article 40|irrecevab/, 'article-40'],
  [/cavalier|article 45/, 'article-45'],
  [/procedure acceleree/, 'procedure-acceleree'],
  [/rapporteur/, 'rapporteur'],
  [/scrutin public|vote nominatif/, 'scrutin-public'],
  [/vote solennel/, 'vote-solennel'],
  [/main levee/, 'vote-main-levee'],
  [/loi speciale/, 'loi-speciale'],
  [/conseil constitutionnel/, 'conseil-constitutionnel'],
  [/\bbudget\b.*(adopt|vote|fonctionne)|loi de finances/, 'plf'],
  [/questions? au gouvernement/, 'qag'],
];
export function notionsPour(q: string, brut: string): Notion[] {
  const cles = new Set<string>();
  for (const [re, cle] of NOTIONS_PAR_MOTS) if (re.test(q)) cles.add(cle);
  for (const n of NOTIONS) if (n.motif.test(brut)) cles.add(n.cle);
  return [...cles].map((c) => NOTIONS.find((n) => n.cle === c)).filter((n): n is Notion => !!n).slice(0, 4);
}

const QUESTION = /^(comment|pourquoi|qu est ce|qu est-ce|c est quoi|a quoi sert|quelle (est )?la difference|que se passe|que veut dire|que signifie|explique|expliquez|definition|peut-on|peux-tu|est-ce que|est ce que|qui (decide|fixe|choisit|vote)|combien de temps|en quoi)/;

export function comprendre(brut: string, ctx: Contexte): Comprehension {
  const { data } = ctx;
  const aujourdhui = ctx.aujourdhui ?? data.aujourdhui;
  let q = norm(brut).replace(/\s+/g, ' ').trim();
  for (const [re, v] of SIGLES) q = q.replace(re, v);
  const compris: string[] = [];
  const besoins = new Set<string>();
  const question = QUESTION.test(q) || /\?$/.test(brut.trim()) && /^(qu|comment|pourquoi|que|quel)/.test(q) && !/^(quels?|quelles?) (textes|deputes|amendements|questions|propositions|projets|sont les prochain)/.test(q);
  const profilDeps = ctx.profil?.deputes ?? [];
  const pourMoi = /\b(mon|ma|mes|notre|nos) (depute|deputee|deputes|amendements?|questions?|circonscription|commission|textes?)\b|\bnos\b/.test(q);

  // Critères généraux
  const lieuTot = /deput\w* (de|d|du|des|a|pour) /.test(q) ? lieuDans(q, ctx.communes) : undefined;
  // Un groupe nommé (« France insoumise ») passe avant un député dont le nom ressemble (« Marie-France… »),
  // sauf si le nom complet du député figure dans la demande.
  const nommeBrut = lieuTot ? undefined : deputeDans(data.deputes, q);
  const nomComplet = nommeBrut ? norm(nommeBrut.d.nom).replace(/[^a-z0-9]+/g, ' ').trim() : '';
  const nomme = nommeBrut && groupeDans(data, q) && !q.replace(/[^a-z0-9]+/g, ' ').includes(nomComplet) ? undefined : nommeBrut;
  const depute = nomme?.d ?? (pourMoi && profilDeps.length === 1 ? data.deputes.find((d) => d.id === profilDeps[0]) : undefined);
  const deputes = nomme ? [nomme.d.id] : pourMoi ? profilDeps : [];
  const periode = lirePeriode(q, aujourdhui, depute);
  const sujets = SUJETS.filter((s) => motsDe(q).some((w) => s.mots.test(w)) || s.mots.test(q.replace(/^.*?\b(sur|concernant|relatif[s]? a|lies? a) (l |la |le |les )?/, ''))).map((s) => s.cle);
  // « Déserts médicaux » est plus précis que « santé ».
  if (sujets.includes('deserts-medicaux')) sujets.splice(sujets.indexOf('sante'), sujets.includes('sante') ? 1 : 0);
  const cible: Cible = /amendement/.test(q) ? 'amendements'
    : /question(s)? (ecrite|orale|au gouvernement|parlementaire)|questions? ecrites|^questions?\b/.test(q) ? 'questions'
    : /(ont|a|avez|ai) vote|qui a vote|vote (contre|pour)|votes? (de|des|du)|scrutin|votants?/.test(q) && !/textes? votes/.test(q) ? 'scrutins'
    : /\btextes?\b|\blois?\b|propositions? de (loi|resolution)|projets? de loi|dossiers?/.test(q) ? 'textes' : 'tout';
  const statut: Statut | undefined = /qu ils aient|quel que soit|adoptes, rejetes|adoptes ou rejetes/.test(q) ? undefined
    : /(passe|passes|passee|passees|examine|examines|discute|discutes|debattu|debattus|venu|venus|arrive|arrives)s? en seance|en seance( publique)?|dans l hemicycle/.test(q) ? 'seance'
    : /devenu\w* (des |une )?lois?|promulgu|entre\w* en vigueur/.test(q) ? 'promulgue'
    : /en discussion|en cours (d examen|de discussion)?|actuellement|en ce moment/.test(q) ? 'en-discussion'
    : /non examine|jamais examine|pas examine|pas ete examine|en attente/.test(q) ? 'non-examine'
    : /rejete/.test(q) ? 'rejete'
    : /adopte|textes? votes|\bvotes\b(?! contre| pour)|qui ont ete votes|ont ete adoptes/.test(q) && cible !== 'scrutins' ? 'adopte' : undefined;
  const typeDoc = /propositions? de resolution/.test(q) ? 'resolution' : /propositions? de loi/.test(q) ? 'proposition' : /projets? de loi/.test(q) ? 'projet' : undefined;
  const position = /\bcontre\b/.test(q) ? 'C' : /\bpour\b(?! \d{4})/.test(q) && /vote/.test(q) ? 'P' : /abstenu|abstention/.test(q) ? 'A' : undefined;
  const nature = /censure/.test(q) ? 'censure' : /sur (l ensemble|les textes)|textes?/.test(q) && cible === 'scrutins' ? 'ensemble' : undefined;
  const leg = q.match(/\b(xiv|xv|xvi|xvii|14|15|16|17)e? legislature/);
  const legislatures = leg ? [{ xiv: 14, xv: 15, xvi: 16, xvii: 17 }[leg[1] as 'xiv'] ?? Number(leg[1])] : /(cette|l actuelle|la presente) legislature/.test(q) ? [17] : undefined;
  const annee = q.match(/\b(?:pour |)(20\d\d)\b/)?.[1];
  const mots = motsDe(q).filter((w) => !VIDES.has(w) && !OUTILS.has(w) && !SUJETS.some((s) => sujets.includes(s.cle) && s.mots.test(w)) && !/^\d{4}$/.test(w) && !(nomme && motsDe(nomme.d.nom).includes(w)) && !['mon', 'nos', 'notre'].includes(w));
  const expression = motsDe(q).filter((w) => !VIDES.has(w) && !OUTILS.has(w) && !/^\d{4}$/.test(w) && !(nomme && motsDe(nomme.d.nom).includes(w)) && !['mon', 'nos', 'notre', 'seance', 'publique', 'hemicycle', 'passe', 'passes', 'debut', 'texte'].includes(w));
  const criteres: Criteres = { cible, sujets, mots, periode, legislatures, statut, typeDoc, deputes, position, nature, annee, expression: expression.length >= 2 && expression.length <= 5 ? expression : undefined };
  // « Textes qui concernent notre circonscription » : textes dont l'intitulé nomme le département.
  if (/circonscription|departement|territoire/.test(q) && depute?.departement && !/^(depute|qui est)/.test(q)) {
    criteres.lieu = depute.departement; criteres.deputes = [];
    const circo = `${sansZero(depute.numDepartement)}-${sansZero(depute.numCirco)}`;
    criteres.lieux = [norm(depute.departement), ...Object.entries(ctx.communes ?? {}).filter(([n, cs]) => n.length > 4 && !/\d/.test(n) && cs.includes(circo)).map(([n]) => n)]; criteres.mots = criteres.mots.filter((w) => !/circonscription|departement|territoire/.test(w));
    compris.push(`Lieu : ${depute.circonscription} (département ou commune nommés dans l’intitulé)`);
  }

  // Compte rendu de la compréhension
  if (sujets.length && !(expression.length >= 2 && expression.length <= 5)) compris.push(`Sujet : ${sujets.map((s) => SUJETS.find((x) => x.cle === s)!.libelle).join(', ')}`);
  if (nomme) compris.push(`Député : ${nomme.d.nom}`);
  else if (pourMoi && profilDeps.length) compris.push(profilDeps.length === 1 ? `Votre député : ${data.deputes.find((d) => d.id === profilDeps[0])?.nom ?? ''}` : `Vos ${profilDeps.length} députés`);
  if (criteres.expression && sujets.length) compris.push(`Expression : « ${criteres.expression.join(' ')} »`);
  if (criteres.expression && expressionsProches(criteres.expression).length) compris.push(`Élargi à : ${PROCHES.find(([re]) => re.test(criteres.expression!.join(' ')))![1].slice(0, 3).join(', ')}…`);
  if (statut) compris.push(`Statut : ${{ adopte: 'adoptés', promulgue: 'devenus des lois', rejete: 'rejetés', 'non-examine': 'jamais examinés', 'en-discussion': 'en discussion', seance: 'passés en séance publique' }[statut]}`);
  if (typeDoc) compris.push(`Type : ${{ proposition: 'propositions de loi', projet: 'projets de loi', resolution: 'propositions de résolution' }[typeDoc]}`);
  if (position) compris.push(`Vote : ${{ C: 'contre', P: 'pour', A: 'abstention' }[position]}`);
  compris.push(`Période : ${legislatures ? LEGISLATURES[legislatures[0]].nom : periode.libelle}`);

  const res = (intention: Intention): Comprehension => {
    if (intention.type === 'recherche') {
      if (cible === 'textes' || cible === 'tout') besoins.add('dossiers');
      if (cible === 'questions' || cible === 'tout') { besoins.add('questions:17'); if (!(periode.du && periode.du >= LEGISLATURES[17].du) && !(legislatures?.[0] === 17) && !deputes.length) { besoins.add('questions:16'); besoins.add('questions:15'); besoins.add('questions:14'); } }
      if (cible === 'amendements') besoins.add(deputes.length ? 'amendements-deputes' : 'amendements');
      if (cible === 'scrutins' || cible === 'tout') { besoins.add('scrutins:17'); if (!(periode.du && periode.du >= LEGISLATURES[17].du) && !(legislatures?.[0] === 17)) { besoins.add('scrutins:16'); besoins.add('scrutins:15'); besoins.add('scrutins:14'); } }
    }
    if (intention.type === 'votes-depute') { besoins.add('scrutins:17'); besoins.add(`votes:${intention.depute.id}`); }
    if (intention.type === 'groupe' && intention.positions) { besoins.add('scrutins:17'); besoins.add(`groupe:${intention.groupe}`); }
    return { brut, q, intention, criteres, question, compris, besoins: [...besoins] };
  };

  if (q.length < 2) return res({ type: 'recherche' });

  // 1. Profils professionnels : demandes de travail courantes.
  if (/a defendre/.test(q) && (deputes.length || profilDeps.length)) return res({ type: 'a-defendre', deputes: deputes.length ? deputes : profilDeps });
  if (/prochains? (votes?|scrutins?)( importants?| solennels?)?/.test(q) && !sujets.length) return res({ type: 'prochains-votes' });

  // 2. Notion à expliquer (question ouverte sur le fonctionnement de l'Assemblée).
  const notionsQ = question && !nomme ? notionsPour(q, brut) : [];
  if (notionsQ.length && !/prochain|a venir|mon depute|nos |notre /.test(q) && !(/quand/.test(q) && /vot|adopt/.test(q))) return res({ type: 'notion', notions: notionsQ, question: true });

  // 3. Prochaine réunion / prochains travaux d'une commission.
  if (/prochain|a venir|agenda|ordre du jour de/.test(q) && /reunion|travaux|commission|seance|agenda|ordre du jour/.test(q)) {
    const org = commissionDans(data, q) ?? (/commission de mon depute|ma commission|notre commission|commission de (mon|notre) depute/.test(q) && depute ? depute.commission : undefined)
      ?? (nomme ? nomme.d.commission : undefined);
    if (org) return res({ type: 'agenda', organe: org, libelle: data.organes[org]?.nom ?? '' });
    if (/seance/.test(q)) return res({ type: 'agenda', organe: 'seance', libelle: 'Séance publique' });
  }

  // 4. Quand un texte sera-t-il voté ?
  if (/quand|date|calendrier/.test(q) && /vot|adopt|examin/.test(q)) {
    const t = texteCourant(data, q, sujets, annee);
    if (t) return res({ type: 'quand-vote', texte: t });
  }

  // 5. Votes d'un député.
  if (nomme && /vot|scrutin/.test(q)) return res({ type: 'votes-depute', depute: nomme.d, position, nature: /textes?|ensemble/.test(q) ? 'ensemble' : nature });

  // 5 bis. Un groupe politique, ou ses positions (« positions du RN sur l'immigration »).
  const grp = !nomme && !/niche|journee reservee/.test(q) ? groupeDans(data, q) : undefined;
  if (grp) {
    const hors = (w: string) => !ALIAS_GROUPES.some(([re]) => re.test(w));
    criteres.mots = criteres.mots.filter((w) => hors(w) && !/^(position|positions|groupe|groupes|pense|soutien|oppose|opposes)$/.test(w));
    criteres.sujets = SUJETS.filter((x) => motsDe(q).filter(hors).some((w) => x.mots.test(w))).map((x) => x.cle);
    const k = compris.findIndex((x) => x.startsWith('Sujet'));
    if (k >= 0) { if (criteres.sujets.length) compris[k] = `Sujet : ${criteres.sujets.map((x) => SUJETS.find((y) => y.cle === x)!.libelle).join(', ')}`; else compris.splice(k, 1); }
    compris.unshift(`Groupe : ${data.groupes.find((g) => g.id === grp)?.nom ?? ''}`);
  }
  if (grp && (motsDe(q).length <= 3 || /position|vot|pense|soutien|oppos|pour|contre/.test(q))) {
    return res({ type: 'groupe', groupe: grp, positions: /position|vot|pense|soutien|oppos|contre|pour/.test(q) || !!criteres.sujets.length || criteres.mots.length > 0, position, nature: nature ?? (/amendement/.test(q) ? 'amendement' : 'ensemble') });
  }

  // 6. Député par lieu ou code postal.
  const lieu = lieuDans(q, ctx.communes);
  if (lieu && (/depute|elu|circonscription/.test(q) || motsDe(q).length <= 4)) {
    const deps = deputesDesCircos(data.deputes, lieu.circos);
    if (deps.length) return res({ type: 'lieu', lieu: brut.replace(/^.*?d[ée]put[ée]e?s? (de |d'|d’|du |des |à |pour )?/i, '').replace(/\?$/, '').trim() || lieu.lieu, deputes: deps });
  }

  // 7. Un nom de député seul.
  if (nomme && motsDe(q).filter((w) => !VIDES.has(w)).length <= 4 && cible === 'tout' && !sujets.length) return res({ type: 'depute', depute: nomme.d, autres: nomme.autres });

  // 8. Une commission seule (« Défense », « comdef », « commission des finances »).
  const comm = commissionDans(data, q, true) ?? (/^commission/.test(q) ? commissionDans(data, q) : undefined);
  if (comm) return res({ type: 'commission', organe: comm });

  // 9. Collaborateur parlementaire.
  if (!nomme && cible === 'tout' && !sujets.length) { const co = collaborateurDans(q, ctx.collaborateurs, data.deputes); if (co?.deputes.length) return res({ type: 'collaborateur', ...co }); }

  // 10. Question ouverte sans donnée à chercher : fiches du guide et réponse de l'IA.
  if (question && !sujets.length && !mots.length) return res({ type: 'notion', notions: notionsQ, question: true });
  // 11. Recherche documentaire.
  return res({ type: 'recherche' });
}

/** Texte en cours désigné par la demande (« budget 2027 », « loi de finances »…). */
export function texteCourant(data: Donnees, q: string, sujets: string[], annee?: string): Texte | undefined {
  const budget = /budget|loi de finances|financement de la securite sociale/.test(q) || sujets.includes('budget');
  const cands = data.textes.filter((t) => {
    const n = norm(t.titre);
    if (budget) return /loi de finances|financement de la securite sociale/.test(n) && (!annee || n.includes(annee)) && (/securite sociale/.test(q) ? /securite sociale/.test(n) : !/securite sociale/.test(n) || !/loi de finances/.test(q));
    const m = motsDe(q).filter((w) => !VIDES.has(w) && !OUTILS.has(w) && !/^quand|^date|^vot|^adopt|^exam|^calend/.test(w));
    return m.length > 0 && correspond(m, t.titre);
  });
  return cands.sort((a, b) => ((a.derniereActivite ?? '') < (b.derniereActivite ?? '') ? 1 : -1))[0];
}

/* ------------------------------------------------------------------ */
/* Exécution sur les données                                           */
/* ------------------------------------------------------------------ */

export interface Element {
  id: string; titre: string; detail?: string; date?: string; lien: string;
  statut?: { libelle: string; tone: string }; leg?: number; score: number; externe?: boolean;
}
export interface Resultats {
  textes: Element[]; amendements: Element[]; questions: Element[]; scrutins: Element[];
  total: Record<'textes' | 'amendements' | 'questions' | 'scrutins', number>;
  /** Répartition des textes trouvés par issue et par année (pour les graphiques). */
  parIssue: { cle: string; libelle: string; n: number; tone: string }[];
  parAnnee: { annee: string; n: number }[];
  /** Période réellement couverte par les sources interrogées. */
  couverture: string;
  limites: string[];
}

export interface Sources {
  dossiers?: IndexDossiers | null;
  questions?: Record<number, IndexQuestions | null>;
  scrutins?: Record<number, IndexScrutins | null>;
  amendements?: IndexAmendements | null;
  /** Amendements des députés du profil (fichiers activite/<PA>.json, colonnes officielles). */
  amendementsDeputes?: Record<string, { lignes: unknown[][]; colonnes?: string[]; titres?: Record<string, string> } | null>;
  acteurs?: Record<string, string> | null;
}

/** Expressions proches : une recherche intelligente élargit aux formulations voisines. */
export const PROCHES: [RegExp, string[]][] = [
  [/^polices? municipales?$/, ['forces de l’ordre', 'forces de sécurité intérieure', 'policiers', 'agents de police', 'gardes champêtres', 'police nationale', 'gendarmes', 'sécurité du quotidien']],
  [/^forces? (de )?(l )?ordres?$/, ['policiers', 'gendarmes', 'police nationale', 'gendarmerie nationale', 'polices municipales', 'forces de sécurité intérieure', 'agents de police']],
  [/^(policiers?|police nationale|polices? nationales?)$/, ['forces de l’ordre', 'gendarmes', 'polices municipales', 'forces de sécurité intérieure']],
  [/^(gendarmes?|gendarmerie)/, ['forces de l’ordre', 'policiers', 'forces de sécurité intérieure']],
  [/^(sapeurs? pompiers?|pompiers?)$/, ['sécurité civile', 'services d’incendie et de secours']],
  [/^deserts? medicaux$/, ['accès aux soins', 'offre de soins', 'démographie médicale', 'installation des médecins']],
  [/^fin de vie$/, ['aide à mourir', 'soins palliatifs']],
  [/^pouvoir (d )?achat$/, ['salaires', 'prix', 'smic', 'inflation', 'carburants']],
  [/^(elus? locaux|maires?)$/, ['statut de l’élu', 'collectivités territoriales', 'communes']],
  [/^(narcotrafic|trafic de stupefiants)$/, ['stupéfiants', 'criminalité organisée', 'narcotrafic']],
  [/^(violences? faites aux femmes|violences conjugales)$/, ['violences intrafamiliales', 'féminicides', 'violences conjugales']],
  [/^(agriculteurs?|agriculture)$/, ['exploitants agricoles', 'éleveurs', 'paysans']],
];
export const expressionsProches = (expr: string[]) => {
  const k = expr.join(' ');
  const l = PROCHES.find(([re]) => re.test(k))?.[1] ?? [];
  return l.map((p) => motsDe(p).filter((w) => !VIDES.has(w)));
};
/** L'expression précise figure-t-elle dans l'intitulé (pluriels tolérés) ? */
export function contientExpression(titre: string, expr: string[]) {
  const t = ` ${norm(titre).replace(/[^a-z0-9]+/g, ' ')} `;
  return new RegExp(` ${expr.map((w) => w.replace(/s$/, '') + 's?').join(' (?:\\w+ ){0,2}')} `).test(t);
}
/** Score de pertinence d'un intitulé pour les critères. 0 = hors sujet. */
export function pertinence(titre: string, c: Criteres): number {
  const n = norm(titre);
  let s = 0;
  if (c.expression && (c as Criteres & { strict?: boolean }).strict) {
    if (contientExpression(titre, c.expression)) s += 8;
    else if (expressionsProches(c.expression).some((p) => contientExpression(titre, p))) s += 4;
    else return 0;
  }
  if (c.lieu) { const t = ` ${n.replace(/[^a-z0-9]+/g, ' ')} `; if (!(c.lieux ?? [norm(c.lieu)]).some((l) => t.includes(` ${l.replace(/[^a-z0-9]+/g, ' ')} `))) return 0; s += 4; }
  if (c.sujets.length) {
    const ok = c.sujets.map((k) => SUJETS.find((x) => x.cle === k)!).filter((x) => x.motif.test(titre));
    if (!ok.length) return 0;
    s += 4 * ok.length;
  }
  if (c.mots.length) {
    if (correspond(c.mots, titre)) s += 3 + (n.includes(c.mots.join(' ')) ? 3 : 0);
    else if (!c.sujets.length) return 0;
    else s -= 1;
  }
  if (c.annee && n.includes(c.annee)) s += 3;
  else if (c.annee && c.sujets.includes('budget')) return 0;
  return Math.max(s, c.sujets.length || c.mots.length ? 1 : 0);
}
const dansPeriode = (d: string, p: Periode) => (!p.du || d >= p.du) && (!p.au || d <= p.au);
const recence = (d: string) => (d ? (Number(d.slice(0, 4)) - 2012) / 30 : 0);
const statutOk = (etat: string, s?: Statut, seance?: string) => !s || (s === 'seance' ? !!seance || /^(promulgue|adopte-an|rejete-an|adopte-definitif)$/.test(etat) : s === 'adopte' ? /^(promulgue|adopte)/.test(etat) : s === 'promulgue' ? etat === 'promulgue' : s === 'rejete' ? /^rejete/.test(etat) : s === 'non-examine' ? /^(depose|commission)$/.test(etat) : true);

export function executer(comp: Comprehension, src: Sources, data: Donnees): Resultats {
  // Si l'expression précise (« police municipale ») apparaît dans des intitulés, on s'y tient :
  // le sujet général (« sécurité ») ne sert qu'à défaut.
  const c: Criteres & { strict?: boolean } = { ...comp.criteres };
  if (c.expression) {
    const titres = [...data.textes.map((t) => t.titre), ...(src.dossiers?.lignes.map((l) => l[2]) ?? []), ...Object.values(src.scrutins ?? {}).flatMap((f) => f?.lignes.map((l) => `${l[3]} ${l[10]}`) ?? []), ...Object.values(src.questions ?? {}).flatMap((f) => f?.lignes.map((l) => `${l[4]} ${l[5]}`) ?? [])];
    const proches = expressionsProches(c.expression);
    if (titres.some((t) => contientExpression(t, c.expression!) || proches.some((p) => contientExpression(t, p)))) { c.strict = true; c.sujets = []; c.mots = []; }
  }
  const r: Resultats = { textes: [], amendements: [], questions: [], scrutins: [], total: { textes: 0, amendements: 0, questions: 0, scrutins: 0 }, parIssue: [], parAnnee: [], couverture: '', limites: [] };
  const legOk = (l: number) => !c.legislatures || c.legislatures.includes(l);
  const sansCritere = !c.sujets.length && !c.mots.length && !c.annee && !c.lieu && !c.strict;
  const legsCouvertes = new Set<number>();

  // Textes : dossiers en cours (données du jour) puis index des archives.
  if (c.cible === 'textes' || c.cible === 'tout') {
    const vus = new Set<string>();
    const textes: Element[] = [];
    if (c.statut === 'en-discussion' || !src.dossiers) {
      for (const t of data.textes) {
        const sc = pertinence(t.titre, c); if (!sc && !sansCritere) continue;
        if (c.typeDoc && !new RegExp(c.typeDoc === 'projet' ? 'projet' : c.typeDoc === 'resolution' ? 'r[ée]solution' : 'proposition', 'i').test(t.type)) continue;
        if (c.statut && c.statut !== 'en-discussion' && !(c.statut === 'adopte' && t.etape >= 2)) continue;
        vus.add(t.id);
        textes.push({ id: t.id, titre: t.titre, detail: `${t.type} · ${t.statut}`, date: t.derniereActivite, lien: `/texte/${t.id}`, statut: { libelle: t.statut, tone: t.tone }, leg: 17, score: sc + 2 + recence(t.derniereActivite ?? '') });
      }
      legsCouvertes.add(17);
    }
    if (src.dossiers && c.statut !== 'en-discussion') {
      for (const l of src.dossiers.lignes) {
        const [leg, uid, titre, procedure, depot, etat, dateEtat, loi] = l;
        if (!legOk(leg) || vus.has(uid)) continue;
        if (c.deputes.length && !c.deputes.includes(l[9])) continue;
        if (c.typeDoc && !new RegExp(c.typeDoc === 'projet' ? '^projet' : c.typeDoc === 'resolution' ? 'r[ée]solution' : '^proposition de loi', 'i').test(procedure)) continue;
        if (!c.typeDoc && /r[ée]solution|commission d.enqu[êe]te|rapport/i.test(procedure) && c.statut) continue;
        if (!statutOk(etat, c.statut, l[12])) continue;
        const dRef = c.statut === 'seance' ? l[12] || dateEtat : c.statut ? dateEtat || depot : depot || dateEtat;
        if (!dansPeriode(dRef, c.periode)) continue;
        const sc = pertinence(titre, c); if (!sc && !sansCritere) continue;
        const enCours = data.textes.find((t) => t.id === uid);
        const iss = ISSUES[etat] ?? ISSUES.depose;
        textes.push({
          id: uid, titre, detail: [procedure, loi, `${LEGISLATURES[leg]?.nom ?? ''}`].filter(Boolean).join(' · '), date: dateEtat || depot,
          lien: enCours ? `/texte/${uid}` : `/dossier/${uid}`, statut: enCours ? { libelle: enCours.statut, tone: enCours.tone } : iss, leg, score: sc + recence(depot),
        });
      }
      for (const l of [14, 15, 16, 17]) if (legOk(l)) legsCouvertes.add(l);
    }
    textes.sort((a, b) => b.score - a.score || ((a.date ?? '') < (b.date ?? '') ? 1 : -1));
    r.total.textes = textes.length;
    const issues = new Map<string, { libelle: string; n: number; tone: string }>();
    const annees = new Map<string, number>();
    for (const t of textes) {
      const k = t.statut?.libelle ?? '—'; const v = issues.get(k) ?? { libelle: k, n: 0, tone: t.statut?.tone ?? 'neutral' }; v.n++; issues.set(k, v);
      const a = (t.date ?? '').slice(0, 4); if (a) annees.set(a, (annees.get(a) ?? 0) + 1);
    }
    r.parIssue = [...issues].map(([cle, v]) => ({ cle, ...v })).sort((a, b) => b.n - a.n);
    r.parAnnee = [...annees].map(([annee, n]) => ({ annee, n })).sort((a, b) => (a.annee < b.annee ? -1 : 1));
    r.textes = textes.slice(0, 200);
  }

  // Questions écrites
  if ((c.cible === 'questions' || c.cible === 'tout') && src.questions) {
    const qs: Element[] = [];
    for (const [legS, f] of Object.entries(src.questions)) {
      const leg = Number(legS); if (!f || !legOk(leg)) continue;
      legsCouvertes.add(leg);
      for (const l of f.lignes) {
        const [uid, numero, auteur, date, rubrique, analyse, reponse] = l;
        if (c.deputes.length && !c.deputes.includes(auteur)) continue;
        if (!dansPeriode(date, c.periode)) continue;
        const sc = pertinence(`${rubrique} ${analyse}`, c); if (!sc && !(sansCritere && c.deputes.length)) continue;
        const nom = data.deputes.find((d) => d.id === auteur)?.nom ?? src.acteurs?.[auteur] ?? '';
        qs.push({ id: uid, titre: analyse || rubrique, detail: [`Question écrite n° ${numero}`, nom, rubrique, reponse ? 'réponse publiée' : 'sans réponse'].filter(Boolean).join(' · '), date, lien: `https://questions.assemblee-nationale.fr/q${leg}/${leg}-${numero}QE.htm`, externe: true, leg, score: sc + recence(date) });
      }
    }
    qs.sort((a, b) => b.score - a.score || ((a.date ?? '') < (b.date ?? '') ? 1 : -1));
    r.total.questions = qs.length; r.questions = qs.slice(0, 200);
  }

  // Scrutins publics
  if ((c.cible === 'scrutins' || c.cible === 'tout') && src.scrutins) {
    const sc: Element[] = [];
    for (const [legS, f] of Object.entries(src.scrutins)) {
      const leg = Number(legS); if (!f || !legOk(leg)) continue;
      legsCouvertes.add(leg);
      for (const l of f.lignes) {
        const [, numero, date, objet, , resultat, pour, contre, abst, , titreDossier, , categorie] = l;
        if (!dansPeriode(date, c.periode)) continue;
        if (c.nature && categorie !== c.nature && !(c.nature === 'ensemble' && categorie === 'censure')) continue;
        const p = Math.max(pertinence(`${objet} ${titreDossier}`, c), 0); if (!p && !sansCritere) continue;
        const poids = categorie === 'ensemble' ? 3 : categorie === 'censure' || categorie === 'motion' ? 2 : 0;
        sc.push({ id: `${leg}-${numero}`, titre: objet.charAt(0).toUpperCase() + objet.slice(1), detail: `${resultat} · ${pour} pour, ${contre} contre, ${abst} abst. · ${LEGISLATURES[leg].nom}`, date, lien: leg === 17 ? `/scrutin/${numero}` : `/archives/scrutin/${leg}/${numero}`, statut: { libelle: resultat, tone: /adopt/i.test(resultat) ? 'done' : 'rejet' }, leg, score: p + poids + recence(date) });
      }
    }
    sc.sort((a, b) => b.score - a.score || ((a.date ?? '') < (b.date ?? '') ? 1 : -1));
    r.total.scrutins = sc.length; r.scrutins = sc.slice(0, 150);
  }

  // Amendements (législature en cours)
  if (c.cible === 'amendements') {
    const am: Element[] = [];
    const ajouter = (uid: string, numero: string, date: string, titre: string, auteur: string, objet: string, etat: string) => {
      if (!dansPeriode(date, c.periode)) return;
      const p = pertinence(`${objet} ${titre}`, c); if (!p && !sansCritere) return;
      const nom = data.deputes.find((d) => d.id === auteur)?.nom ?? '';
      am.push({ id: uid, titre: objet || `Amendement n° ${numero}`, detail: [`Amendement n° ${numero}`, nom, titre].filter(Boolean).join(' · '), date, lien: `/amendement/${uid}`, statut: { libelle: etat, tone: etat === 'Adopté' ? 'done' : 'neutral' }, leg: 17, score: p + recence(date) });
    };
    if (c.deputes.length && src.amendementsDeputes) {
      for (const [id, f] of Object.entries(src.amendementsDeputes)) {
        if (!f) continue;
        const col = (n: string) => (f.colonnes ?? ['uid', 'numero', 'date', 'dossier', 'texte', 'article', 'organe', 'etat', 'raison', 'dateEtat', 'heure', 'detail', 'organeId', 'objet']).indexOf(n);
        for (const l of f.lignes as string[][]) {
          const etat = String(l[col('etat')]);
          if (c.statut === 'adopte' && etat !== 'adopte') continue;
          if (c.statut === 'rejete' && etat !== 'rejete') continue;
          ajouter(l[col('uid')], l[col('numero')], l[col('dateEtat')] || l[col('date')], f.titres?.[l[col('dossier')]] || l[col('texte')], id, l[col('objet')] ?? '', { adopte: 'Adopté', rejete: 'Rejeté', retire: 'Retiré', tombe: 'Tombé', irrecevable: 'Irrecevable' }[etat] ?? etat);
        }
      }
    } else if (src.amendements) {
      for (const l of src.amendements.lignes) ajouter(l[0], l[1], l[2], l[4], l[5], l[7], 'Adopté');
      r.limites.push('Recherche d’amendements par sujet : uniquement ceux adoptés, législature en cours (depuis juillet 2024).');
    }
    am.sort((a, b) => b.score - a.score || ((a.date ?? '') < (b.date ?? '') ? 1 : -1));
    r.total.amendements = am.length; r.amendements = am.slice(0, 200);
    legsCouvertes.add(17);
  }

  const legs = [...legsCouvertes].sort();
  r.couverture = legs.length ? `${LEGISLATURES[legs[0]].nom.replace('législature', '')}${legs.length > 1 ? `à ${LEGISLATURES[legs[legs.length - 1]].nom}` : ''} (${LEGISLATURES[legs[0]].du.slice(0, 4)} à aujourd’hui)`.replace(/^XIVe à/, 'Législatures XIV à').replace(/^(X\w+e) \(/, '$1 législature (') : '';
  if (legs.length > 1) r.couverture = `législatures ${legs.map((l) => ['XIV', 'XV', 'XVI', 'XVII'][l - 14]).join(', ')} (depuis ${LEGISLATURES[legs[0]].du.slice(0, 4)})`;
  else if (legs.length === 1) r.couverture = `${LEGISLATURES[legs[0]].nom} (${LEGISLATURES[legs[0]].du.slice(0, 4)}${legs[0] === 17 ? ' à aujourd’hui' : `-${LEGISLATURES[legs[0]].au.slice(0, 4)}`})`;
  if (c.lieu) r.limites.push(`Textes dont l’intitulé nomme le département (${c.lieu}) ou une commune de la circonscription : un texte qui concerne ce territoire sans le nommer n’apparaît pas.`);
  if (c.strict) r.limites.push(`Textes dont l’intitulé contient « ${c.expression!.join(' ')} »${expressionsProches(c.expression!).length ? ', puis ceux qui portent sur un sujet proche (classés après)' : ''}.`);
  else if (c.sujets.length || c.mots.length) r.limites.push('Repérage d’après les intitulés officiels : un texte qui ne mentionne pas le sujet dans son titre peut manquer.');
  return r;
}

/** Votes d'un député (législature en cours) : une lettre par scrutin, alignée sur scrutins.json. */
export function votesDepute(scrutins: { lignes: LigneScrutin[] }, votes: string, position?: string, nature?: string, periode?: Periode): Element[] {
  const out: Element[] = [];
  scrutins.lignes.forEach((l, i) => {
    const v = (votes[i] ?? '-').toUpperCase();
    if (v === '-' || v === '.' || v === 'N') return;
    if (position && v !== position) return;
    if (nature && l[12] !== nature) return;
    if (periode && !dansPeriode(l[2], periode)) return;
    out.push({ id: String(l[1]), titre: (l[10] || l[3]).charAt(0).toUpperCase() + (l[10] || l[3]).slice(1), detail: `${l[12] === 'ensemble' ? 'Texte' : 'Résultat'} : ${l[5].toLowerCase()} · scrutin n° ${l[1]}`, date: l[2], lien: `/scrutin/${l[1]}`, statut: { libelle: { P: 'Pour', C: 'Contre', A: 'Abstention' }[v] ?? v, tone: v === 'P' ? 'done' : v === 'C' ? 'rejet' : 'neutral' }, leg: 17, score: 0 });
  });
  return out;
}

/** Recherche rapide pour la saisie (noms, commissions, notions) : affichée dès les premières lettres. */
export function suggestions(brut: string, data: Donnees): { deputes: Depute[]; commissions: string[]; notions: Notion[]; textes: Texte[] } {
  const q = norm(brut).trim();
  const vide = { deputes: [], commissions: [], notions: [], textes: [] };
  if (q.length < 2) return vide;
  const m = motsDe(q).filter((w) => !VIDES.has(w));
  if (!m.length) return vide;
  const deputes = data.deputes.filter((d) => correspond(m, `${d.nom} ${d.circonscription} ${d.departement ?? ''}`)).slice(0, 6);
  const commissions = Object.entries(data.organes).filter(([, o]) => o.type !== 'seance' && (o.court ? correspond(m, `${o.nom} ${o.court}`) : false)).map(([id]) => id).slice(0, 4);
  const notions = NOTIONS.filter((n) => correspond(m, n.titre)).slice(0, 3);
  const textes = data.textes.filter((t) => correspond(m, t.titre)).slice(0, 5);
  return { deputes, commissions, notions, textes };
}

export const EXEMPLES = {
  citoyen: [
    'Comment fonctionne une commission mixte paritaire ?',
    'Pourquoi le Gouvernement utilise-t-il le 49.3 ?',
    'Quand le budget sera-t-il définitivement adopté ?',
    'Député de Salon-de-Provence',
    'Textes sur l’agriculture devenus des lois',
    'Questions écrites sur les déserts médicaux',
  ],
  pro: [
    'Nos amendements à défendre cette semaine',
    'Prochaine réunion de la commission de mon député',
    'Amendements de mon député adoptés depuis septembre',
    'Questions écrites de mon député sur la sécurité',
    'Prochains votes importants',
    'Textes sur l’immigration depuis 2024, adoptés, rejetés ou non examinés',
  ],
};

/** Positions d'un groupe (législature en cours) : une lettre par scrutin, alignée sur scrutins.json. */
export function positionsGroupe(scrutins: { lignes: LigneScrutin[] }, g: { positions: string; decomptes: ([number, number, number, number] | null)[] },
  o: { position?: string; nature?: string; criteres?: Criteres } = {}): (Element & { position: string; decompte?: [number, number, number, number] })[] {
  const out: (Element & { position: string; decompte?: [number, number, number, number] })[] = [];
  scrutins.lignes.forEach((l, i) => {
    const p = g.positions[i] ?? '-';
    if (p === '-') return;
    if (o.position && p !== o.position) return;
    if (o.nature && (o.nature === 'ensemble' ? !['ensemble', 'censure'].includes(l[12]) : l[12] !== o.nature)) return;
    if (o.criteres && !dansPeriode(l[2], o.criteres.periode)) return;
    const titre = (l[10] || l[3]);
    const sc = o.criteres && (o.criteres.sujets.length || o.criteres.mots.length) ? pertinence(`${l[3]} ${l[10]}`, o.criteres) : 1;
    if (!sc) return;
    const lib = { P: 'Pour', C: 'Contre', A: 'Abstention', N: 'Ne vote pas' }[p] ?? p;
    out.push({ id: String(l[1]), titre: titre.charAt(0).toUpperCase() + titre.slice(1), detail: `${l[12] === 'ensemble' ? 'Vote sur l’ensemble du texte' : l[12] === 'censure' ? 'Motion de censure' : l[12] === 'amendement' ? 'Vote sur un amendement' : l[12] === 'article' ? 'Vote sur un article' : 'Scrutin public'} · texte ${l[5].toLowerCase()}`, date: l[2], lien: `/scrutin/${l[1]}`, statut: { libelle: lib, tone: p === 'P' ? 'done' : p === 'C' ? 'rejet' : 'neutral' }, leg: 17, score: sc, position: p, decompte: g.decomptes[i] ?? undefined });
  });
  return out;
}

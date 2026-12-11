/**
 * Dossiers d'actualité : la logique éditoriale automatique d'Hémicycle.
 *
 * Au lieu d'empiler les événements par date, on les relie entre eux :
 *  - un dossier par texte faisant l'objet d'un ou plusieurs recours au 49.3 ;
 *  - dans ce dossier, chaque recours au 49.3 est une séquence distincte, avec SES motions de
 *    censure (dépôt, auteurs, discussion, votes, résultat) ;
 *  - le titre et le résumé suivent automatiquement le dernier développement confirmé.
 * S'y ajoutent les journées réservées (niches) et les textes examinés sur plusieurs jours.
 *
 * Sources officielles exploitées (aucune information n'est inventée ; ce qui manque est dit) :
 *  - actes des dossiers législatifs (données ouvertes) : engagement de responsabilité (DGVT),
 *    dépôt de motion de censure (MOTION), décisions, CMP ;
 *  - ordre du jour de la séance (points « Discussion de deux motions… », « Vote sur la motion
 *    déposée par… ») ;
 *  - dérouleur officiel de la séance, annonce de la prochaine séance (le plus rapide) ;
 *  - scrutins publics (page officielle lue en direct, puis données ouvertes).
 *
 * Importance : critères objectifs et institutionnels uniquement (nature de la procédure,
 * conséquences possibles, proximité de l'échéance, fraîcheur). Aucun critère ne dépend du
 * groupe politique à l'origine d'un événement.
 */
import { nomTexteVise, texteVise, type AnnonceMotions } from './annonces';
import { situationTexte } from './situation';
import { titreCourt } from './titres';
import type { Donnees, Journee, Reunion, Texte } from './types';

export type EtatDossier = 'en-cours' | 'a-venir' | 'termine';
export interface Etape { date: string; heure?: string; libelle: string; detail?: string; etat: 'fait' | 'en-cours' | 'a-venir'; lien?: string; marque?: boolean }
/** Statut d'une motion de censure, du plus incertain au plus définitif. */
export type StatutMotion = 'depot-annonce' | 'deposee' | 'examen-programme' | 'en-examen' | 'rejetee' | 'adoptee';
export const STATUTS_MOTION: Record<StatutMotion, { libelle: string; couleur: string; explication: string }> = {
  'depot-annonce': { libelle: 'Dépôt annoncé', couleur: '#B7791F', explication: 'Annoncée en séance par la présidence. Le dépôt officiel et l’ordre du jour ne sont pas encore publiés.' },
  deposee: { libelle: 'Déposée', couleur: '#1F3A93', explication: 'Dépôt officiel enregistré par l’Assemblée. La date d’examen n’est pas encore fixée à l’ordre du jour.' },
  'examen-programme': { libelle: 'Examen programmé', couleur: '#1F3A93', explication: 'Inscrite à l’ordre du jour officiel de la séance.' },
  'en-examen': { libelle: 'En cours d’examen', couleur: '#C0392B', explication: 'Discutée en ce moment dans l’hémicycle, avant le vote.' },
  rejetee: { libelle: 'Rejetée', couleur: '#6B7280', explication: 'Moins de 289 voix : le Gouvernement reste en place.' },
  adoptee: { libelle: 'Adoptée', couleur: '#C0392B', explication: 'Au moins 289 voix : le Gouvernement est renversé.' },
};
export interface MotionCensure {
  id: string; rang: number; statut: StatutMotion;
  auteurs?: string; groupes?: string[]; signataires?: number;
  /** Date du dépôt officiel (acte du dossier législatif), si publiée. */
  depot?: string;
  /** Examen : confirmé par l'ordre du jour officiel, ou seulement annoncé. */
  examen?: { date: string; heure?: string; confirme: boolean };
  scrutin?: { numero: number; pour: number; adoptee: boolean };
}
export type IssueRecours = 'depot-annonce' | 'delai-depot' | 'motions-deposees' | 'motions-a-voter' | 'votes-en-cours' | 'resultat-attendu' | 'rejetees' | 'adoptee' | 'sans-motion';
export interface Recours {
  /** Identifiant unique de l'engagement de responsabilité : texte, lecture, partie, date. */
  id: string; texteId: string;
  rang: number;
  /** Ce sur quoi porte l'engagement (« la deuxième partie du texte »), quand il est connu. */
  objet?: string;
  lecture?: string; lectureCode?: string;
  engagement?: { date: string; source: 'acte' | 'annonce' };
  discussion?: { date: string; heure?: string; nombre: number; source: 'ordre-du-jour' | 'derouleur' };
  motions: MotionCensure[];
  depots: string[];
  issue: IssueRecours;
}
export interface Question { q: string; r: string }
export interface Dossier {
  id: string; type: 'censure' | 'niche' | 'texte' | 'situation';
  /** Pour une situation d'ensemble : les dossiers qu'elle regroupe. */
  enfants?: string[];
  /** Sujet, en surtitre (« Projet de loi de finances 2027 »). */
  nom: string;
  titre: string; resume: string; etat: EtatDossier;
  /** Date du dernier développement (ou de l'échéance à venir). */
  date: string;
  prochaine?: Etape;
  frise: Etape[];
  recours: Recours[];
  questions: Question[];
  sources: { titre: string; url: string }[];
  notions: string[];
  texteId?: string; lien: string;
  score: number;
}
export interface Info { id: string; date: string; heure?: string; titre: string; lien: string; dossier?: string; marque?: boolean }

const NB = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'];
const nbMotions = (n: number) => `${NB[n] ?? n} motion${n > 1 ? 's' : ''} de censure`;
const maj = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const decaler = (iso: string, n: number) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const ecart = (a: string, b: string) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86_400_000);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export function jourEnClair(iso: string, auj: string, avecArticle = false) {
  const e = ecart(iso, auj);
  if (e === 0) return 'aujourd’hui';
  if (e === 1) return 'demain';
  if (e === -1) return 'hier';
  const [y, m, d] = iso.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d));
  return `${avecArticle ? 'le ' : ''}${e > 1 && e < 7 ? JOURS[dt.getUTCDay()] + ' ' : ''}${d === 1 ? '1er' : d} ${MOIS[m - 1]}`;
}
const rang = (n: number) => (n === 1 ? '1er' : `${n}e`);
const LECTURES: Record<string, string> = { AN1: 'première lecture', ANNLEC: 'nouvelle lecture', ANLDEF: 'lecture définitive', AN2: 'deuxième lecture', AN3: 'troisième lecture' };

/** Nom d'un texte tel qu'affiché (« Projet de loi de finances 2027 »). */
export const nomTexte = (t: Pick<Texte, 'titre'>) => titreCourt(t.titre).titre;
const estBudget = (t: Pick<Texte, 'titre'>) => /loi de finances|financement de la s[ée]curit[ée] sociale/i.test(t.titre);

/** Retrouve le texte visé par un intitulé libre (« deuxième partie du PLFSS pour 2027 »). */
function texteDepuis(libelle: string, textes: Texte[], candidats: string[] = []): Texte | undefined {
  const v = texteVise(libelle);
  const parmi = candidats.length ? textes.filter((t) => candidats.includes(t.id)) : [];
  if (parmi.length === 1 && !v.texte) return parmi[0];
  if (v.texte) {
    const re = v.texte === 'plfss' ? /financement de la s[ée]curit[ée] sociale/i : /^projet de loi de finances (?!rectificative)/i;
    const trouves = (parmi.length ? parmi : textes).filter((t) => re.test(t.titre) && (!v.annee || t.titre.includes(v.annee)));
    return trouves.sort((a, b) => ((a.derniereActivite ?? '') < (b.derniereActivite ?? '') ? 1 : -1))[0];
  }
  return parmi.length === 1 ? parmi[0] : undefined;
}

/** Lien du dossier d'actualité correspondant à une annonce de motions de censure. */
export function lienAnnonce(a: AnnonceMotions, textes: Texte[]): string {
  const t = texteDepuis(nomTexteVise(a) ?? a.objet, textes);
  return t ? `/actualite/censure-${t.id}` : `/journee/${a.date}`;
}

interface Discussion { texte?: string; date: string; publieLe?: string; heure?: string; nombre: number; objet?: string; source: 'ordre-du-jour' | 'derouleur'; auteurs: { texte: string; signataires: number }[] }
interface ScrutinMotion { numero: number; date: string; objet: string; pour: number; adoptee: boolean }

const objetDe = (p: string) => {
  const m = p.match(/\(([^()]*?)(?:…|\)|$)/);
  let o = m?.[1]?.trim();
  if (!o || /^art\.|constitution/i.test(o)) return undefined;
  if (o.endsWith('…') || !p.includes(o + ')')) return undefined;
  // « nouvelle lecture de la deuxième partie » : la lecture est connue par ailleurs, on garde la partie.
  o = o.replace(/^(en )?(nouvelle|premi[eè]re|deuxi[eè]me) lecture,? (de |du |des )?/i, '').replace(/^lecture d[ée]finitive,? (de |du |des )?/i, '');
  return /^(la|le|l’|les) /i.test(o) ? o : /partie/i.test(o) ? `la ${o}` : o;
};

/** Discussions de motions de censure : ordre du jour publié + annonces du dérouleur. */
function discussions(data: Donnees, annonces: AnnonceMotions[]): Discussion[] {
  const out: Discussion[] = [];
  for (const e of data.agenda) {
    if (e.organe !== 'seance' || e.etat === 'annulee') continue;
    let courante: Discussion | null = null;
    for (const p of e.points?.length ? e.points : [e.objet]) {
      if (/motions? de censure/i.test(p) && !/^vote/i.test(p) && !/proposition de loi|constructive/i.test(p)) {
        const nombre = NB.indexOf((p.match(/(une|deux|trois|quatre|cinq|six) motions?/i)?.[1] ?? 'une').toLowerCase()) || 1;
        const t = texteDepuis(p, data.textes, e.textes ?? (e.texte ? [e.texte] : []));
        courante = { texte: t?.id, date: e.date, heure: e.heure, nombre, objet: objetDe(p), source: 'ordre-du-jour', auteurs: [] };
        out.push(courante);
      } else if (/^vote sur la motion de censure/i.test(p) && courante) {
        const corps = p.replace(/^vote sur la motion de censure déposée par /i, '');
        const autres = Number(corps.match(/ et (\d+) (?:autres )?députés\.?$/i)?.[1] ?? 0);
        const noms = corps.replace(/ et \d+ (?:autres )?députés\.?$/i, '');
        courante.auteurs.push({ texte: noms, signataires: noms.split(/,\s*| et /).length + autres });
      }
    }
  }
  // Annonces du dérouleur : plus récentes que l'ordre du jour publié.
  for (const a of annonces) {
    if (a.article === '49-2') continue;
    const t = texteDepuis(nomTexteVise(a) ?? a.objet, data.textes);
    const deja = out.find((d) => d.date === a.date && (d.texte === t?.id || (!d.texte && !t)));
    if (deja) { deja.objet = deja.objet ?? a.objet.replace(/ du projet de loi.*$/, ''); deja.publieLe = deja.publieLe ?? a.publieLe; continue; }
    out.push({ texte: t?.id, date: a.date, publieLe: a.publieLe, heure: a.heure, nombre: a.nombre, objet: a.objet.replace(/ du projet de loi.*$/, ''), source: 'derouleur', auteurs: [] });
  }
  return out;
}

/** Les recours au 49.3 d'un texte, chacun avec ses propres motions. */
function recoursDuTexte(t: Texte, disc: Discussion[], scrutins: ScrutinMotion[], auj: string, enExamen = false): Recours[] {
  const actes = t.chronologie ?? [];
  const dgvt = actes.filter((a) => /-DGVT$/.test(a.code)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const depots = actes.filter((a) => /-MOTION$/.test(a.code)).map((a) => a.date);
  const ds = disc.filter((d) => d.texte === t.id).sort((a, b) => (a.date < b.date ? -1 : 1));
  const pris = new Set<number>();
  type Brouillon = Omit<Recours, 'id' | 'texteId' | 'rang' | 'issue' | 'motions'> & { motions: Partial<MotionCensure>[] };
  const rs: Brouillon[] = [];
  for (const d of ds) {
    // L'engagement officiel le plus récent, publié avant la discussion et pas encore rattaché.
    const i = dgvt.map((a, k) => ({ a, k })).filter(({ a, k }) => !pris.has(k) && a.date <= d.date && ecart(d.date, a.date) <= 10).pop()?.k;
    if (i != null) pris.add(i);
    const a = i != null ? dgvt[i] : undefined;
    rs.push({ objet: d.objet, lecture: a ? LECTURES[a.code.replace(/-DGVT$/, '')] : undefined, lectureCode: a?.code.replace(/-DGVT$/, ''), engagement: a ? { date: a.date, source: 'acte' } : d.publieLe && d.publieLe <= d.date ? { date: d.publieLe, source: 'annonce' } : undefined,
      discussion: { date: d.date, heure: d.heure, nombre: d.nombre, source: d.source },
      motions: d.auteurs.map((x) => ({ auteurs: x.texte, signataires: x.signataires })), depots: depots.filter((x) => x >= (a?.date ?? d.publieLe ?? d.date) && x <= d.date) });
  }
  dgvt.forEach((a, k) => {
    if (pris.has(k)) return;
    rs.push({ lecture: LECTURES[a.code.replace(/-DGVT$/, '')], lectureCode: a.code.replace(/-DGVT$/, ''), engagement: { date: a.date, source: 'acte' }, motions: [], depots: depots.filter((x) => x >= a.date) });
  });
  rs.sort((a, b) => ((a.engagement?.date ?? a.discussion!.date) < (b.engagement?.date ?? b.discussion!.date) ? -1 : 1));
  // Votes : scrutins du jour de la discussion, rattachés par le nom des auteurs.
  const utilises = new Set<number>();
  for (const r of rs) {
    if (!r.discussion) continue;
    const duJour = scrutins.filter((s) => s.date === r.discussion!.date && !utilises.has(s.numero));
    const autresDiscussionsCeJour = disc.filter((d) => d.date === r.discussion!.date).length;
    for (const m of r.motions) {
      const nomFamille = (m.auteurs ?? '').split(/,\s*| et /)[0].replace(/^(M\.|Mme|MM\.|Mmes)\s*/, '').trim().toLowerCase();
      const s = duJour.find((x) => !utilises.has(x.numero) && nomFamille && x.objet.toLowerCase().includes(nomFamille));
      if (s) { m.scrutin = { numero: s.numero, pour: s.pour, adoptee: s.adoptee }; utilises.add(s.numero); }
    }
    if (!r.motions.length && autresDiscussionsCeJour === 1) {
      for (const s of duJour) { r.motions.push({ auteurs: s.objet.match(/par (.+?)(?: et \d+ (?:autres )?députés)?\.?$/i)?.[1], scrutin: { numero: s.numero, pour: s.pour, adoptee: s.adoptee } }); utilises.add(s.numero); }
    }
  }
  const slug = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return rs.map((r, k) => {
    const id = `493-${t.id}-${r.lectureCode ?? 'lecture'}-${r.objet ? slug(r.objet) : r.engagement?.date ?? r.discussion!.date}`;
    const d = r.discussion;
    // Une motion par motion attendue, même quand ses auteurs ne sont pas encore publiés.
    const brutes = [...r.motions];
    while (d && brutes.length < d.nombre) brutes.push({});
    const depots = [...r.depots].sort();
    const motions: MotionCensure[] = brutes.map((m, i) => {
      const depot = depots[i] ?? depots[0];
      const statut: StatutMotion = m.scrutin ? (m.scrutin.adoptee ? 'adoptee' : 'rejetee')
        : d && d.date === auj && enExamen ? 'en-examen'
        : d?.source === 'ordre-du-jour' ? 'examen-programme'
        : depot || m.auteurs ? 'deposee' : 'depot-annonce';
      return { ...m, id: `${id}-m${i + 1}`, rang: i + 1, statut, depot, examen: d ? { date: d.date, heure: d.heure, confirme: d.source === 'ordre-du-jour' } : undefined };
    });
    const votes = motions.filter((m) => m.scrutin);
    const attendues = d?.nombre ?? 0;
    let issue: IssueRecours;
    if (votes.some((m) => m.scrutin!.adoptee)) issue = 'adoptee';
    else if (d && votes.length && votes.length >= attendues) issue = 'rejetees';
    else if (d && votes.length) issue = 'votes-en-cours';
    else if (d && motions.length && motions.every((m) => m.statut === 'depot-annonce')) issue = 'depot-annonce';
    else if (d && d.date >= auj) issue = 'motions-a-voter';
    else if (d) issue = 'resultat-attendu';
    else if (r.depots.length) issue = 'motions-deposees';
    else issue = ecart(auj, r.engagement!.date) <= 2 ? 'delai-depot' : 'sans-motion';
    return { ...r, id, texteId: t.id, motions, rang: k + 1, issue };
  });
}

const resultatPhrase = (r: Recours) => {
  const v = r.motions.filter((m) => m.scrutin).map((m) => m.scrutin!.pour);
  return v.length ? `${v.length > 1 ? `Les ${NB[v.length]} motions` : 'La motion'} ${r.issue === 'adoptee' ? '' : v.length > 1 ? 'ont recueilli' : 'a recueilli'} ${v.join(' et ')} voix, ${r.issue === 'adoptee' ? 'au moins' : 'loin des'} 289 nécessaires.`.replace('  ', ' ') : '';
};
const surQuoi = (r: Recours) => (r.objet ? ` sur ${/^(la|le|l’|les) /.test(r.objet) ? r.objet : `la ${r.objet}`}` : '');

/** Groupes des premiers signataires, retrouvés par leur nom de famille parmi les députés en exercice. */
function groupesDe(auteurs: string, data: Donnees): string[] {
  const noms = auteurs.split(/,\s*| et /).map((x) => x.replace(/^(M\.|Mme|MM\.|Mmes)\s*/, '').trim().toLowerCase()).filter(Boolean);
  const g = noms.map((n) => data.deputes.filter((d) => d.nom.toLowerCase().endsWith(' ' + n))).map((l) => (l.length === 1 ? data.groupes.find((x) => x.id === l[0].groupe)?.nom : undefined));
  return [...new Set(g.filter((x): x is string => !!x))];
}

/** Titre, résumé, questions et frise d'un dossier « 49.3 et motions de censure » sur un texte. */
function dossierCensure(t: Texte, rs: Recours[], data: Donnees, auj: string, prochaineSeance?: Reunion): Dossier {
  const nom = nomTexte(t);
  for (const r of rs) for (const m of r.motions) if (m.auteurs && !m.groupes) m.groupes = groupesDe(m.auteurs, data);
  const der = rs[rs.length - 1];
  const prec = rs.length > 1 ? rs[rs.length - 2] : undefined;
  const nouveau = rs.length > 1 ? 'Nouveau 49.3' : '49.3';
  const d = der.discussion;
  const quand = d ? jourEnClair(d.date, auj) : '';
  let titre = ''; let resume = ''; let etat: EtatDossier = 'en-cours';
  const nbPrec = prec?.motions.filter((m) => m.scrutin).length ?? 0;
  const rappelPrec = prec && prec.issue === 'rejetees' ? ` ${nbPrec > 1 ? `Les ${NB[nbPrec]} motions précédentes ont été rejetées` : 'La motion précédente a été rejetée'}${prec.discussion ? ` ${jourEnClair(prec.discussion.date, auj, true)}` : ''}.` : '';
  switch (der.issue) {
    case 'depot-annonce':
      titre = `${nouveau} : ${nbMotions(d!.nombre)} annoncée${d!.nombre > 1 ? 's' : ''}`;
      resume = `Le Gouvernement a engagé sa responsabilité${surQuoi(der)}${der.objet ? ' du texte' : ''}. Examen annoncé ${quand}${d!.heure ? ` à ${d!.heure.replace('h00', ' h')}` : ''}, à confirmer par l’ordre du jour officiel.${rappelPrec}`;
      etat = 'a-venir'; break;
    case 'motions-a-voter':
      titre = `${nouveau} : ${nbMotions(d!.nombre)} ${d!.date === auj ? 'votées aujourd’hui' : `votée${d!.nombre > 1 ? 's' : ''} ${quand}`}`;
      resume = `Le Gouvernement a engagé sa responsabilité${surQuoi(der)}${der.objet ? ' du texte' : ''}. Vote ${quand}${d!.heure ? ` à ${d!.heure.replace('h00', ' h')}` : ''} : 289 voix sont nécessaires pour le renverser.${rappelPrec}`;
      etat = d!.date === auj ? 'en-cours' : 'a-venir'; break;
    case 'votes-en-cours':
      titre = 'Motions de censure : vote en cours'; resume = `${resultatPhrase(der)} Les autres résultats arrivent.`; break;
    case 'resultat-attendu':
      titre = 'Motions de censure : résultat en attente'; resume = `Les motions ont été discutées ${jourEnClair(d!.date, auj, true)}. Le résultat officiel n’est pas encore publié.`; break;
    case 'rejetees':
      titre = `Motion${(d?.nombre ?? 1) > 1 ? 's' : ''} de censure rejetée${(d?.nombre ?? 1) > 1 ? 's' : ''} : le Gouvernement reste en place`;
      resume = `${resultatPhrase(der)} ${der.objet ? `${maj(der.objet)} du texte est donc considérée comme adoptée` : 'Le texte est donc considéré comme adopté'}${der.lecture ? ` en ${der.lecture}` : ''}.`;
      etat = ecart(auj, d!.date) <= 1 ? 'en-cours' : 'termine'; break;
    case 'adoptee':
      titre = 'Motion de censure adoptée : le Gouvernement est renversé';
      resume = `${resultatPhrase(der)} Le Premier ministre doit remettre la démission du Gouvernement et le texte est rejeté.`; break;
    case 'motions-deposees':
      titre = `${nouveau} : motion de censure déposée`;
      resume = `Le Gouvernement a engagé sa responsabilité${der.engagement ? ` ${jourEnClair(der.engagement.date, auj, true)}` : ''}. Une motion de censure a été déposée : la date du vote n’est pas encore publiée.`; break;
    case 'delai-depot':
      titre = `${nouveau} : le Gouvernement engage sa responsabilité`;
      resume = 'Les députés ont 24 heures pour déposer une motion de censure. Sans motion adoptée, le texte sera considéré comme adopté.'; break;
    case 'sans-motion':
      titre = '49.3 : pas de motion de censure'; resume = 'Aucune motion de censure n’a été publiée : le texte est considéré comme adopté.'; etat = 'termine'; break;
  }

  // Frise : grandes étapes du texte, puis chaque recours au 49.3 et ses motions.
  const frise: Etape[] = [];
  for (const a of t.chronologie ?? []) {
    const lib = /^AN1-DEPOT$/.test(a.code) ? 'Dépôt à l’Assemblée'
      : /^AN1-DEBATS-DEC$/.test(a.code) ? `1re lecture à l’Assemblée : ${a.statut ?? 'décision'}`
      : /^SN1-DEBATS-DEC$/.test(a.code) ? `1re lecture au Sénat : ${a.statut ?? 'décision'}`
      : /^CMP-DEC$/.test(a.code) ? `Commission mixte paritaire : ${/désaccord/i.test(a.statut ?? '') ? 'échec' : a.statut ?? 'conclusions'}`
      : /^ANNLEC-DEPOT$/.test(a.code) ? 'Nouvelle lecture à l’Assemblée'
      : /^ANLDEF-DEPOT$/.test(a.code) ? 'Lecture définitive à l’Assemblée'
      : /^(SNNLEC)-DEBATS-DEC$/.test(a.code) ? `Nouvelle lecture au Sénat : ${a.statut ?? 'décision'}`
      : /PROM/.test(a.code) ? 'Promulgation' : '';
    if (lib && !frise.some((f) => f.libelle === lib)) frise.push({ date: a.date, libelle: lib, etat: 'fait' });
  }
  for (const r of rs) {
    if (r.engagement) frise.push({ date: r.engagement.date, libelle: `${rang(r.rang)} recours au 49.3${surQuoi(r)}`, detail: r.engagement.source === 'annonce' ? 'Annoncé en séance ; l’acte officiel n’est pas encore publié' : undefined, etat: 'fait', marque: true });
    else frise.push({ date: r.discussion!.date, libelle: `${rang(r.rang)} recours au 49.3${surQuoi(r)}`, detail: 'Annoncé en séance ; l’acte officiel n’est pas encore publié', etat: 'fait', marque: true });
    if (r.discussion) {
      const fini = r.issue === 'rejetees' || r.issue === 'adoptee';
      frise.push({ date: r.discussion.date, heure: r.discussion.heure, marque: true,
        libelle: fini ? `${maj(nbMotions(r.motions.filter((m) => m.scrutin).length || r.discussion.nombre))} : ${r.issue === 'adoptee' ? 'adoptée' : r.motions.length > 1 ? 'rejetées' : 'rejetée'}` : r.discussion.source === 'derouleur' ? `Examen annoncé de ${nbMotions(r.discussion.nombre)}` : `Vote de ${nbMotions(r.discussion.nombre)}`,
        detail: fini ? resultatPhrase(r) : r.discussion.source === 'derouleur' ? 'Date annoncée en séance, à confirmer par l’ordre du jour officiel' : 'Inscrit à l’ordre du jour officiel',
        etat: fini ? 'fait' : r.discussion.date > auj ? 'a-venir' : 'en-cours', lien: r.motions.find((m) => m.scrutin) ? `/scrutin/${r.motions.find((m) => m.scrutin)!.scrutin!.numero}` : `/journee/${r.discussion.date}` });
    }
  }
  if (prochaineSeance && !frise.some((f) => f.etat !== 'fait' && f.date === prochaineSeance.date)) frise.push({ date: prochaineSeance.date, heure: prochaineSeance.heure, libelle: 'Suite de l’examen en séance', etat: 'a-venir', lien: `/journee/${prochaineSeance.date}` });
  frise.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const f of frise) if (f.etat === 'fait' && f.date > auj) f.etat = 'a-venir';
  const prochaine = frise.find((f) => f.etat !== 'fait');

  // Questions qu'un citoyen se pose, réponses courtes à partir des seuls faits publiés.
  const plfss = /s[ée]curit[ée] sociale/i.test(t.titre);
  const auteurs = der.motions.filter((m) => m.auteurs);
  const questions: Question[] = [
    { q: 'Que vient-il de se passer ?', r: `${titre}. ${resume}` },
    { q: 'Pourquoi un 49.3 ?', r: `Sans majorité assurée, le Gouvernement peut faire adopter un texte sans vote en « engageant sa responsabilité » (article 49, alinéa 3, de la Constitution). Les députés qui s’y opposent peuvent répondre par une motion de censure.${rs.length > 1 ? ` Pour un budget, les recettes doivent être adoptées avant les dépenses : le Gouvernement peut donc recourir au 49.3 plusieurs fois, partie par partie. C’est le ${rang(rs.length)} recours sur ce texte${der.lecture ? ` (${der.lecture})` : ''}.` : ''}` },
    { q: 'Qui est concerné ?', r: plfss ? 'Ce texte fixe le budget de la Sécurité sociale : assurance maladie, retraites, famille, autonomie. Il concerne donc tous les assurés. Le vote engage aussi le sort du Gouvernement.' : estBudget(t) ? 'Ce texte est le budget de l’État : impôts et dépenses des ministères. Il concerne tous les contribuables et les services publics. Le vote engage aussi le sort du Gouvernement.' : 'Le vote engage le sort du Gouvernement et l’adoption du texte.' },
    { q: 'Qui a déposé les motions ?', r: auteurs.length ? `Les auteurs des motions veulent renverser le Gouvernement :\n${auteurs.map((m) => `• ${m.groupes?.length ? `${m.groupes.join(', ')} : ` : ''}${m.auteurs}${m.signataires ? ` (${m.signataires} signataires)` : ''}${m.scrutin ? ` : ${m.scrutin.pour} voix pour` : ''}`).join('\n')}\nLe Gouvernement défend son texte. Seuls les votes « pour » la motion sont comptés.` : 'Les auteurs des motions n’ont pas encore été publiés dans l’ordre du jour officiel. Le Gouvernement défend son texte ; seuls les votes « pour » une motion sont comptés.' },
    { q: 'Quelles conséquences ?', r: der.issue === 'adoptee' ? 'Le Gouvernement doit démissionner et le texte est rejeté.' : der.issue === 'rejetees' ? 'Le Gouvernement reste en place et cette partie du texte est considérée comme adoptée par l’Assemblée.' : 'Si une motion obtient au moins 289 voix, le Gouvernement est renversé et le texte rejeté. Sinon, le texte est considéré comme adopté.' },
    { q: 'Et maintenant ?', r: prochaine ? `Prochaine étape : ${prochaine.libelle.toLowerCase()}, ${jourEnClair(prochaine.date, auj, true)}${prochaine.heure ? ` (séance de ${prochaine.heure})` : ''}.` : 'Aucune nouvelle étape n’est encore inscrite à l’ordre du jour officiel.' },
  ];
  const dateRef = prochaine && ecart(prochaine.date, auj) <= 3 ? prochaine.date : [...frise].reverse().find((f) => f.etat === 'fait')?.date ?? auj;
  const base = der.issue === 'adoptee' ? 200 : der.issue === 'motions-a-voter' || der.issue === 'votes-en-cours' || der.issue === 'depot-annonce' ? 100 : der.issue === 'delai-depot' || der.issue === 'motions-deposees' ? 90 : der.issue === 'rejetees' ? 80 : 50;
  return {
    id: `censure-${t.id}`, type: 'censure', nom, titre, resume, etat, date: dateRef, prochaine, frise, recours: rs, questions, texteId: t.id, lien: `/actualite/censure-${t.id}`,
    notions: ['49-3', 'motion-censure', ...(estBudget(t) ? ['plf-plfss'] : [])],
    sources: [{ titre: 'Dossier législatif (Assemblée nationale)', url: t.source ?? `https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}` }, { titre: 'Scrutins publics (Assemblée nationale)', url: 'https://www.assemblee-nationale.fr/dyn/17/scrutins' }, { titre: 'Dérouleur de la séance (Assemblée nationale)', url: 'https://www.assemblee-nationale.fr/dyn/seance-publique' }],
    score: Math.round(base * fraicheur(dateRef, auj) + (prochaine && ecart(prochaine.date, auj) >= 0 && ecart(prochaine.date, auj) <= 3 ? 20 : 0)),
  };
}

/** Actualité d'ensemble : plusieurs procédures de censure en cours en même temps. */
function situationCensure(enfants: Dossier[], auj: string): Dossier {
  const tries = [...enfants].sort((a, b) => b.score - a.score);
  const derniers = tries.map((d) => d.recours[d.recours.length - 1]);
  const total = derniers.reduce((n, r) => n + (r.discussion?.nombre ?? r.motions.length), 0);
  const dates = [...new Set(derniers.map((r) => r.discussion?.date).filter(Boolean))] as string[];
  const memeJour = dates.length === 1 ? dates[0] : undefined;
  const fini = derniers.every((r) => r.issue === 'rejetees' || r.issue === 'adoptee');
  const annonce = derniers.every((r) => r.issue === 'depot-annonce');
  const noms = tries.map((d) => d.nom.charAt(0).toLowerCase() + d.nom.slice(1));
  const titre = derniers.some((r) => r.issue === 'adoptee') ? 'Motion de censure adoptée : le Gouvernement est renversé'
    : fini ? 'Motions de censure rejetées : le Gouvernement reste en place'
    : `${maj(nbMotions(total))} ${annonce ? 'annoncées' : 'à voter'}${memeJour ? ` ${annonce ? 'pour ' : ''}${jourEnClair(memeJour, auj)}` : ''}`;
  const resume = fini ? `Les motions déposées contre le ${noms.join(' et le ')} ont toutes été rejetées.`
    : `Le Gouvernement a engagé sa responsabilité (49.3) sur le ${noms.join(' et sur le ')}. ${new Set(derniers.map((r) => r.discussion?.nombre ?? 1)).size === 1 ? `${maj(NB[derniers[0].discussion?.nombre ?? 1] ?? '')} motion${(derniers[0].discussion?.nombre ?? 1) > 1 ? 's' : ''} par texte` : tries.map((d, k) => `${nbMotions(derniers[k].discussion?.nombre ?? 1)} sur le ${noms[k]}`).join(', ').replace(/^./, (x) => x.toUpperCase())}. Il faut 289 voix pour renverser le Gouvernement.`;
  const prochaines = tries.map((d) => d.prochaine).filter((e): e is Etape => !!e).sort((a, b) => (a.date + (a.heure ?? '') < b.date + (b.heure ?? '') ? -1 : 1));
  return {
    id: 'situation-censure', type: 'situation', nom: 'Motions de censure', titre, resume, enfants: tries.map((d) => d.id),
    etat: tries.some((d) => d.etat === 'en-cours') ? 'en-cours' : tries.some((d) => d.etat === 'a-venir') ? 'a-venir' : 'termine',
    date: tries[0].date, prochaine: prochaines[0], frise: [], recours: [], lien: '/actualite/situation-censure',
    questions: [
      { q: 'Que se passe-t-il ?', r: `${titre}. ${resume}` },
      { q: 'Pourquoi plusieurs motions ?', r: 'Chaque recours au 49.3 ouvre sa propre procédure : les députés peuvent déposer une ou plusieurs motions contre chaque engagement. Chaque motion est votée séparément.' },
      { q: 'Quelles conséquences ?', r: 'Il suffit qu’une seule motion obtienne au moins 289 voix pour renverser le Gouvernement. Si toutes sont rejetées, les parties de textes concernées sont considérées comme adoptées.' },
    ],
    sources: tries.flatMap((d) => d.sources.slice(0, 1)), notions: ['49-3', 'motion-censure', 'plf-plfss'],
    score: Math.max(...tries.map((d) => d.score)) + 5,
  };
}

/** Plus un événement est proche d'aujourd'hui (passé ou à venir), plus il compte. */
function fraicheur(date: string, auj: string) {
  const e = Math.abs(ecart(date, auj));
  return e === 0 ? 1 : e === 1 ? 0.85 : e <= 3 ? 0.6 : e <= 7 ? 0.35 : 0.1;
}

function dossierNiche(j: Journee, auj: string, compte: { adoptes: number; total: number; examines: number }): Dossier {
  const g = (j.reserveA ?? '').replace(/^groupe /i, '');
  const fini = j.date < auj;
  return {
    id: `niche-${j.date}`, type: 'niche', nom: `Niche parlementaire · ${g}`, date: j.date, lien: `/journee/${j.date}`,
    titre: fini ? `Niche ${g} : ${compte.adoptes} texte${compte.adoptes > 1 ? 's' : ''} adopté${compte.adoptes > 1 ? 's' : ''} sur ${compte.total}` : j.date === auj ? `Niche ${g} : ${compte.total} textes en débat aujourd’hui` : `Niche ${g} ${jourEnClair(j.date, auj)}`,
    resume: fini ? `Journée réservée au groupe ${g}. ${compte.examines} texte${compte.examines > 1 ? 's' : ''} examiné${compte.examines > 1 ? 's' : ''} sur ${compte.total} avant minuit, heure de fin de la journée.` : `Journée réservée au groupe ${g} : c’est lui qui choisit les textes. L’examen s’arrête à minuit, même si tous les textes ne sont pas examinés.`,
    etat: fini ? 'termine' : j.date === auj ? 'en-cours' : 'a-venir', frise: [], recours: [], questions: [], sources: [], notions: ['journee-reservee'],
    score: Math.round(50 * fraicheur(j.date, auj)),
  };
}

function dossierTexte(t: Texte, seances: Reunion[], data: Donnees, auj: string): Dossier {
  const s = situationTexte(t, data.journees ?? []);
  const prochaine = seances.find((e) => e.date >= auj);
  const passees = seances.filter((e) => e.date < auj);
  const dateRef = prochaine && ecart(prochaine.date, auj) <= 3 ? prochaine.date : passees[passees.length - 1]?.date ?? auj;
  return {
    id: `texte-${t.id}`, type: 'texte', nom: t.type, titre: nomTexte(t), resume: s.ou, date: dateRef, lien: `/texte/${t.id}`, texteId: t.id,
    etat: prochaine ? (prochaine.date === auj ? 'en-cours' : 'a-venir') : 'en-cours',
    prochaine: prochaine ? { date: prochaine.date, heure: prochaine.heure, libelle: 'Examen en séance', etat: prochaine.date === auj ? 'en-cours' : 'a-venir', lien: `/journee/${prochaine.date}` } : undefined,
    frise: [], recours: [], questions: [], sources: [{ titre: 'Dossier législatif (Assemblée nationale)', url: t.source ?? `https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}` }], notions: estBudget(t) ? ['plf-plfss'] : [],
    score: Math.round((estBudget(t) ? 45 : 30) * fraicheur(dateRef, auj)),
  };
}

/** Titre court d'un élément du fil officiel (« Titre-restaurant : accord en CMP »). */
export function titreInfo(t: string) {
  const dec = t.match(/^Décision( de la CMP)? \(([^)]+)\)\s*:\s*(.+)$/);
  if (dec) {
    const statut = dec[1] ? (/d[ée]saccord|[ée]chec/i.test(dec[2]) ? 'désaccord entre l’Assemblée et le Sénat' : 'accord entre l’Assemblée et le Sénat') : dec[2].replace(/,.*$/, '').replace(/ sans modification/, ' définitivement');
    return `${titreCourt(dec[3]).titre} : ${statut}`;
  }
  const vote = t.match(/^Motion de censure (rejetée|adoptée) \((\d+) pour[^)]*\)\s*:\s*.*? par (.+?)(?: et \d+ (?:autres )?députés)?\.?$/i);
  if (vote) return `Motion de censure de ${vote[3]} ${vote[1]} : ${vote[2]} voix pour`;
  return t;
}

export interface Hierarchie { une: Dossier[]; enCours: Dossier[]; infos: Info[]; tous: Dossier[] }

/** Construit et hiérarchise les dossiers à partir des données ; testable sans React. */
export function construireDossiers(data: Donnees, scrutinsDirect: { numero: number; date: string; objet: string; pour: number; resultat: string }[], annonces: AnnonceMotions[], auj: string, alertes: { id: string; titre: string; texte: string; date: string; lien: string; detecteLe?: string }[] = [], motionEnDiscussion = false): Hierarchie {
  // Scrutins sur les motions de censure, toutes sources, sans doublon.
  const parNumero = new Map<number, ScrutinMotion>();
  for (const s of data.scrutins) if (s.numero && /motion de censure/i.test(s.objet)) parNumero.set(s.numero, { numero: s.numero, date: s.date, objet: s.objet, pour: s.decompte?.[0] ?? 0, adoptee: /adopt/i.test(s.resultat) });
  for (const s of scrutinsDirect) if (/motion de censure/i.test(s.objet) && s.resultat) parNumero.set(s.numero, { numero: s.numero, date: s.date, objet: s.objet, pour: s.pour, adoptee: /adopt/i.test(s.resultat) });
  const scrutins = [...parNumero.values()];
  const disc = discussions(data, annonces);

  const dossiers: Dossier[] = [];
  const seancesDe = (id: string) => data.agenda.filter((e) => e.organe === 'seance' && e.etat !== 'annulee' && (e.textes ?? [e.texte]).includes(id)).sort((a, b) => (a.date + a.heure < b.date + b.heure ? -1 : 1));
  const avecCensure = new Set<string>();
  for (const t of data.textes) {
    const recent = (t.chronologie ?? []).some((a) => /-(DGVT|MOTION)$/.test(a.code) && ecart(auj, a.date) <= 45) || disc.some((d) => d.texte === t.id && ecart(auj, d.date) <= 45);
    if (!recent) continue;
    const rs = recoursDuTexte(t, disc, scrutins, auj, motionEnDiscussion);
    if (!rs.length) continue;
    avecCensure.add(t.id);
    dossiers.push(dossierCensure(t, rs, data, auj, seancesDe(t.id).find((e) => e.date > auj)));
  }
  // Niches parlementaires récentes ou imminentes.
  for (const j of data.journees ?? []) {
    if (!j.reserveA || Math.abs(ecart(j.date, auj)) > 7) continue;
    const total = j.textes.length;
    const adoptes = j.textes.filter((x) => /adopt/i.test(x.resultat?.statut ?? '')).length;
    const examines = j.textes.filter((x) => x.resultat && !/nonExamine|enAttente|aVenir/i.test(x.resultat.statut ?? '')).length;
    dossiers.push(dossierNiche(j, auj, { adoptes, total, examines }));
  }
  // Grands textes examinés sur plusieurs jours (budget, réformes), hors dossiers 49.3.
  for (const t of data.textes) {
    if (avecCensure.has(t.id)) continue;
    const ss = seancesDe(t.id).filter((e) => Math.abs(ecart(e.date, auj)) <= 14);
    const jours = new Set(ss.map((e) => e.date));
    if (jours.size < 2 && !(estBudget(t) && jours.size)) continue;
    if (!ss.some((e) => e.date >= decaler(auj, -3))) continue;
    dossiers.push(dossierTexte(t, ss, data, auj));
  }
  // Plusieurs procédures de censure actives en même temps : une actualité d'ensemble, avec un
  // sous-dossier par texte (pas de cartes redondantes à la une).
  const actifs = dossiers.filter((d) => d.type === 'censure' && d.etat !== 'termine' && ['depot-annonce', 'motions-deposees', 'motions-a-voter', 'votes-en-cours', 'delai-depot', 'rejetees', 'adoptee', 'resultat-attendu'].includes(d.recours[d.recours.length - 1].issue));
  if (actifs.length >= 2) dossiers.push(situationCensure(actifs, auj));
  const enfants = new Set(dossiers.flatMap((d) => d.enfants ?? []));
  dossiers.sort((a, b) => b.score - a.score);
  const une = dossiers.filter((d) => d.type !== 'texte' && !enfants.has(d.id) && d.score >= 30 && d.etat !== 'termine').slice(0, 3);
  if (!une.length) une.push(...dossiers.filter((d) => d.score >= 25).slice(0, 1));
  const ids = new Set(une.map((d) => d.id));
  const enCours = dossiers.filter((d) => !ids.has(d.id) && !enfants.has(d.id) && d.etat !== 'termine').slice(0, 6);

  // Dernières informations : fil horodaté, sans ce qui est déjà à la une.
  const texteUne = new Set<string>();
  const infos: Info[] = [];
  for (const a of alertes) {
    if (ecart(auj, a.date) > 2 && ecart(a.date, auj) > 7) continue;
    const h = a.detecteLe ? new Date(a.detecteLe).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).replace(':', 'h') : undefined;
    const jour = a.detecteLe ? new Date(a.detecteLe).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }) : a.date;
    infos.push({ id: a.id, date: jour, heure: h, titre: a.titre, lien: a.lien, marque: true });
  }
  // Ce qui fait la une n'est pas répété ; les motions d'un recours précédent restent dans le fil.
  const dossiersUne = [...une, ...dossiers.filter((d) => une.some((u) => u.enfants?.includes(d.id)))];
  const scrutinsUne = new Set(dossiersUne.flatMap((d) => (d.recours.length ? d.recours[d.recours.length - 1].motions.map((m) => m.scrutin?.numero) : [])).filter(Boolean));
  for (const f of data.fil ?? []) {
    if (ecart(auj, f.date) > 2 || f.date > auj) continue;
    if (!f.important) continue;
    if (scrutinsUne.has(Number(f.id.match(/V(\d+)$/)?.[1]))) continue;
    if (f.texte && texteUne.has(f.texte)) continue;
    infos.push({ id: f.id, date: f.date, heure: f.heure || undefined, titre: titreInfo(f.titre), lien: f.lien });
  }
  const vus = new Set<string>();
  const infosUniques = infos.filter((i) => { const k = i.titre.toLowerCase().slice(0, 60); if (vus.has(k) || vus.has(i.id)) return false; vus.add(k); vus.add(i.id); return true; })
    .filter((i) => !dossiersUne.some((d) => d.type === 'censure' && i.marque && (i.lien === d.lien || i.lien === `/journee/${d.recours[d.recours.length - 1]?.discussion?.date}`)))
    .sort((a, b) => (a.date + (a.heure ?? '') < b.date + (b.heure ?? '') ? 1 : -1)).slice(0, 12);
  return { une, enCours, infos: infosUniques, tous: dossiers };
}


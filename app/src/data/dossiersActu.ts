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
import type { EngagementOfficiel, MotionDeposee } from './engagements';
import { situationTexte } from './situation';
import { seuilCensure } from './seuil';
import { titreCourt } from './titres';
import type { Donnees, Journee, Reunion, Texte } from './types';

export type EtatDossier = 'en-cours' | 'a-venir' | 'termine';
export interface Etape { date: string; heure?: string; libelle: string; detail?: string; etat: 'fait' | 'en-cours' | 'a-venir'; lien?: string; marque?: boolean }
/** Statut d'une motion de censure, du plus incertain au plus définitif. */
export type StatutMotion = 'annoncee' | 'deposee' | 'examen-annonce' | 'examen-programme' | 'en-examen' | 'rejetee' | 'adoptee';
export const STATUTS_MOTION: Record<StatutMotion, { libelle: string; couleur: string; explication: string }> = {
  annoncee: { libelle: 'Annoncée', couleur: '#B7791F', explication: 'Annoncée en séance. Le dépôt officiel (auteurs, heure) n’est pas encore publié par l’Assemblée.' },
  deposee: { libelle: 'Déposée', couleur: '#1F3A93', explication: 'Dépôt officiel publié par l’Assemblée. La date d’examen n’est pas encore annoncée.' },
  'examen-annonce': { libelle: 'Déposée · examen annoncé', couleur: '#1F3A93', explication: 'Dépôt officiel publié par l’Assemblée. La date d’examen est annoncée par l’Assemblée mais pas encore inscrite à l’ordre du jour officiel.' },
  'examen-programme': { libelle: 'Déposée · examen programmé', couleur: '#1F3A93', explication: 'Inscrite à l’ordre du jour officiel de la séance.' },
  'en-examen': { libelle: 'En cours d’examen', couleur: '#C0392B', explication: 'Discutée en ce moment dans l’hémicycle, avant le vote.' },
  rejetee: { libelle: 'Rejetée', couleur: '#6B7280', explication: 'Moins que la majorité absolue des députés : le Gouvernement reste en place.' },
  adoptee: { libelle: 'Adoptée', couleur: '#C0392B', explication: 'Majorité absolue des députés atteinte : le Gouvernement est renversé.' },
};
export interface MotionCensure {
  id: string; rang: number; statut: StatutMotion;
  auteurs?: string; groupes?: string[]; signataires?: number;
  /** Date et heure du dépôt officiel (acte du dossier ou actualité de l'Assemblée), si publiées. */
  depot?: string; depotHeure?: string;
  /** Texte officiel de la motion. */
  document?: string;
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
  engagement?: { date: string; moment?: string; source: 'acte' | 'officiel' | 'annonce' };
  /** Actualité officielle de l'Assemblée qui décrit ce recours, et heure à laquelle Hémicycle l'a lue. */
  url?: string; recupereLe?: string;
  /** Source de la description de la partie, et écarts entre sources officielles. */
  sourceObjet?: string; ecarts?: string[];
  discussion?: { date: string; heure?: string; nombre: number; source: 'ordre-du-jour' | 'actualite' | 'derouleur' };
  motions: MotionCensure[];
  depots: string[];
  issue: IssueRecours;
}
export interface Question { q: string; r: string }
export interface Dossier {
  id: string; type: 'censure' | 'niche' | 'texte' | 'situation';
  /** Nom court (« Budget de l’État 2027 ») et sigle (« PLF »), pour les budgets. */
  court?: string; sigle?: string;
  /** Pour une situation d'ensemble : les dossiers qu'elle regroupe. */
  enfants?: string[];
  /** Sujet, en surtitre (« Projet de loi de finances 2027 »). */
  nom: string;
  titre: string; resume: string; etat: EtatDossier;
  /** Statut explicite, jamais un « en cours » générique (« En attente de vote · lundi 14 déc. à 9 h »). */
  statut: string;
  /** Contrôles de cohérence avant publication : ce qui a été écarté ou reste à confirmer. */
  controles?: string[];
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
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** « aujourd’hui », « demain », « lundi 14 déc. » */
export function jourCourt(iso: string, auj: string) {
  const e = ecart(iso, auj);
  if (e === 0) return 'aujourd’hui'; if (e === 1) return 'demain'; if (e === -1) return 'hier';
  const [y, m, d] = iso.split('-').map(Number);
  return `${e > 1 && e < 7 ? JOURS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' : ''}${d === 1 ? '1er' : d} ${MOIS_COURTS[m - 1]}`;
}
const jourSemaine = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${JOURS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d === 1 ? '1er' : d} ${MOIS[m - 1]}`; };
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

interface Discussion { texte?: string; date: string; publieLe?: string; heure?: string; nombre: number; objet?: string; source: 'ordre-du-jour' | 'actualite' | 'derouleur'; auteurs: { texte: string; signataires: number }[]; officielles?: MotionDeposee[]; engagementOfficiel?: { date: string; moment?: string }; lecture?: string; url?: string; recupereLe?: string; sourceObjet?: string; ecarts?: string[] }
interface ScrutinMotion { numero: number; date: string; objet: string; pour: number; adoptee: boolean }

/** Mots significatifs d'une description de partie (sans articles ni accents). */
const motsPartie = (x: string) => new Set(x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').split(/[^a-z0-9]+/).filter((w) => w && !['la', 'le', 'les', 'l', 'du', 'de', 'des', 'et', 'd'].includes(w)));
/** Choisit la description la plus précise quand l'une contient l'autre ; sinon signale l'écart. */
export function plusPrecise(a?: string, b?: string): { objet?: string; ecart: boolean } {
  if (!a) return { objet: b, ecart: false }; if (!b) return { objet: a, ecart: false };
  const A = motsPartie(a), B = motsPartie(b);
  if ([...B].every((w) => A.has(w))) return { objet: a, ecart: false };
  if ([...A].every((w) => B.has(w))) return { objet: b, ecart: false };
  return { objet: a, ecart: true };
}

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
function discussions(data: Donnees, annonces: AnnonceMotions[], engagements: EngagementOfficiel[] = []): Discussion[] {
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
  // Actualités officielles de l'Assemblée : engagement, partie exacte, dépôts (auteurs, heure), examen annoncé.
  for (const e of engagements) {
    const t = texteDepuis(nomTexteVise(e) ?? e.intitule, data.textes);
    if (e.examen) {
      const deja = out.find((d) => d.date === e.examen!.date && d.texte === t?.id);
      const infos = { objet: e.partie, officielles: e.motions, engagementOfficiel: e.engagement, lecture: e.lecture, url: e.url, recupereLe: e.recupereLe };
      if (deja) Object.assign(deja, { ...infos, objet: plusPrecise(e.partie, deja.objet).objet, nombre: Math.max(deja.nombre, e.motions.length) });
      else out.push({ texte: t?.id, date: e.examen.date, heure: e.examen.heure, nombre: e.motions.length, source: 'actualite', auteurs: [], ...infos });
    }
    // Le recours précédent décrit sur la même page : sa partie exacte et l'heure de ses dépôts.
    const p = e.precedent;
    const ancienne = p?.examen ? out.find((d) => d.date === p.examen && d.texte === t?.id) : undefined;
    if (p && ancienne) { ancienne.objet = p.partie; ancienne.officielles = ancienne.officielles ?? p.motions; ancienne.lecture = ancienne.lecture ?? e.lecture; }
  }
  // Annonces du dérouleur : plus récentes que l'ordre du jour publié.
  for (const a of annonces) {
    if (a.article === '49-2') continue;
    const t = texteDepuis(nomTexteVise(a) ?? a.objet, data.textes);
    const deja = out.find((d) => d.date === a.date && (d.texte === t?.id || (!d.texte && !t)));
    const objetDer = a.objet.replace(/ du projet de loi.*$/, '');
    if (deja) {
      // Deux sources officielles décrivent la partie du texte : la plus complète l'emporte si elle contient
      // l'autre (le dérouleur mis à jour peut préciser « l'article liminaire et la première partie ») ;
      // si elles divergent vraiment, on garde la première et on signale l'écart.
      const p = plusPrecise(deja.objet, objetDer);
      if (p.ecart) deja.ecarts = [...(deja.ecarts ?? []), `Périmètre différent selon les sources : « ${deja.objet} » (actualité de l’Assemblée) / « ${objetDer} » (dérouleur${a.majLe ? ` mis à jour le ${a.majLe.slice(8, 10)}/${a.majLe.slice(5, 7)} à ${a.majLe.slice(11, 16).replace(':', ' h ')}` : ''}).`];
      else if (p.objet !== deja.objet) { deja.objet = p.objet; deja.sourceObjet = `dérouleur de la séance${a.majLe ? `, mis à jour le ${a.majLe.slice(8, 10)}/${a.majLe.slice(5, 7)} à ${a.majLe.slice(11, 16).replace(':', ' h ')}` : ''}`; }
      deja.publieLe = deja.publieLe ?? a.publieLe; continue;
    }
    out.push({ texte: t?.id, date: a.date, publieLe: a.publieLe, heure: a.heure, nombre: a.nombre, objet: objetDer, source: 'derouleur', auteurs: [], sourceObjet: 'dérouleur de la séance' });
  }
  return out;
}

/** Les recours au 49.3 d'un texte, chacun avec ses propres motions. */
function recoursDuTexte(t: Texte, disc: Discussion[], scrutins: ScrutinMotion[], auj: string, enExamen = false, scrutinsPris: Set<number> = new Set()): Recours[] {
  const actes = t.chronologie ?? [];
  const dgvt = actes.filter((a) => /-DGVT$/.test(a.code)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const depots = actes.filter((a) => /-MOTION$/.test(a.code)).map((a) => a.date);
  const ds = disc.filter((d) => d.texte === t.id).sort((a, b) => (a.date < b.date ? -1 : 1));
  const pris = new Set<number>();
  type Brouillon = Omit<Recours, 'id' | 'texteId' | 'rang' | 'issue' | 'motions'> & { motions: (Partial<MotionCensure> & { autres?: number; scrutinOfficiel?: number })[] };
  const rs: Brouillon[] = [];
  for (const d of ds) {
    // Engagement auquel répondent ces motions. Règle constitutionnelle (art. 49, al. 3) : les motions sont
    // déposées dans les 24 heures qui suivent l'engagement et votées au plus tôt 48 heures après leur dépôt.
    // Un engagement daté de moins de 2 jours avant la discussion ne peut donc PAS être le bon.
    // Si l'Assemblée a publié la date de l'engagement (actualité officielle), elle seule fait foi.
    const eligibles = dgvt.map((a, k) => ({ a, k })).filter(({ a, k }) => !pris.has(k) && ecart(d.date, a.date) >= 2 && ecart(d.date, a.date) <= 10);
    const i = (d.engagementOfficiel ? eligibles.find(({ a }) => a.date === d.engagementOfficiel!.date) ?? (dgvt.findIndex((a, k) => !pris.has(k) && a.date === d.engagementOfficiel!.date) >= 0 ? { k: dgvt.findIndex((a, k) => !pris.has(k) && a.date === d.engagementOfficiel!.date) } : undefined) : eligibles.pop())?.k;
    if (i != null) pris.add(i);
    const a = i != null ? dgvt[i] : undefined;
    // Motions : noms de l'ordre du jour, complétés par le dépôt officiel (heure, document) ; à défaut, l'actualité officielle.
    const famille = (x: string) => x.split(/,\s*| et /)[0].replace(/^(M\.|Mme|MM\.|Mmes)\s*/, '').trim().toLowerCase().split(' ').pop() ?? '';
    const off = d.officielles ?? [];
    const motionsBrutes: Partial<MotionCensure>[] = d.auteurs.length
      ? d.auteurs.map((x) => { const o = off.find((m) => famille(m.auteurs) === famille(x.texte)); return { auteurs: x.texte, signataires: x.signataires, autres: x.signataires - x.texte.split(/,\s*| et /).length, depot: o?.date, depotHeure: o?.heure, document: o?.document, scrutinOfficiel: o?.scrutin }; })
      : off.map((o) => ({ auteurs: o.auteurs, signataires: o.signataires, autres: o.autres, depot: o.date, depotHeure: o.heure, document: o.document, scrutinOfficiel: o.scrutin }));
    rs.push({ objet: d.objet, lecture: a ? LECTURES[a.code.replace(/-DGVT$/, '')] : d.lecture, lectureCode: a?.code.replace(/-DGVT$/, ''), url: d.url, recupereLe: d.recupereLe, sourceObjet: d.sourceObjet ?? (d.url ? 'actualité de l’Assemblée' : undefined), ecarts: d.ecarts,
      engagement: a ? { date: a.date, source: 'acte', ...(d.engagementOfficiel?.date === a.date && d.engagementOfficiel.moment ? { moment: d.engagementOfficiel.moment } : {}) } : d.engagementOfficiel ? { ...d.engagementOfficiel, source: 'officiel' } : d.publieLe && d.publieLe <= d.date ? { date: d.publieLe, source: 'annonce' } : undefined,
      discussion: { date: d.date, heure: d.heure, nombre: d.nombre, source: d.source },
      motions: motionsBrutes, depots: depots.filter((x) => x >= (a?.date ?? d.engagementOfficiel?.date ?? d.publieLe ?? d.date) && x <= d.date) });
  }
  dgvt.forEach((a, k) => {
    if (pris.has(k)) return;
    rs.push({ lecture: LECTURES[a.code.replace(/-DGVT$/, '')], lectureCode: a.code.replace(/-DGVT$/, ''), engagement: { date: a.date, source: 'acte' }, motions: [], depots: depots.filter((x) => x >= a.date) });
  });
  rs.sort((a, b) => ((a.engagement?.date ?? a.discussion!.date) < (b.engagement?.date ?? b.discussion!.date) ? -1 : 1));
  // Votes : rattachement certain seulement.
  //  1. lien officiel motion → scrutin publié par l'Assemblée ;
  //  2. sinon, nom du premier signataire, à condition qu'aucune autre motion votée le même jour (tous textes
  //     confondus) n'ait le même premier signataire ; en cas d'homonymie, le nombre de cosignataires départage ;
  //  3. sinon, aucun rattachement (le résultat reste « en attente de confirmation »).
  const fam = (x?: string) => (x ?? '').split(/,\s*| et /)[0].replace(/^(M\.|Mme|MM\.|Mmes)\s*/, '').trim().toLowerCase().split(' ').pop() ?? '';
  const autresDe = (objet: string) => Number(objet.match(/ et (\d+) (?:autres )?députés/i)?.[1] ?? NaN);
  for (const r of rs) {
    if (!r.discussion) continue;
    const jour = r.discussion.date;
    const duJour = scrutins.filter((s) => s.date === jour);
    const motionsDuJour = disc.filter((x) => x.date === jour).flatMap((x) => (x.auteurs.length ? x.auteurs.map((a) => ({ f: fam(a.texte), n: a.signataires - a.texte.split(/,\s*| et /).length })) : (x.officielles ?? []).map((o) => ({ f: fam(o.auteurs), n: o.autres }))));
    for (const m of r.motions) {
      let s: ScrutinMotion | undefined;
      if (m.scrutinOfficiel) s = scrutins.find((x) => x.numero === m.scrutinOfficiel);
      else if (m.auteurs) {
        const f = fam(m.auteurs);
        const homonymes = motionsDuJour.filter((x) => x.f === f);
        const cands = duJour.filter((x) => !scrutinsPris.has(x.numero) && f && x.objet.toLowerCase().includes(f));
        if (homonymes.length <= 1 && cands.length === 1) s = cands[0];
        else if (m.autres != null && homonymes.filter((x) => x.n === m.autres).length === 1) {
          const c2 = cands.filter((x) => autresDe(x.objet) === m.autres);
          if (c2.length === 1) s = c2[0];
        }
      }
      if (s && !scrutinsPris.has(s.numero)) { m.scrutin = { numero: s.numero, pour: s.pour, adoptee: s.adoptee }; scrutinsPris.add(s.numero); }
    }
    if (!r.motions.length && disc.filter((x) => x.date === jour).length === 1) {
      for (const s of duJour.filter((x) => !scrutinsPris.has(x.numero))) { r.motions.push({ auteurs: s.objet.match(/par (.+?)(?: et \d+ (?:autres )?députés)?\.?$/i)?.[1], scrutin: { numero: s.numero, pour: s.pour, adoptee: s.adoptee } }); scrutinsPris.add(s.numero); }
    }
  }
  const slug = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return rs.map((r, k) => {
    // Identifiant stable : texte, lecture, date d'engagement, date d'examen (indépendant du libellé de la partie).
    const id = `493-${t.id}-${r.lectureCode ?? 'lecture'}-${r.engagement?.date ?? 'engagement-inconnu'}-${r.discussion?.date ?? 'sans-examen'}`;
    void slug;
    const d = r.discussion;
    // Une motion par motion attendue, même quand ses auteurs ne sont pas encore publiés.
    const brutes = [...r.motions];
    while (d && brutes.length < d.nombre) brutes.push({});
    const depots = [...r.depots].sort();
    const motions: MotionCensure[] = brutes.map((m, i) => {
      // Date de dépôt : seulement celle publiée pour CETTE motion (jamais déduite d'un acte non nominatif).
      const depot = m.depot;
      void depots; void i;
      // Déposée = dépôt confirmé par une source officielle (acte, actualité de l'Assemblée, ordre du jour nominatif).
      const deposee = !!(depot || m.auteurs);
      const statut: StatutMotion = m.scrutin ? (m.scrutin.adoptee ? 'adoptee' : 'rejetee')
        : d && d.date === auj && enExamen ? 'en-examen'
        : !deposee ? 'annoncee'
        : d?.source === 'ordre-du-jour' ? 'examen-programme'
        : d ? 'examen-annonce' : 'deposee';
      const { autres: _a, scrutinOfficiel: _s, ...propre } = m as typeof m & { autres?: number; scrutinOfficiel?: number }; void _a; void _s;
      return { ...propre, id: `${id}-m${i + 1}`, rang: i + 1, statut, depot, examen: d ? { date: d.date, heure: d.heure, confirme: d.source === 'ordre-du-jour' } : undefined };
    });
    const votes = motions.filter((m) => m.scrutin);
    const attendues = d?.nombre ?? 0;
    let issue: IssueRecours;
    if (votes.some((m) => m.scrutin!.adoptee)) issue = 'adoptee';
    else if (d && votes.length && votes.length >= attendues) issue = 'rejetees';
    else if (d && votes.length) issue = d.date === auj && enExamen ? 'votes-en-cours' : 'resultat-attendu';
    else if (d && motions.length && motions.every((m) => m.statut === 'annoncee')) issue = 'depot-annonce';
    else if (d && d.date >= auj) issue = 'motions-a-voter';
    else if (d) issue = 'resultat-attendu';
    else if (r.depots.length) issue = 'motions-deposees';
    else issue = ecart(auj, r.engagement!.date) <= 2 ? 'delai-depot' : 'sans-motion';
    return { ...r, id, texteId: t.id, motions, rang: k + 1, issue };
  });
}

const resultatPhrase = (r: Recours, seuil: number) => {
  const v = r.motions.filter((m) => m.scrutin).map((m) => m.scrutin!.pour);
  return v.length ? `${v.length > 1 ? `Les ${NB[v.length]} motions` : 'La motion'} ${r.issue === 'adoptee' ? '' : v.length > 1 ? 'ont recueilli' : 'a recueilli'} ${v.join(' et ')} voix, ${r.issue === 'adoptee' ? 'au moins' : 'loin des'} ${seuil} nécessaires.`.replace('  ', ' ') : '';
};
const surQuoi = (r: Recours) => (r.objet ? ` sur ${/^(la |le |les |l’)/.test(r.objet) ? r.objet : `la ${r.objet}`}` : '');

/** Nom courant d'un budget : « Budget de l’État 2027 » (PLF), « Budget de la Sécurité sociale 2027 » (PLFSS). */
function courtBudget(t: Pick<Texte, 'titre'>): { court?: string; sigle?: string } {
  const an = t.titre.match(/pour (\d{4})/)?.[1] ?? '';
  if (/financement de la s[ée]curit[ée] sociale/i.test(t.titre)) return { court: `Budget de la Sécurité sociale ${an}`.trim(), sigle: 'PLFSS' };
  if (/^projet de loi de finances (?!rectificative)/i.test(t.titre)) return { court: `Budget de l’État ${an}`.trim(), sigle: 'PLF' };
  return {};
}

/** Groupes des premiers signataires, retrouvés par leur nom de famille parmi les députés en exercice. */
function groupesDe(auteurs: string, data: Donnees): string[] {
  const noms = auteurs.split(/,\s*| et /).map((x) => x.replace(/^(M\.|Mme|MM\.|Mmes)\s*/, '').trim().toLowerCase()).filter(Boolean);
  const g = noms.map((n) => data.deputes.filter((d) => { const x = d.nom.toLowerCase(); return x === n || x.endsWith(' ' + n); })).map((l) => (l.length === 1 ? data.groupes.find((x) => x.id === l[0].groupe)?.nom : undefined));
  return [...new Set(g.filter((x): x is string => !!x))];
}

/** Titre, résumé, questions et frise d'un dossier « 49.3 et motions de censure » sur un texte. */
function dossierCensure(t: Texte, rs: Recours[], data: Donnees, auj: string, prochaineSeance?: Reunion): Dossier {
  const seuil = seuilCensure(data.deputes.length || 577);
  const nom = nomTexte(t);
  for (const r of rs) for (const m of r.motions) if (m.auteurs && !m.groupes) m.groupes = groupesDe(m.auteurs, data);
  const der = rs[rs.length - 1];
  const prec = rs.length > 1 ? rs[rs.length - 2] : undefined;
  const nouveau = rs.length > 1 ? 'Nouveau 49.3' : '49.3';
  const d = der.discussion;
  const quand = d ? jourEnClair(d.date, auj) : '';
  let titre = ''; let resume = ''; let etat: EtatDossier = 'a-venir'; let statut = '';
  const hd = d?.heure ? ` à ${d.heure.replace('h00', ' h')}` : '';
  const quandCourt = d ? jourCourt(d.date, auj) : '';
  const nbPrec = prec?.motions.filter((m) => m.scrutin).length ?? 0;
  const rappelPrec = prec && prec.issue === 'rejetees' ? ` ${nbPrec > 1 ? `Les ${NB[nbPrec]} motions précédentes ont été rejetées` : 'La motion précédente a été rejetée'}${prec.discussion ? ` ${jourEnClair(prec.discussion.date, auj, true)}` : ''}.` : '';
  switch (der.issue) {
    case 'depot-annonce':
      titre = `${nouveau} : ${nbMotions(d!.nombre)} annoncée${d!.nombre > 1 ? 's' : ''}`;
      resume = `Le Gouvernement a engagé sa responsabilité${surQuoi(der)}${der.objet ? ' du texte' : ''}. Examen annoncé ${quand}${d!.heure ? ` à ${d!.heure.replace('h00', ' h')}` : ''}, à confirmer par l’ordre du jour officiel.${rappelPrec}`;
      etat = 'a-venir'; statut = `Motions annoncées · dépôt à confirmer`; break;
    case 'motions-a-voter': {
      const dep = der.motions.filter((m) => m.statut !== 'annoncee').length;
      const confirme = d!.source === 'ordre-du-jour';
      const h = d!.heure ? ` à ${d!.heure.replace('h00', ' h')}` : '';
      titre = d!.date === auj ? `${nouveau} : ${nbMotions(dep || d!.nombre)} votée${(dep || d!.nombre) > 1 ? 's' : ''} aujourd’hui` : `${nouveau} : ${dep ? `${nbMotions(dep)} déposée${dep > 1 ? 's' : ''}` : nbMotions(d!.nombre)}`;
      resume = `Le Gouvernement a engagé sa responsabilité${surQuoi(der)}${der.objet ? ' du texte' : ''}${der.lecture ? ` (${der.lecture})` : ''}. ${confirme ? `Vote ${quand}${h}` : `Vote annoncé ${quand}${h}`} : ${seuil} voix sont nécessaires pour renverser le Gouvernement.${rappelPrec}`;
      const enExam = der.motions.some((m) => m.statut === 'en-examen');
      etat = enExam ? 'en-cours' : 'a-venir';
      statut = enExam ? 'Motions en cours d’examen' : `${confirme ? 'Examen programmé' : 'En attente de vote'} · ${confirme ? '' : 'annoncé '}${quandCourt}${hd}`;
      break;
    }
    case 'votes-en-cours':
      titre = 'Motions de censure : vote en cours'; resume = `${resultatPhrase(der, seuil)} Les autres résultats arrivent.`; etat = 'en-cours'; statut = 'Vote en cours'; break;
    case 'resultat-attendu':
      titre = 'Motions de censure : résultat en attente de confirmation'; resume = `${resultatPhrase(der, seuil) ? `${resultatPhrase(der, seuil)} ` : ''}${der.motions.filter((m) => !m.scrutin).length} résultat${der.motions.filter((m) => !m.scrutin).length > 1 ? 's' : ''} pas encore rattaché${der.motions.filter((m) => !m.scrutin).length > 1 ? 's' : ''} avec certitude à sa motion.`; statut = 'Information en attente de confirmation'; break;
    case 'rejetees':
      titre = `Motion${(d?.nombre ?? 1) > 1 ? 's' : ''} de censure rejetée${(d?.nombre ?? 1) > 1 ? 's' : ''} : le Gouvernement reste en place`;
      resume = `${resultatPhrase(der, seuil)} ${der.objet ? `${maj(der.objet)} du texte est donc considérée comme adoptée` : 'Le texte est donc considéré comme adopté'}${der.lecture ? ` en ${der.lecture}` : ''}.`;
      etat = 'termine'; statut = 'Motions rejetées · texte considéré comme adopté à cette étape'; break;
    case 'adoptee':
      titre = 'Motion de censure adoptée : le Gouvernement est renversé';
      resume = `${resultatPhrase(der, seuil)} Le Premier ministre doit remettre la démission du Gouvernement et le texte est rejeté.`; etat = 'en-cours'; statut = 'Motion adoptée · Gouvernement renversé'; break;
    case 'motions-deposees':
      titre = `${nouveau} : motion de censure déposée`;
      resume = `Le Gouvernement a engagé sa responsabilité${der.engagement ? ` ${jourEnClair(der.engagement.date, auj, true)}` : ''}. Une motion de censure a été déposée : la date du vote n’est pas encore publiée.`; statut = 'Motion déposée · date d’examen à venir'; break;
    case 'delai-depot':
      titre = `${nouveau} : le Gouvernement engage sa responsabilité`;
      resume = 'Les députés ont 24 heures pour déposer une motion de censure. Sans motion adoptée, le texte sera considéré comme adopté.'; statut = 'Délai de dépôt des motions ouvert'; break;
    case 'sans-motion':
      titre = '49.3 : pas de motion de censure'; resume = 'Aucune motion de censure n’a été publiée : le texte est considéré comme adopté.'; etat = 'termine'; statut = 'Texte considéré comme adopté à cette étape'; break;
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
    if (r.engagement) frise.push({ date: r.engagement.date, libelle: `${rang(r.rang)} recours au 49.3${surQuoi(r)}`, detail: [r.engagement.moment ? `Le ${r.engagement.moment}` : '', r.lecture ? maj(r.lecture) : '', r.engagement.source === 'annonce' ? 'annoncé en séance, acte officiel pas encore publié' : r.engagement.source === 'officiel' ? 'source : actualité de l’Assemblée' : ''].filter(Boolean).join(' · ') || undefined, etat: 'fait', marque: true });
    else frise.push({ date: r.discussion!.date, libelle: `${rang(r.rang)} recours au 49.3${surQuoi(r)}`, detail: 'Annoncé en séance ; l’acte officiel n’est pas encore publié', etat: 'fait', marque: true });
    for (const m of r.motions.filter((x) => x.depot && x.depot > (r.engagement?.date ?? '') || (x.depot && x.depot === r.engagement?.date))) frise.push({ date: m.depot!, heure: m.depotHeure, libelle: `Motion déposée par ${m.auteurs ?? 'des députés'}`, etat: 'fait' });
    if (r.discussion) {
      const fini = r.issue === 'rejetees' || r.issue === 'adoptee';
      frise.push({ date: r.discussion.date, heure: r.discussion.heure, marque: true,
        libelle: fini ? `${maj(nbMotions(r.motions.filter((m) => m.scrutin).length || r.discussion.nombre))} : ${r.issue === 'adoptee' ? 'adoptée' : r.motions.length > 1 ? 'rejetées' : 'rejetée'}` : `Discussion et vote de ${nbMotions(r.discussion.nombre)}`,
        detail: fini ? resultatPhrase(r, seuil) : r.discussion.source === 'ordre-du-jour' ? 'Inscrit à l’ordre du jour officiel' : 'Date annoncée par l’Assemblée, pas encore inscrite à l’ordre du jour officiel',
        etat: fini ? 'fait' : r.motions.some((m) => m.statut === 'en-examen') ? 'en-cours' : 'a-venir', lien: r.motions.find((m) => m.scrutin) ? `/scrutin/${r.motions.find((m) => m.scrutin)!.scrutin!.numero}` : `/journee/${r.discussion.date}` });
    }
  }
  if (prochaineSeance && !frise.some((f) => f.etat !== 'fait' && f.date === prochaineSeance.date)) frise.push({ date: prochaineSeance.date, heure: prochaineSeance.heure, libelle: 'Suite de l’examen en séance', etat: 'a-venir', lien: `/journee/${prochaineSeance.date}` });
  frise.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const f of frise) if (f.etat === 'fait' && f.date > auj) f.etat = 'a-venir';
  const prochaine = frise.find((f) => f.etat !== 'fait');

  // Questions qu'un citoyen se pose, réponses courtes à partir des seuls faits publiés.
  const plfss = /s[ée]curit[ée] sociale/i.test(t.titre);
  const auteurs = der.motions.filter((m) => m.auteurs);
  const deposees = der.motions.filter((m) => m.statut !== 'annoncee');
  const questions: Question[] = [
    { q: 'Que s’est-il passé ?', r: `${titre}. ${resume}` },
    { q: 'Pourquoi ?', r: `Sans majorité assurée, le Gouvernement peut faire adopter un texte sans vote en « engageant sa responsabilité » (article 49, alinéa 3, de la Constitution). Les députés qui s’y opposent répondent par une motion de censure.${rs.length > 1 ? ` Pour un budget, chaque partie est adoptée séparément : le Gouvernement peut recourir au 49.3 partie par partie. C’est le ${rang(rs.length)} recours sur ce texte${der.lecture ? ` (${der.lecture})` : ''}.` : ''}` },
    { q: 'Qui défend quoi ?', r: deposees.some((m) => m.auteurs) ? `Les auteurs des motions veulent renverser le Gouvernement :\n${deposees.filter((m) => m.auteurs).map((m) => `• ${m.groupes?.length ? `${m.groupes.join(', ')} : ` : ''}${m.auteurs}${m.signataires ? ` (${m.signataires} signataires)` : ''}${m.scrutin ? ` : ${m.scrutin.pour} voix pour` : ''}`).join('\n')}\nLe Gouvernement défend son texte. Seuls les votes « pour » une motion sont comptés : les autres groupes font connaître leur position au moment du vote.` : 'Les auteurs des motions ne sont pas encore publiés par l’Assemblée. Le Gouvernement défend son texte ; seuls les votes « pour » une motion sont comptés.' },
    { q: 'Quelles conséquences ?', r: `${der.issue === 'adoptee' ? 'Le Gouvernement doit démissionner et le texte est rejeté.' : der.issue === 'rejetees' ? 'Le Gouvernement reste en place et cette partie du texte est considérée comme adoptée par l’Assemblée.' : `Si une motion obtient au moins ${seuil} voix (majorité absolue des ${data.deputes.length || 577} députés en exercice), le Gouvernement est renversé et le texte rejeté. Sinon, le texte est considéré comme adopté.`} ${plfss ? 'Ce texte fixe le budget de la Sécurité sociale (assurance maladie, retraites, famille, autonomie) : il concerne tous les assurés.' : estBudget(t) ? 'Ce texte est le budget de l’État (impôts, dépenses des ministères) : il concerne tous les contribuables et les services publics.' : ''}`.trim() },
    { q: 'Et maintenant ?', r: prochaine ? `Prochaine étape : ${prochaine.libelle.toLowerCase()}, ${jourEnClair(prochaine.date, auj, true)}${prochaine.heure ? ` à ${prochaine.heure.replace('h00', ' h')}` : ''}${prochaine.detail ? ` (${prochaine.detail.charAt(0).toLowerCase() + prochaine.detail.slice(1)})` : ''}.` : 'Aucune nouvelle étape n’est encore annoncée par l’Assemblée.' },
  ];
  const dateRef = prochaine && ecart(prochaine.date, auj) <= 3 ? prochaine.date : [...frise].reverse().find((f) => f.etat === 'fait')?.date ?? auj;
  const base = der.issue === 'adoptee' ? 200 : der.issue === 'motions-a-voter' || der.issue === 'votes-en-cours' || der.issue === 'depot-annonce' ? 100 : der.issue === 'delai-depot' || der.issue === 'motions-deposees' ? 90 : der.issue === 'rejetees' ? 80 : 50;
  return {
    id: `censure-${t.id}`, type: 'censure', nom, ...courtBudget(t), titre, statut, resume, etat, date: dateRef, prochaine, frise, recours: rs, questions, texteId: t.id, lien: `/actualite/censure-${t.id}`,
    notions: ['49-3', 'motion-censure', ...(estBudget(t) ? ['plf-plfss'] : [])],
    sources: [...rs.filter((r) => r.url).reverse().map((r) => ({ titre: `Assemblée nationale : ${rang(r.rang)} recours au 49.3 et dépôt des motions`, url: r.url! })), { titre: 'Dossier législatif (Assemblée nationale)', url: t.source ?? `https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}` }, { titre: 'Scrutins publics (Assemblée nationale)', url: 'https://www.assemblee-nationale.fr/dyn/17/scrutins' }, { titre: 'Dérouleur de la séance (Assemblée nationale)', url: 'https://www.assemblee-nationale.fr/dyn/seance-publique' }],
    score: Math.round(base * fraicheur(dateRef, auj) + (prochaine && ecart(prochaine.date, auj) >= 0 && ecart(prochaine.date, auj) <= 3 ? 20 : 0)),
  };
}

/** Actualité d'ensemble : plusieurs procédures de censure en cours en même temps. */
function situationCensure(enfants: Dossier[], auj: string, seuil: number): Dossier {
  const tries = [...enfants].sort((a, b) => b.score - a.score);
  const derniers = tries.map((d) => d.recours[d.recours.length - 1]);
  const total = derniers.reduce((n, r) => n + (r.discussion?.nombre ?? r.motions.length), 0);
  const dates = [...new Set(derniers.map((r) => r.discussion?.date).filter(Boolean))] as string[];
  const memeJour = dates.length === 1 ? dates[0] : undefined;
  const fini = derniers.every((r) => r.issue === 'rejetees' || r.issue === 'adoptee');
  const annonce = derniers.every((r) => r.issue === 'depot-annonce');
  const noms = tries.map((d) => d.nom.charAt(0).toLowerCase() + d.nom.slice(1));
  const nouveaux = derniers.filter((r) => r.engagement && ecart(auj, r.engagement.date) <= 3 && !['rejetees', 'adoptee'].includes(r.issue));
  const budgets = tries.every((d) => d.sigle);
  const annee = tries.map((d) => d.court?.match(/\d{4}/)?.[0]).find(Boolean);
  const deposees = derniers.flatMap((r) => r.motions).filter((m) => !['annoncee', 'rejetee', 'adoptee'].includes(m.statut)).length;
  const annoncees = derniers.flatMap((r) => r.motions).filter((m) => m.statut === 'annoncee').length;
  const confirme = derniers.every((r) => r.discussion?.source === 'ordre-du-jour');
  const heure = derniers[0].discussion?.heure?.replace('h00', ' h');
  const titre = derniers.some((r) => r.issue === 'adoptee') ? 'Motion de censure adoptée : le Gouvernement est renversé'
    : fini ? 'Motions de censure rejetées : le Gouvernement reste en place'
    : nouveaux.length >= 2 ? `${maj(NB[nouveaux.length] ?? String(nouveaux.length))} nouveaux 49.3 sur ${budgets ? `les budgets${annee ? ` ${annee}` : ''}` : 'des textes en cours'}`
    : `${maj(nbMotions(total))} ${annonce ? 'annoncées' : 'à voter'}${memeJour ? ` ${jourEnClair(memeJour, auj)}` : ''}`;
  const resume = fini ? `Les motions déposées contre le ${noms.join(' et le ')} ont toutes été rejetées.`
    : `${maj([deposees ? `${nbMotions(deposees)} déposée${deposees > 1 ? 's' : ''}` : '', annoncees ? `${nbMotions(annoncees)} annoncée${annoncees > 1 ? 's' : ''}, dépôt pas encore publié` : ''].filter(Boolean).join(', '))}. ${memeJour ? `${confirme ? 'Vote' : 'Vote annoncé'} ${jourEnClair(memeJour, auj)}${heure ? ` à ${heure}` : ''}` : 'Dates de vote différentes selon les textes'} : ${seuil} voix sont nécessaires pour renverser le Gouvernement.`;
  const prochaines = tries.map((d) => d.prochaine).filter((e): e is Etape => !!e).sort((a, b) => (a.date + (a.heure ?? '') < b.date + (b.heure ?? '') ? -1 : 1));
  return {
    id: 'situation-censure', type: 'situation', nom: 'Motions de censure', titre, resume, enfants: tries.map((d) => d.id),
    etat: tries.some((d) => d.etat === 'en-cours') ? 'en-cours' : tries.some((d) => d.etat === 'a-venir') ? 'a-venir' : 'termine',
    statut: fini ? 'Motions rejetées' : derniers.some((r) => r.issue === 'adoptee') ? 'Motion adoptée' : deposees ? `${deposees} motion${deposees > 1 ? 's' : ''} en attente de vote${memeJour ? ` · ${confirme ? '' : 'annoncé '}${jourCourt(memeJour, auj)}${heure ? ` à ${heure}` : ''}` : ''}` : 'Motions annoncées · dépôt à confirmer',
    date: tries[0].date, prochaine: prochaines[0] && memeJour && !fini ? { ...prochaines[0], libelle: `Discussion et vote de ${nbMotions(total)}` } : prochaines[0], frise: [], recours: [], lien: '/actualite/situation-censure',
    questions: [
      { q: 'Que s’est-il passé ?', r: `${titre}. ${resume}` },
      { q: 'Pourquoi ?', r: 'Chaque recours au 49.3 ouvre sa propre procédure : les députés peuvent déposer une ou plusieurs motions contre chaque engagement. Chaque motion est votée séparément.' },
      { q: 'Qui défend quoi ?', r: 'Chaque sous-dossier détaille les auteurs de chaque motion et leurs groupes. Le Gouvernement défend ses textes ; seuls les votes « pour » une motion sont comptés.' },
      { q: 'Quelles conséquences ?', r: `Il suffit qu’une seule motion obtienne au moins ${seuil} voix pour renverser le Gouvernement. Si toutes sont rejetées, les parties de textes concernées sont considérées comme adoptées.` },
      { q: 'Et maintenant ?', r: prochaines[0] ? `${prochaines[0].libelle}, ${jourEnClair(prochaines[0].date, auj, true)}${prochaines[0].heure ? ` à ${prochaines[0].heure.replace('h00', ' h')}` : ''}${prochaines[0].detail ? ` (${prochaines[0].detail.charAt(0).toLowerCase() + prochaines[0].detail.slice(1)})` : ''}.` : 'Aucune date n’est encore annoncée par l’Assemblée.' },
    ],
    sources: [...tries.flatMap((d) => d.recours[d.recours.length - 1].url ? [{ titre: `Assemblée nationale : dépôt des motions (${d.sigle ?? d.nom})`, url: d.recours[d.recours.length - 1].url! }] : []), ...tries.flatMap((d) => d.sources.slice(0, 1))], notions: ['49-3', 'motion-censure', 'plf-plfss'],
    score: Math.max(...tries.map((d) => d.score)) + 5,
  };
}

/**
 * Contrôles avant publication : une association douteuse est retirée (jamais « corrigée » au hasard),
 * et la raison est conservée pour être affichée.
 */
export function controlerRecours(rs: Recours[]): string[] {
  const pb: string[] = rs.flatMap((r) => r.ecarts ?? []);
  const ids = new Set<string>(); const scr = new Set<number>();
  for (const r of rs) {
    if (ids.has(r.id)) pb.push(`Deux recours avec le même identifiant (${r.id}) : vérifiez la partie du texte.`);
    ids.add(r.id);
    if (r.engagement && r.discussion && ecart(r.discussion.date, r.engagement.date) < 2) { pb.push(`${rang(r.rang)} recours : vote moins de 48 heures après l’engagement, impossible selon la Constitution ; date d’engagement écartée.`); r.engagement = undefined; }
    for (const m of r.motions) {
      if (m.depot && r.engagement && m.depot < r.engagement.date) { pb.push(`Dépôt daté avant l’engagement (${m.auteurs ?? 'motion'}) : date écartée.`); m.depot = undefined; m.depotHeure = undefined; }
      if (m.scrutin && r.discussion && m.depot && m.depot > r.discussion.date) { pb.push(`Scrutin antérieur au dépôt (${m.auteurs ?? 'motion'}) : rattachement retiré.`); m.scrutin = undefined; m.statut = 'deposee'; }
      if (m.scrutin) { if (scr.has(m.scrutin.numero)) { pb.push(`Scrutin n° ${m.scrutin.numero} rattaché deux fois : rattachement retiré.`); m.scrutin = undefined; m.statut = 'deposee'; } else scr.add(m.scrutin.numero); }
    }
    const n = r.motions.length;
    const parStatut = ['annoncee', 'deposee', 'examen-annonce', 'examen-programme', 'en-examen', 'rejetee', 'adoptee'].reduce((t, k) => t + r.motions.filter((m) => m.statut === k).length, 0);
    if (parStatut !== n) pb.push(`${rang(r.rang)} recours : décompte des motions incohérent.`);
  }
  return pb;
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
    etat: fini ? 'termine' : 'a-venir', statut: fini ? 'Niche terminée' : j.date === auj ? 'Niche aujourd’hui' : `Niche ${jourEnClair(j.date, auj)}`, frise: [], recours: [], questions: [], sources: [], notions: ['journee-reservee'],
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
    etat: prochaine ? 'a-venir' : 'termine', statut: prochaine ? `Examen en séance · ${jourCourt(prochaine.date, auj)}` : 'Pas de séance programmée',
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

/** Procédure terminée aujourd'hui, rappelée sous la une (« Plus tôt dans la journée »). */
export interface Termine { id: string; titre: string; contexte: string; motions: MotionCensure[]; lien: string; date: string }
export interface Hierarchie { une: Dossier[]; enCours: Dossier[]; infos: Info[]; tous: Dossier[]; plusTot: Termine[] }

/** Construit et hiérarchise les dossiers à partir des données ; testable sans React. */
export function construireDossiers(data: Donnees, scrutinsDirect: { numero: number; date: string; objet: string; pour: number; resultat: string }[], annonces: AnnonceMotions[], auj: string, alertes: { id: string; titre: string; texte: string; date: string; lien: string; detecteLe?: string }[] = [], motionEnDiscussion = false, engagements: EngagementOfficiel[] = []): Hierarchie {
  // Scrutins sur les motions de censure, toutes sources, sans doublon.
  const parNumero = new Map<number, ScrutinMotion>();
  for (const s of data.scrutins) if (s.numero && /motion de censure/i.test(s.objet)) parNumero.set(s.numero, { numero: s.numero, date: s.date, objet: s.objet, pour: s.decompte?.[0] ?? 0, adoptee: /adopt/i.test(s.resultat) });
  for (const s of scrutinsDirect) if (/motion de censure/i.test(s.objet) && s.resultat) parNumero.set(s.numero, { numero: s.numero, date: s.date, objet: s.objet, pour: s.pour, adoptee: /adopt/i.test(s.resultat) });
  const scrutins = [...parNumero.values()];
  const disc = discussions(data, annonces, engagements);

  const dossiers: Dossier[] = [];
  const seancesDe = (id: string) => data.agenda.filter((e) => e.organe === 'seance' && e.etat !== 'annulee' && (e.textes ?? [e.texte]).includes(id)).sort((a, b) => (a.date + a.heure < b.date + b.heure ? -1 : 1));
  const avecCensure = new Set<string>();
  const scrutinsPris = new Set<number>();
  for (const t of data.textes) {
    const recent = (t.chronologie ?? []).some((a) => /-(DGVT|MOTION)$/.test(a.code) && ecart(auj, a.date) <= 45) || disc.some((d) => d.texte === t.id && ecart(auj, d.date) <= 45);
    if (!recent) continue;
    const rs = recoursDuTexte(t, disc, scrutins, auj, motionEnDiscussion, scrutinsPris);
    if (!rs.length) continue;
    avecCensure.add(t.id);
    const controles = controlerRecours(rs);
    dossiers.push({ ...dossierCensure(t, rs, data, auj, seancesDe(t.id).find((e) => e.date > auj)), controles });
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
  if (actifs.length >= 2) dossiers.push(situationCensure(actifs, auj, seuilCensure(data.deputes.length || 577)));
  const enfants = new Set(dossiers.flatMap((d) => d.enfants ?? []));
  dossiers.sort((a, b) => b.score - a.score);
  const une = dossiers.filter((d) => d.type !== 'texte' && !enfants.has(d.id) && d.score >= 30 && d.etat !== 'termine').slice(0, 3);
  if (!une.length) une.push(...dossiers.filter((d) => d.score >= 25).slice(0, 1));
  const ids = new Set(une.map((d) => d.id));
  const enCours = dossiers.filter((d) => !ids.has(d.id) && !enfants.has(d.id) && d.etat !== 'termine').slice(0, 6);

  // Dernières informations : fil horodaté, sans ce qui est déjà à la une.
  const texteUne = new Set<string>();
  const infos: Info[] = [];
  void alertes; // les alertes décrivent des dossiers déjà présents : jamais répétées dans le fil.
  // Ce qui fait la une n'est pas répété ; les motions d'un recours précédent restent dans le fil.
  const dossiersUne = [...une, ...dossiers.filter((d) => une.some((u) => u.enfants?.includes(d.id)))];
  // Les votes sur les motions de censure appartiennent à leur recours au 49.3 (dossier ou « Plus tôt dans la journée »).
  const scrutinsUne = new Set(dossiers.filter((d) => d.type === 'censure').flatMap((d) => d.recours.flatMap((r) => r.motions.map((m) => m.scrutin?.numero))).filter(Boolean));
  for (const f of data.fil ?? []) {
    if (ecart(auj, f.date) > 2 || f.date > auj) continue;
    if (!f.important) continue;
    if (scrutinsUne.has(Number(f.id.match(/V(\d+)$/)?.[1]))) continue;
    if (f.texte && texteUne.has(f.texte)) continue;
    infos.push({ id: f.id, date: f.date, heure: f.heure || undefined, titre: titreInfo(f.titre), lien: f.lien });
  }
  const vus = new Set<string>();
  const infosUniques = infos.filter((i) => { const k = i.titre.toLowerCase().slice(0, 60); if (vus.has(k) || vus.has(i.id)) return false; vus.add(k); vus.add(i.id); return true; })
    .sort((a, b) => (a.date + (a.heure ?? '') < b.date + (b.heure ?? '') ? 1 : -1)).slice(0, 12);
  // Plus tôt dans la journée : recours dont les motions ont été votées aujourd'hui, distincts du nouveau recours.
  const plusTot: Termine[] = dossiers.filter((d) => d.type === 'censure').flatMap((d) => d.recours.filter((r) => r.discussion?.date === auj && (r.issue === 'rejetees' || r.issue === 'adoptee')).map((r) => ({
    id: r.id, date: auj, lien: d.lien, motions: r.motions,
    titre: `${maj(nbMotions(r.motions.length))} ${r.issue === 'adoptee' ? (r.motions.length > 1 ? 'votées : une adoptée' : 'adoptée') : r.motions.length > 1 ? 'rejetées' : 'rejetée'}`,
    contexte: `Après le recours au 49.3 ${r.engagement ? `du ${jourSemaine(r.engagement.date)} ` : ''}${r.objet ? `sur ${r.objet} ` : ''}du ${d.sigle ?? d.nom}`,
  })));
  return { une, enCours, infos: infosUniques, tous: dossiers, plusTot };
}


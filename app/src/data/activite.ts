/** Activité parlementaire d'un député (fichiers activite/<id>.json, questions/<id>.json, activite-resume.json). */
import { useMemo } from 'react';
import { useFichier } from './store';

export type EtatAmdt = 'adopte' | 'rejete' | 'retire' | 'tombe' | 'nonSoutenu' | 'irrecevable' | 'nonExamine' | 'aExaminer' | 'depose' | 'nonConfirme';
/** Libellé au pluriel, au singulier, couleur. */
export const ETATS_AMDT: Record<EtatAmdt, [string, string, string]> = {
  adopte: ['Adoptés', 'Adopté', '#1E8449'], rejete: ['Rejetés', 'Rejeté', '#C0392B'], tombe: ['Tombés', 'Tombé', '#A04000'],
  retire: ['Retirés', 'Retiré', '#7F8C8D'], nonSoutenu: ['Non soutenus', 'Non soutenu', '#95A5A6'], irrecevable: ['Irrecevables', 'Irrecevable', '#5D6D7E'],
  nonExamine: ['Non examinés', 'Non examiné', '#8E44AD'], aExaminer: ['À examiner', 'À examiner', '#2E86C1'], depose: ['Déposés, examen non programmé', 'Déposé', '#5DADE2'],
  nonConfirme: ['En attente de confirmation', 'En attente de confirmation officielle', '#B7950B'],
};
/** Parcours terminé (sort connu ou lecture close). */
export const TERMINE: EtatAmdt[] = ['adopte', 'rejete', 'tombe', 'retire', 'nonSoutenu', 'irrecevable', 'nonExamine'];

const fr = (iso?: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const IRR: Record<string, string> = {
  'irr-charge': 'il aurait créé ou aggravé une charge publique (article 40 de la Constitution)',
  'irr-gage': 'il aurait diminué les ressources publiques sans compensation recevable (article 40)',
  'irr-credits': 'il modifiait des crédits budgétaires d’une manière interdite par la loi organique sur les lois de finances',
  'irr-40': 'il aurait diminué les ressources publiques ou créé une charge publique (article 40)',
  'irr-cavalier': 'il n’avait pas de lien, même indirect, avec le texte (article 45)',
  'irr-cavalier-social': 'il ne relevait pas du domaine d’une loi de financement de la sécurité sociale',
  'irr-cavalier-budgetaire': 'il ne relevait pas du domaine d’une loi de finances',
  'irr-entonnoir': 'il portait sur une disposition déjà adoptée dans les mêmes termes par les deux assemblées (règle de « l’entonnoir », article 45)',
  'irr-sous-amendement': 'ce sous-amendement ne respectait pas les règles de recevabilité (article 98 du Règlement)',
  'irr-doublon': 'il faisait doublon avec un autre amendement',
  'irr-satisfait': 'il était déjà satisfait ou sans effet',
  'irr-hors-champ': 'il sortait du champ du texte',
  'irr-delai': 'il a été déposé après la date limite',
  'irr-injonction': 'il adressait une injonction au Gouvernement',
  'irr-odj': 'il ne respectait pas les règles de l’ordre du jour (article 48)',
  'irr-reglementaire': 'il relevait du domaine réglementaire et non de la loi (article 37)',
  'irr-organique': 'il relevait d’une loi organique',
  'irr-domaine': 'il ne relevait pas du domaine de la loi (article 41)',
  'irr-habilitation': 'il sortait du champ de l’habilitation à légiférer par ordonnance (article 38)',
  'irr-traite': 'il portait sur un traité, qui ne peut pas être amendé',
  'irr-lolf': 'il ne respectait pas les règles des lois de finances ou de financement de la sécurité sociale',
  'irr-autre': 'il ne respectait pas une règle de recevabilité',
};
/** Explication du sort d'un amendement, à partir du sort officiel et de l'avancement de la lecture. */
export function expliquerSort(etat: EtatAmdt, raison: string, date?: string, heure?: string, detail?: string): string {
  if (raison?.startsWith('irr-')) return `Déclaré irrecevable${detail ? ` (motif officiel : ${detail.toLowerCase()})` : ''} : ${IRR[raison] ?? IRR['irr-autre']}. Il n’a donc pas été discuté.`;
  switch (raison) {
    case 'tombe': return `Tombé${date ? ` le ${fr(date)}` : ''} : il n’a pas pu être mis aux voix, en général parce qu’un amendement adopté avant lui ou la suppression de l’article visé l’a rendu sans objet. Les données officielles ne précisent pas lequel.`;
    case 'retire-auteur': return `Retiré par son auteur${date ? ` le ${fr(date)}` : ''}.`;
    case 'retire-avant-publication': return 'Retiré par son auteur avant sa publication.';
    case 'efface': return 'Supprimé des données officielles.';
    case 'non-soutenu': return `Non soutenu${date ? ` le ${fr(date)}` : ''} : aucun de ses signataires n’était présent pour le défendre lorsqu’il a été appelé.`;
    case '49-3': return `Non examiné : le Gouvernement a engagé sa responsabilité (49.3)${date ? ` le ${fr(date)}` : ''}, ce qui a mis fin au débat avant que cet amendement soit appelé.`;
    case 'motion-rejet': return `Non examiné : une motion de rejet a été adoptée${date ? ` le ${fr(date)}` : ''} ; le texte a été rejeté sans examen de ses articles.`;
    case 'texte-rejete': return `Non examiné : l’Assemblée a rejeté le texte${date ? ` le ${fr(date)}` : ''} (vote d’une motion de rejet, rejet de l’ensemble ou, pour un budget, rejet de la première partie) avant que cet amendement soit appelé. Il n’a donc jamais été mis aux voix.`;
    case 'discussion-inachevee': return `Non examiné : la discussion du texte en séance a commencé${date ? ` le ${fr(date)}` : ''} mais n’a pas été menée à son terme (fin de séance ou de journée réservée, par exemple). Il pourrait être examiné si le texte est de nouveau inscrit.`;
    case 'jamais-discute': return 'Non examiné : des amendements de séance ne peuvent être déposés que pour un texte inscrit à l’ordre du jour, mais ce texte n’a jamais été discuté en séance depuis (aucun débat enregistré dans les données officielles). C’est souvent le cas des textes d’une journée réservée (« niche ») que la séance n’a pas eu le temps d’atteindre avant minuit. Le texte peut être réinscrit plus tard.';
    case 'non-atteint': return `Non examiné : le texte était inscrit à l’ordre du jour de la séance du ${fr(date)}, mais son examen n’a pas commencé (faute de temps, par exemple lors d’une journée réservée). Il pourrait être examiné si le texte est de nouveau inscrit.`;
    case 'niche-terminee': return `Cet amendement n’a pas été examiné. Le temps réservé à la niche parlementaire${date ? ` du ${fr(date)}` : ''} est terminé et aucune reprise de l’examen n’est actuellement annoncée. Ce n’est pas un amendement « tombé » : si le texte revient à l’ordre du jour, il pourra être de nouveau défendu.`;
    case 'texte-retire': return `Cet amendement n’a pas été examiné : le texte a été retiré de l’ordre du jour${date ? ` le ${fr(date)}` : ''} avant son examen. Il pourra être de nouveau défendu si le texte est réinscrit.`;
    case 'en-attente': return `Statut en attente de confirmation officielle : la séance prévue${date ? ` le ${fr(date)}` : ''} est passée, mais aucune source officielle ne donne encore le sort de cet amendement. Hémicycle ne le considère plus comme « à défendre ».`;
    case 'lecture-votee-sans-sort': return `Sort non confirmé : le texte a été voté${date ? ` le ${fr(date)}` : ''}, mais les données officielles ne publient aucun sort pour cet amendement.`;
    case 'lecture-terminee-sans-sort': return `Sort non confirmé : cette lecture du texte est terminée${date ? ` (${fr(date)})` : ''}, sans sort officiel publié pour cet amendement.`;
    case 'commission-terminee-sans-sort': return `Sort non confirmé : l’examen en commission est terminé${date ? ` (${fr(date)})` : ''}, sans sort officiel publié pour cet amendement.`;
    case 'en-discussion': return 'En cours d’examen : cet amendement est en discussion en ce moment (présentation, avis de la commission et du Gouvernement, puis vote).';
    case 'inscrit-seance': return 'À examiner : l’amendement est inscrit dans la discussion du texte en séance et n’a pas encore été appelé.';
    case 'reinscrit': return `À examiner : le texte revient à l’ordre du jour${date ? ` le ${fr(date)}` : ''}${heure ? ` à ${heure}` : ''}. Cet amendement, déposé lors d’un précédent passage, peut de nouveau être défendu (vérifiez qu’il porte sur la version du texte examinée).`;
    case 'inscrit': return `À examiner : le texte est inscrit à l’ordre du jour le ${fr(date)}${heure ? ` à ${heure}` : ''}.`;
    case 'non-programme': return 'Déposé récemment : le texte n’est pas encore inscrit à l’ordre du jour publié. L’examen du texte n’est pas encore inscrit à l’ordre du jour.';
    case 'dossier-inconnu': return 'Sort non confirmé : le texte de rattachement n’a pas pu être identifié dans les données officielles.';
  }
  if (etat === 'adopte' || etat === 'rejete') return `${etat === 'adopte' ? 'Adopté' : 'Rejeté'}${date ? ` le ${fr(date)}` : ''} lors de son examen.`;
  return 'Le sort de cet amendement est connu, mais les sources officielles consultées ne permettent pas d’en déterminer précisément la raison.';
}

export interface LigneAmdt { uid: string; numero: string; date: string; dossier: string; texte: string; article: string; seance: boolean; etat: EtatAmdt; raison: string; dateEtat: string; heure: string; detail: string; organeId: string; objet: string; role: 'A' | 'C' }
interface FichierAmdts {
  /** Auteur (premier député initiateur) et nature de chaque texte amendé. */
  textes?: Record<string, { auteur: string; nature: string }>; colonnes: string[]; titres: Record<string, string>; auteur: string[][]; cosigne: string[][]; genereLe: string }
/** Non examinés parce que le texte n'a pas été discuté : mis de côté tant qu'il ne revient pas à l'ordre du jour. */
export const SOMMEIL = new Set(['jamais-discute', 'non-atteint', 'discussion-inachevee', 'niche-terminee', 'texte-retire']);
export const enSommeil = (a: { raison: string }) => SOMMEIL.has(a.raison);

/** Une ligne courte, sous le statut, qui dit pourquoi (listes). */
export function raisonCourte(a: { etat: EtatAmdt; raison: string; dateEtat?: string; heure?: string }): string {
  const d = a.dateEtat ? new Date(a.dateEtat + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const R: Record<string, string> = {
    'jamais-discute': 'Le texte n’a jamais été discuté en séance',
    'non-atteint': `Texte inscrit${d ? ` le ${d}` : ''}, mais pas atteint avant la fin de la séance`,
    'discussion-inachevee': `Discussion du texte interrompue${d ? ` le ${d}` : ''}`,
    '49-3': 'Texte adopté par le 49.3, sans vote des amendements',
    'motion-rejet': 'Motion de rejet adoptée : articles jamais examinés',
    'texte-rejete': `Texte rejeté${d ? ` le ${d}` : ''} avant l’examen de cet amendement`,
    'non-programme': 'Texte pas encore inscrit à l’ordre du jour',
    'niche-terminee': `Non examiné : fin de la niche${d ? ` du ${d}` : ''}, aucune reprise annoncée`,
    'texte-retire': `Non examiné : texte retiré de l’ordre du jour${d ? ` le ${d}` : ''}`,
    'en-attente': `Séance${d ? ` du ${d}` : ''} passée, sort pas encore publié`,
    reinscrit: `Texte de nouveau à l’ordre du jour${d ? ` le ${d}` : ''}${a.heure ? ` à ${a.heure}` : ''} : à défendre`,
    inscrit: `Examen prévu${d ? ` le ${d}` : ''}${a.heure ? ` à ${a.heure}` : ''}`,
    'lecture-votee-sans-sort': 'Texte voté, sort de l’amendement non publié',
    'lecture-terminee-sans-sort': 'Lecture terminée, sort non publié',
    'commission-terminee-sans-sort': 'Commission terminée, sort non publié',
  };
  return R[a.raison] ?? '';
}

export function useAmendements(id: string | null) {
  const f = useFichier<FichierAmdts>(id ? `amendements/${id}.json` : null);
  const lignes = useMemo(() => {
    if (!f.donnees) return [] as LigneAmdt[];
    const k = Object.fromEntries(f.donnees.colonnes.map((c, i) => [c, i]));
    const conv = (l: string[], role: 'A' | 'C'): LigneAmdt => ({ uid: l[k.uid], numero: l[k.numero], date: l[k.date], dossier: l[k.dossier], texte: l[k.texte], article: l[k.article], seance: l[k.organe] === 'S', etat: l[k.etat] as EtatAmdt, raison: l[k.raison], dateEtat: l[k.dateEtat], heure: l[k.heure], detail: l[k.detail], organeId: l[k.organeId], objet: l[k.objet] ?? '', role });
    // Garde-fou : un amendement dont la séance est passée n'est jamais présenté comme « à examiner ».
    const auj = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    const sur = (a: LigneAmdt): LigneAmdt => (a.etat === 'aExaminer' && a.dateEtat && a.dateEtat < auj ? { ...a, etat: 'nonConfirme', raison: 'en-attente' } : a);
    return [...f.donnees.auteur.map((l) => sur(conv(l, 'A'))), ...f.donnees.cosigne.map((l) => sur(conv(l, 'C')))];
  }, [f.donnees]);
  return { ...f, lignes, titres: f.donnees?.titres ?? {}, textes: f.donnees?.textes ?? {} };
}
/** Titre court lisible : la première phrase de l'exposé, jamais coupée au milieu d'un mot. */
export function titreCourt(objet: string, max = 140) {
  const t = objet.replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const phrase = t.match(/^.+?[.!?](\s|$)/)?.[0]?.trim() ?? t;
  if (phrase.length <= max) return phrase;
  const coupe = phrase.slice(0, max);
  return coupe.slice(0, coupe.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}
export type CompteAmdt = Record<EtatAmdt, number> & { total: number; /** Non examinés faute de discussion du texte, comptés à part. */ sommeil?: number };
export interface Stats { amendements: { auteur: CompteAmdt; cosigne: CompteAmdt }; questionsEcrites: number; questionsEcritesRepondues: number; qosd: number; qag: number; propositions: number; ppr?: number; cosignees?: number; rapports?: number; rapportsBudget?: number }
export interface Theme { theme: string; nom: string; n: number; amendements?: number; questions?: number; propositions?: number; score?: number }
export interface Amendement { uid: string; numero: string; date: string; dossier: string; etat: EtatAmdt; article: string; seance: boolean; objet: string; role: 'A' | 'C' }
export interface Question { uid: string; type: 'QE' | 'QOSD' | 'QG'; numero: string; date: string; rubrique: string; analyse: string; ministere: string; texte: string; reponse: string; dateReponse: string; retiree?: boolean; url: string }
export interface Activite { id: string; genereLe: string; stats: Stats; themes: Theme[]; propositions: { dossier: string; titre: string; date: string }[] }

export const useActivite = (id: string | null) => useFichier<Activite>(id ? `activite/${id}.json` : null);
export const useQuestions = (id: string | null) => useFichier<{ questions: Question[] }>(id ? `questions/${id}.json` : null);
export const useResumeActivite = () => useFichier<{ genereLe: string; deputes: Record<string, Stats & { themes: Theme[] }> }>('activite-resume.json');

/** Proposition de loi ou de résolution, rapport ou avis rattaché à un député. */
export interface DocParl { uid: string; type: TypeDoc; nature: string; dossier: string; numero: string; date: string; titre: string; budget: boolean; role: string; partie: string; lien: string }
export type TypeDoc = 'ppl' | 'ppr' | 'rapport' | 'rinf' | 'avis';
export const useDocuments = (id: string | null) => useFichier<{ titres: Record<string, string>; documents: DocParl[] }>(id ? `documents/${id}.json` : null);
export const TYPES_DOC: Record<TypeDoc, [string, string]> = {
  ppl: ['Proposition de loi', 'Propositions de loi'],
  ppr: ['Proposition de résolution', 'Propositions de résolution'],
  rapport: ['Rapport', 'Rapports'],
  rinf: ['Rapport d’information', 'Rapports d’information'],
  avis: ['Avis', 'Avis'],
};
/** Explication courte de chaque nature de document, pour les non-initiés. */
export const NATURES_DOC: Record<string, string> = {
  'article 34-1': 'Résolution sans portée contraignante par laquelle l’Assemblée exprime une position (article 34-1 de la Constitution).',
  'européenne': 'Résolution sur un projet d’acte de l’Union européenne, examinée par la commission des affaires européennes.',
  "création d'une commission d'enquête": 'Demande de création d’une commission d’enquête pour contrôler un sujet précis pendant six mois au plus.',
  'modification du Règlement': 'Modifie le règlement intérieur de l’Assemblée.',
  'contrôle budgétaire': 'Rapport de la commission des finances qui contrôle l’usage de l’argent public.',
  "mission d'information": 'Rapport d’une mission d’information chargée d’étudier un sujet et de proposer des pistes.',
  "commission d'enquête": 'Rapport final d’une commission d’enquête.',
  'application de la loi': 'Rapport sur la mise en application d’une loi votée.',
};

export const TYPES_QUESTION: Record<Question['type'], string> = { QE: 'Question écrite', QOSD: 'Question orale sans débat', QG: 'Question au Gouvernement' };
/** Adresse officielle d'un amendement. */
export const urlAmendement = (uid: string) => `https://www.assemblee-nationale.fr/dyn/17/amendements/${uid}`;

/** Mêmes thèmes que la collecte (collecte/activite.mjs). */
export const THEMES_ACTIVITE: [string, string, RegExp][] = [
  ['secu', 'Santé et sécurité sociale', /sant[eé]|sécurité sociale|securite sociale|h[oô]pita|m[eé]dic|soins|pharmac|maladie|handicap|autonomie|personnes [aâ]g[eé]es/],
  ['budget', 'Budget et fiscalité', /loi de finances|finances publiques|budg|fiscal|imp[oô]t|tax|douane|comptes publics|dette/],
  ['retraites', 'Retraites', /retraite|pension/],
  ['travail', 'Travail et emploi', /travail|emploi|ch[oô]mage|salari|entreprises|formation professionnelle|apprentissage/],
  ['agriculture', 'Agriculture et alimentation', /agricult|agroalimentaire|alimentation|p[eê]che|[eé]levage|for[eê]t|bois|viticult/],
  ['defense', 'Défense', /d[eé]fense|arm[eé]e|militaire|anciens combattants/],
  ['immigration', 'Immigration et asile', /immigration|[eé]trangers|asile|nationalit/],
  ['securite', 'Sécurité et justice', /justice|p[eé]nal|police|gendarmerie|s[eé]curit[eé] (publique|int[eé]rieure|routi[eè]re)|ordre public|prison|p[eé]nitentiaire|drogue|crimin/],
  ['logement', 'Logement et urbanisme', /logement|loyer|urbanisme|b[aâ]timent|copropri/],
  ['education', 'Éducation et jeunesse', /enseignement|[eé]ducation|[eé]cole|scolaire|jeunesse|enfan|universit|recherche/],
  ['environnement', 'Environnement et énergie', /environnement|[eé]nergie|climat|\beau\b|biodiversit|pollution|d[eé]chets|nucl[eé]aire|[eé]lectricit/],
  ['transports', 'Transports', /transport|ferroviaire|routes|a[eé]rien|automobile|sncf/],
  ['numerique', 'Numérique et télécoms', /num[eé]rique|t[eé]l[eé]com|internet|donn[eé]es|intelligence artificielle|cyber|postes/],
  ['collectivites', 'Collectivités et territoires', /collectivit|communes|d[eé]partements|r[eé]gions|[eé]lus|outre-mer|am[eé]nagement du territoire|ruralit/],
  ['culture', 'Culture, sport et médias', /culture|patrimoine|sport|audiovisuel|presse|cin[eé]ma|m[eé]dias/],
  ['institutions', 'Institutions et vie publique', /constitution|[eé]lection|[eé]lectoral|institutions|parlement|fonction publique|administration/],
  ['international', 'Europe et international', /europ|affaires [eé]trang[eè]res|international|diplomat|coop[eé]ration/],
  ['economie', 'Économie et commerce', /commerce|consommation|[eé]conomi|industrie|banques|assurance|tourisme|artisanat/],
  ['social', 'Solidarité et famille', /famille|pauvret|solidarit|action sociale|prestations|femmes|[eé]galit/],
];
export const themeDe = (s: string) => { const t = (s ?? '').toLowerCase(); for (const [id, , re] of THEMES_ACTIVITE) if (re.test(t)) return id; return null; };

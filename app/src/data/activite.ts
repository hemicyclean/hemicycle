/** Activité parlementaire d'un député (fichiers activite/<id>.json, questions/<id>.json, activite-resume.json). */
import { useFichier } from './store';

export type EtatAmdt = 'adopte' | 'rejete' | 'retire' | 'tombe' | 'nonSoutenu' | 'irrecevable' | 'aExaminer';
export const ETATS_AMDT: Record<EtatAmdt, [string, string]> = {
  adopte: ['Adoptés', '#1E8449'], rejete: ['Rejetés', '#C0392B'], retire: ['Retirés', '#7F8C8D'], tombe: ['Tombés', '#A04000'],
  nonSoutenu: ['Non soutenus', '#95A5A6'], irrecevable: ['Irrecevables', '#5D6D7E'], aExaminer: ['À examiner', '#2E86C1'],
};
export type CompteAmdt = Record<EtatAmdt, number> & { total: number };
export interface Stats { amendements: { auteur: CompteAmdt; cosigne: CompteAmdt }; questionsEcrites: number; questionsEcritesRepondues: number; qosd: number; qag: number; propositions: number }
export interface Theme { theme: string; nom: string; n: number; amendements?: number; questions?: number; propositions?: number; score?: number }
export interface Amendement { uid: string; numero: string; date: string; dossier: string; etat: EtatAmdt; article: string; seance: boolean; objet: string; role: 'A' | 'C' }
export interface Question { uid: string; type: 'QE' | 'QOSD' | 'QG'; numero: string; date: string; rubrique: string; analyse: string; ministere: string; texte: string; reponse: string; dateReponse: string; retiree?: boolean; url: string }
export interface Activite { id: string; genereLe: string; stats: Stats; themes: Theme[]; amendements: Amendement[]; propositions: { dossier: string; titre: string; date: string }[]; titres: Record<string, string> }

export const useActivite = (id: string | null) => useFichier<Activite>(id ? `activite/${id}.json` : null);
export const useQuestions = (id: string | null) => useFichier<{ questions: Question[] }>(id ? `questions/${id}.json` : null);
export const useResumeActivite = () => useFichier<{ genereLe: string; deputes: Record<string, Stats & { themes: Theme[] }> }>('activite-resume.json');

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

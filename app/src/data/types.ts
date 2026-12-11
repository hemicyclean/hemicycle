/**
 * Modèle de données d'Hémicycle.
 * Ces types sont ceux que l'application consomme. À l'étape 2, un script de collecte
 * transformera l'open data de l'Assemblée nationale dans ce format (fichiers JSON).
 */

export type GroupId = string;
export type Position = 'Pour' | 'Contre' | 'Partagé';

export interface Groupe { id: GroupId; nom: string; couleur: string; abrege?: string }

export interface Depute {
  id: string; nom: string; groupe: GroupId; circonscription: string;
  commission: string; collaborateurs: string[];
  stats: { amendements: number; adoptes: number; questions: number };
  civ?: string; departement?: string; numDepartement?: string; numCirco?: string;
  qualiteCommission?: string; qualiteGroupe?: string;
  depuis?: string; naissance?: string; profession?: string;
  /** Numéro de siège dans l'hémicycle (données ouvertes, mandature.placeHemicycle). */
  place?: number;
  photo?: string; page?: string;
  contacts?: { mail?: string; site?: string; x?: string; facebook?: string; instagram?: string; linkedin?: string };
  /** Une lettre par scrutin de `Donnees.scrutins` : P pour, C contre, A abstention, N non-votant, - absent. */
  votes?: string;
}

export type Tone = 'live' | 'com' | 'senat' | 'done';

export interface Texte {
  id: string; titre: string; type: string;
  theme: string; commission: string;
  /** Index dans ETAPES (0 = dépôt … 5 = promulgation). */
  etape: number; statut: string; tone: Tone;
  dates: string[]; amendements?: number; heuresDebat?: string; articles?: number; prochainVote?: string;
  enDirect?: string; progression?: number;
  resume: string; objectifs: string[]; mesures: string[];
  positions: Record<GroupId, [Position, string]>;
  /** Adresse de la page officielle du dossier. */
  source?: string; derniereActivite?: string;
  /** Dernier acte franchi, avec son libellé officiel (ex. « Réunion de la CMP »). */
  derniereEtape?: { libelle: string; date: string };
  texteInitial?: string;
  origine?: { gouvernement: boolean; auteurs: string[] };
  procedureAcceleree?: boolean;
  chronologie?: { date: string; code: string; libelle: string; statut?: string }[];
  commissionResultat: { date: string; resultat: string; deposes: number };
  delais?: { commission: string; commissionOuvert: boolean; seance: string; seanceOuvert: boolean };
  voteFinal?: [number, number, number];
}

export interface Reunion {
  id: number; date: string; heure: string; organe: string; objet: string;
  texte?: string; deputes: string[];
  /** Captation vidéo annoncée par l'Assemblée. */
  video?: boolean;
  /** Ordre du jour détaillé (séance publique). */
  points?: string[];
  uid?: string;
  /** confirmee, annulee, reportee ou eventuelle (agenda officiel). */
  etat?: 'confirmee' | 'annulee' | 'reportee' | 'eventuelle';
  etatOfficiel?: string;
  /** seance, qag, vote-solennel, censure, declaration, cmp, commission, autre */
  genres?: string[];
  textes?: string[];
  /** Vidéo officielle trouvée sur le portail vidéo. */
  videoUrl?: string; videoTitre?: string;
  /** Captation prévue mais vidéo pas encore en ligne. */
  videoStatut?: 'attente';
  /** Groupe bénéficiant d'une journée réservée (séance publique). */
  reserveA?: string;
  /** Groupe déduit des auteurs et rapporteurs des textes du jour (non indiqué par l'ordre du jour officiel). */
  reserveDeduite?: boolean;
  /** Tous les textes inscrits ce jour-là en séance (journée réservée). */
  textesJour?: { id: string; titre: string }[];
}

export interface Scrutin {
  id: string; date: string; objet: string; resultat: 'Adopté' | 'Rejeté';
  decompte: [number, number, number]; groupes: Partial<Record<GroupId, Position>>; texte: string;
  type?: string;
  numero?: number;
}

export type FlashType = 'seance' | 'commission' | 'vote' | 'amendement' | 'delai' | 'agenda';

export interface Flash {
  id: string; date: string; heure: string; type: FlashType; titre: string;
  lien: string; decryptage?: string; video?: 'live' | 'rep'; texte?: string; organe?: string;
  /** 49.3, motion de censure, scrutin solennel. */
  important?: boolean;
  videoUrl?: string; reunion?: string;
}

export interface Decryptage {
  id: string; texte: string; surtitre: string; titre: string;
  quoi: string; pourquoi: string;
  positions: Record<GroupId, [string, string]>;
  consequences: string[]; etapes: [string, string][]; liens: [string, string][];
  source: string; video: boolean;
}

export interface Source { jeu: string; actualise: string }

export type TypeOrgane = 'seance' | 'permanente' | 'speciale' | 'cmp' | 'enquete' | 'amitie' | 'etudes' | 'delegation' | 'mission' | 'office' | 'conference' | 'autre';
export interface ResultatTexte {
  statut: 'adopte' | 'rejete' | 'interrompu' | 'nonExamine' | 'reporte' | 'retire';
  date: string; detail?: 'vote' | 'scrutin' | 'motion-rejet' | '49-3' | 'officiel' | 'deduit'; libelle?: string;
  definitif?: boolean; scrutin?: number; decompte?: [number, number, number]; suite?: string;
  /** Amendements restés sans sort ; « niche » : la journée réservée s'est terminée. */
  restants?: number; fin?: 'niche';
}
export interface Journee {
  date: string; reserveA?: string; reserveDeduite?: boolean;
  seances: { uid: string; heure: string }[];
  textes: { id: string; titre: string; projet: boolean; lecture: string; origineSenat: boolean; resultat?: ResultatTexte; amendements?: { total: number; sorts: Record<string, number> } }[];
  /** Journée vérifiée par Hémicycle à partir du direct officiel (eLiasse). */
  verifie?: boolean;
}
export interface Donnees {
  aujourdhui: string; maintenant: string;
  groupes: Groupe[]; deputes: Depute[]; textes: Texte[]; agenda: Reunion[];
  scrutins: Scrutin[]; fil: Flash[]; decryptages: Decryptage[];
  organes: Record<string, { nom: string; couleur: string; court?: string; type?: TypeOrgane }>;
  /** Journées de séance (10 jours passés, 14 à venir) : textes inscrits et résultat de chacun. */
  journees?: Journee[];
  /** Scrutins publics des derniers jours, lus sur la page officielle avant leur publication en open data. */
  scrutinsDirect?: { numero: number; date: string; objet: string; resultat: string; pour: number; contre: number; abstention: number }[];
  /** Réunions de commission (le fil principal ne garde que la séance publique). */
  filCommissions?: Flash[];
  /** Identifiant d'un document (texte) vers son dossier législatif. */
  documents?: Record<string, string>;
  sources: Record<string, Source>;
  demo: boolean;
  genereLe?: string;
  /** Historique complet des scrutins (fichier scrutins.json séparé). */
  historique?: { nombre: number; du: string; au: string };
  /** Flux de calendrier disponibles (ics/<id>.ics). */
  calendriers?: string[];
  videosDisponibles?: boolean;
}

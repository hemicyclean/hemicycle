/**
 * Statut de la séance publique, établi en croisant des sources officielles :
 * - le dérouleur de séance de l'Assemblée (la « feuille jaune » en ligne, mise à jour en
 *   cours de séance) : séance couverte, phase en discussion, ligne en cours, prochaine séance ;
 * - la page des directs du portail vidéo : retransmissions effectivement en cours ;
 * - eLiasse : texte et amendement appelés ;
 * - l'agenda officiel : séances programmées, annulées ou reportées.
 * Un événement programmé n'est jamais présenté comme en cours sans confirmation.
 */
import type { Reunion } from './types';

export const DEROULEUR = 'https://www.assemblee-nationale.fr/local/derouleur/derouleur.json';
export const DEROULEUR_PAGE = 'https://www.assemblee-nationale.fr/dyn/seance-publique/derouleur';
export const PAGE_DIRECTS = 'https://videos.assemblee-nationale.fr/direct.php';

export type EtatSeance = 'en-cours' | 'suspendue' | 'programmee' | 'terminee' | 'annulee' | 'aucune' | 'non-confirmee';

export interface Ligne { id: string; ligne_type: string; ligne_libelle_1?: string; ligne_libelle_2?: string; ligne_video_highlighted?: string; texte_bibard?: string; ligne_duree?: string }
export interface Phase { phase_libelle?: string; phase_type?: string; ligne?: Ligne | Ligne[] }
export interface Derouleur { racine: { jaune: { id: string; jaune_date_time: string; extract_date_time: string }; contenu: { phase?: Phase | Phase[] } } }

export interface Retransmission { titre: string; url: string; seance: boolean }

export interface StatutSeance {
  etat: EtatSeance;
  titre: string;                 // phrase courte affichée en gros
  detail?: string;               // précision (heure de reprise, séance levée…)
  enDiscussion?: { texte: string; phase: string; ligne?: string; bibard?: string };
  prochaine?: { quand: string; programme: string[] };
  confirmations: string[];       // sources qui confirment le statut
  video: 'direct' | 'non-signalee' | 'inconnue';
  videoUrl?: string;
  majDerouleur?: string;         // heure de dernière mise à jour du dérouleur
}

const PHASES: Record<string, string> = {
  DG: 'Discussion générale', DA: 'Discussion des articles', EV: 'Explications de vote', VS: 'Vote solennel',
  QG: 'Questions au Gouvernement', QAG: 'Questions au Gouvernement', MR: 'Motion de rejet préalable', MOT: 'Motion',
};
const liste = <T,>(x: T | T[] | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const minutesDe = (h: string) => { const [a, b] = h.split('h'); return Number(a) * 60 + Number(b || 0); };
const minuscule = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/**
 * Lit la page des directs du portail vidéo. Pendant une retransmission, la page affiche le
 * lecteur du direct principal (titre « mediaTitle » et lien « direct.<identifiant> ») ; les autres
 * directs éventuels figurent dans le carrousel. Sans retransmission, ni lecteur ni lien.
 */
export function lireDirects(html: string): Retransmission[] {
  const out: Retransmission[] = [];
  const dec = (t: string) => t.replace(/&egrave;/g, 'è').replace(/&eacute;/g, 'é').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const ajouter = (titre: string, url: string) => {
    const u = url.startsWith('http') ? url.replace(/^http:/, 'https:') : 'https://videos.assemblee-nationale.fr/' + url.replace(/^\//, '');
    if (!out.some((x) => x.url === u)) out.push({ titre, url: u, seance: /s[ée]ance/i.test(titre) && !/commission/i.test(titre) });
  };
  const principal = html.match(/class="mediaTitle">([^<]+)</);
  const lien = html.match(/href="((?:https?:\/\/videos\.assemblee-nationale\.fr\/)?direct\.\d+_[0-9a-f]+)"/);
  if (principal && lien) ajouter(dec(principal[1]), lien[1]);
  const re = /aria-label="(?:Vidéo|Direct) : ([^"]+)"[\s\S]{0,2000}?href="([^"]*(?:direct|video)\.\d+[^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) ajouter(dec(m[1]), m[2]);
  return out;
}

export interface Entrees {
  maintenant: { date: string; minutes: number };
  seancesDuJour: Reunion[];          // séances de l'agenda aujourd'hui
  prochaineAgenda?: Reunion;          // prochaine séance de l'agenda
  derouleur: Derouleur | null;        // null : non joignable
  directs: Retransmission[] | null;   // null : portail vidéo non joignable
  eliasseEnCours?: string;            // texte dont l'examen est en cours selon eLiasse
}

export function statutSeance(x: Entrees): StatutSeance {
  const confirmations: string[] = [];
  const directSeance = x.directs?.find((d) => d.seance);
  const video: StatutSeance['video'] = x.directs == null ? 'inconnue' : directSeance ? 'direct' : 'non-signalee';
  if (directSeance) confirmations.push('retransmission officielle en cours');

  const seances = x.seancesDuJour.filter((e) => e.etat !== 'annulee');
  const annulees = x.seancesDuJour.filter((e) => e.etat === 'annulee');
  const commencee = seances.some((e) => minutesDe(e.heure) <= x.maintenant.minutes);
  const prochaineAgenda = x.prochaineAgenda ? { quand: `${x.prochaineAgenda.date === x.maintenant.date ? 'Aujourd’hui' : x.prochaineAgenda.date} à ${x.prochaineAgenda.heure}`, programme: x.prochaineAgenda.points?.length ? x.prochaineAgenda.points : [x.prochaineAgenda.objet] } : undefined;

  const base = { confirmations, video, videoUrl: directSeance?.url };

  // 1. Le dérouleur officiel est la source principale.
  const d = x.derouleur?.racine;
  if (d) {
    const phases = liste(d.contenu.phase);
    const lignes = phases.flatMap((p) => liste(p.ligne).map((l) => ({ ...l, phase: p })));
    const info = phases.filter((p) => p.phase_type === 'IS').flatMap((p) => liste(p.ligne));
    const prochaineLignes = info.filter((l) => /^NEXTSEANCE/.test(l.ligne_type)).map((l) => l.ligne_libelle_1 ?? '');
    const infoTexte = info.map((l) => l.ligne_libelle_1 ?? '').join(' ');
    const maj = new Date(d.jaune.extract_date_time);
    const majDerouleur = isNaN(maj.getTime()) ? undefined : maj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    const debut = new Date(d.jaune.jaune_date_time);
    const jourSeance = isNaN(debut.getTime()) ? '' : debut.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    const heureSeance = isNaN(debut.getTime()) ? '' : debut.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h').replace(/^0/, '');
    const surlignees = lignes.filter((l) => l.ligne_video_highlighted === 'true' && l.phase.phase_type !== 'IS');
    const enCoursLigne = surlignees.filter((l) => l.ligne_type !== 'LIBRE').pop() ?? surlignees.pop();
    const intertitre = surlignees.find((l) => l.ligne_type === 'LIBRE')?.ligne_libelle_1?.replace(/\s*:\s*$/, '');
    const programme = info.filter((l) => l.ligne_type === 'LIBRE').map((l) => l.ligne_libelle_1 ?? '').filter(Boolean);

    if (prochaineLignes.length) {
      // Le dérouleur annonce la prochaine séance : aucune séance ne se tient en ce moment.
      const quand = prochaineLignes.filter((l) => !/prochaine s[ée]ance/i.test(l)).join(' ');
      const quandLisible = quand ? quand.charAt(0).toUpperCase() + quand.slice(1).toLowerCase() : '';
      const prochaine = { quand: quandLisible || prochaineAgenda?.quand || '', programme: programme.length ? [programme.join(' ')] : prochaineAgenda?.programme ?? [] };
      confirmations.push('dérouleur de séance');
      if (/suspendu/i.test(infoTexte)) {
        return { ...base, etat: 'suspendue', titre: 'Séance suspendue', detail: reprise(infoTexte), prochaine, majDerouleur };
      }
      if (commencee) return { ...base, etat: 'terminee', titre: 'Séance levée', detail: 'La séance du jour est terminée.', prochaine, majDerouleur };
      if (annulees.length && !seances.length) return { ...base, etat: 'annulee', titre: 'Séance annulée', detail: 'La séance prévue aujourd’hui a été annulée.', prochaine, majDerouleur };
      return { ...base, etat: 'aucune', titre: 'Pas de séance en ce moment', prochaine, majDerouleur };
    }
    if (jourSeance && (jourSeance < x.maintenant.date || (jourSeance === x.maintenant.date && minutesDe(heureSeance) <= x.maintenant.minutes + 5))) {
      confirmations.push('dérouleur de séance');
      const phase = enCoursLigne?.phase ?? phases.find((p) => p.phase_type !== 'IS');
      const enDiscussion = phase ? { texte: minuscule(phase.phase_libelle ?? '').replace(/\s*\([^)]{2,8}\)$/, ''), phase: intertitre || PHASES[phase.phase_type ?? ''] || '', ligne: enCoursLigne?.ligne_libelle_1, bibard: enCoursLigne?.texte_bibard || undefined } : undefined;
      if (/suspendu/i.test(infoTexte)) return { ...base, etat: 'suspendue', titre: 'Séance suspendue', detail: reprise(infoTexte), enDiscussion, majDerouleur };
      if (x.eliasseEnCours) confirmations.push('eLiasse');
      return { ...base, etat: 'en-cours', titre: 'Séance en cours', detail: `Ouverte à ${heureSeance}`, enDiscussion, majDerouleur };
    }
    if (jourSeance) {
      confirmations.push('dérouleur de séance');
      return { ...base, etat: 'programmee', titre: jourSeance === x.maintenant.date ? `Séance à ${heureSeance}` : 'Pas de séance en ce moment',
        prochaine: { quand: `${jourSeance === x.maintenant.date ? 'Aujourd’hui' : jourSeance} à ${heureSeance}`, programme: prochaineAgenda?.programme ?? [] }, majDerouleur };
    }
  }

  // 2. Sans dérouleur : la retransmission ou eLiasse peuvent confirmer.
  if (directSeance) return { ...base, etat: 'en-cours', titre: 'Séance en cours', detail: directSeance.titre };
  if (annulees.length && !seances.length) return { ...base, etat: 'annulee', titre: 'Séance annulée', prochaine: prochaineAgenda };
  if (commencee) {
    // L'agenda prévoyait une séance, mais aucune source ne confirme qu'elle se tient.
    const e = [...seances].reverse().find((s) => minutesDe(s.heure) <= x.maintenant.minutes)!;
    return { ...base, etat: 'non-confirmee', titre: 'Statut non confirmé', detail: `Une séance était programmée à ${e.heure}. Aucune source officielle ne confirme pour l’instant qu’elle se tient.`, prochaine: prochaineAgenda };
  }
  if (seances.length) return { ...base, etat: 'programmee', titre: `Séance à ${seances[0].heure}`, prochaine: prochaineAgenda };
  return { ...base, etat: 'aucune', titre: 'Pas de séance en ce moment', prochaine: prochaineAgenda };
}

function reprise(t: string) {
  const m = t.match(/repri[a-z]*\D{0,20}(\d{1,2})\s*(?:heures?|h)\s*(\d{2})?/i);
  return m ? `Reprise annoncée à ${m[1]}h${m[2] ?? '00'}` : 'Heure de reprise non annoncée';
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set(['commission', 'pour', 'dans', 'avec', 'sur', 'des', 'les', 'charge', 'chargee']);
/** Retransmission en cours correspondant à une réunion (séance ou commission), s'il y en a une. */
export function directPour(estSeance: boolean, nomOrgane: string, directs: Retransmission[] | null): Retransmission | undefined {
  if (!directs) return undefined;
  if (estSeance) return directs.find((d) => d.seance);
  const mots = norm(nomOrgane).split(' ').filter((w) => w.length > 3 && !VIDES.has(w)).slice(0, 4);
  if (!mots.length) return undefined;
  return directs.find((d) => { const t = norm(d.titre.split(' : ')[0]); return mots.filter((w) => t.includes(w)).length / mots.length >= 0.6; });
}

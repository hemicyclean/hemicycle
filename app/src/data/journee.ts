/**
 * Une journée de séance publique : les textes inscrits dans leur ordre d'examen, avec pour chacun
 * un statut fiable. Ordre de priorité :
 * 1. le résultat officiel publié (décision de la lecture, motion de rejet, scrutin sur l'ensemble) ;
 * 2. le direct (texte en discussion, examen « Terminé » dans eLiasse, déroulé de la séance) ;
 * 3. sinon « à venir » ou « résultat non encore confirmé ». Aucun résultat n'est jamais supposé.
 */
import { useEffect, useMemo, useState } from 'react';
import { maintenantParis, useDirect, useStatutSeance, type Examen } from './direct';
import { normaliser, useData, useFichier } from './store';
import type { Journee, ResultatTexte } from './types';

export type StatutTexte = 'adopte' | 'rejete' | 'enCours' | 'interrompu' | 'retire' | 'nonExamine' | 'reporte' | 'nonConfirme' | 'aVenir';
/** Libellé, couleur et pictogramme de chaque statut, identiques dans toute l'appli. */
export const STATUTS_TEXTE: Record<StatutTexte, { libelle: string; couleur: string; picto: string }> = {
  adopte: { libelle: 'Adopté', couleur: '#1E8449', picto: '✓' },
  rejete: { libelle: 'Rejeté', couleur: '#C0392B', picto: '✕' },
  enCours: { libelle: 'En cours d’examen', couleur: '#E74C3C', picto: '●' },
  interrompu: { libelle: 'Examen interrompu', couleur: '#E67E22', picto: '❚❚' },
  retire: { libelle: 'Retiré de l’ordre du jour', couleur: '#6C7A89', picto: '⤺' },
  nonExamine: { libelle: 'Non examiné faute de temps', couleur: '#8E44AD', picto: '⌛' },
  reporte: { libelle: 'Reporté', couleur: '#2E86C1', picto: '↷' },
  nonConfirme: { libelle: 'Résultat non encore confirmé', couleur: '#B7950B', picto: '?' },
  aVenir: { libelle: 'À venir', couleur: '#5D6D7E', picto: '○' },
};

/** « 2 adoptés », « 1 en cours d’examen », « 3 non examinés faute de temps »… */
export function libelleCompte(k: StatutTexte, v: number) {
  const pl = v > 1;
  const L: Record<StatutTexte, string> = {
    adopte: pl ? 'adoptés' : 'adopté', rejete: pl ? 'rejetés' : 'rejeté', enCours: 'en cours d’examen', interrompu: pl ? 'examens interrompus' : 'examen interrompu', retire: pl ? 'retirés' : 'retiré',
    nonExamine: pl ? 'non examinés faute de temps' : 'non examiné faute de temps', reporte: pl ? 'reportés' : 'reporté', nonConfirme: pl ? 'résultats non encore confirmés' : 'résultat non encore confirmé', aVenir: 'à venir',
  };
  return `${v} ${L[k]}`;
}

export interface TexteDuJour {
  id: string; titre: string; projet: boolean; lecture: string; origineSenat: boolean;
  ordre: number; statut: StatutTexte; libelle: string; resultat?: ResultatTexte;
  /** Examen eLiasse correspondant (pour la synthèse des amendements). */
  examen?: Examen; resume?: string; enDirect: boolean;
  amendements?: { total: number; sorts: Record<string, number> };
  /** Groupe bénéficiaire de la journée réservée, le cas échéant. */
  niche?: string;
  /** Amendements restés sans sort quand la séance est passée au texte suivant (retrait déduit). */
  restants?: number;
}

const fr = (iso?: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '');

/** Nombre d'amendements encore sans sort dans le dérouleur officiel de chaque examen (eLiasse). */
function useRestants(uids: string[]) {
  const [restants, setRestants] = useState<Record<string, number>>({});
  const cle = uids.join('|');
  useEffect(() => {
    if (!uids.length) return;
    let vivant = true;
    const charger = () => Promise.all(uids.map((uid) => fetch(`https://eliasse.assemblee-nationale.fr/api-eliasse/examens/${encodeURIComponent(uid)}/derouleur`)
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((d: { places?: Place[] } | null) => [uid, d ? (d.places ?? []).flatMap((p) => p.amendements).filter((a) => !sortReel(a.sort)).length : -1] as const)))
      .then((l) => { if (vivant) setRestants(Object.fromEntries(l.filter(([, n]) => n >= 0))); });
    charger();
    const id = setInterval(charger, 120_000);
    return () => { vivant = false; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  return restants;
}

export function useJournee(date: string) {
  const { data } = useData();
  const direct = useDirect();
  const statutSeance = useStatutSeance();
  const n = maintenantParis();
  // Journées plus anciennes : archives de la collecte (memoire/journees/<date>.json).
  const archive = useFichier<Journee>(!date || data.journees?.some((x) => x.date === date) ? null : `memoire/journees/${date}.json`).donnees;
  const jour = data.journees?.find((x) => x.date === date) ?? archive ?? undefined;
  const uidsPasses = date === n.date && jour ? direct.examensSeance.filter((e) => (data.journees ?? []).some((x) => x.date === date && x.textes.some((t) => data.documents?.[e.texte.uid] === t.id || normaliser(t.titre).includes(normaliser(e.texte.libelle).slice(0, 40))))).map((e) => e.uid).sort() : [];
  const restants = useRestants(uidsPasses);
  return useMemo(() => {
    const j: Journee | undefined = jour;
    if (!j) return null;
    const aujourdhui = date === n.date;
    const examenDe = (id: string, titre: string) => direct.examensSeance.find((e) => data.documents?.[e.texte.uid] === id)
      ?? direct.examensSeance.find((e) => { const a = normaliser(e.texte.libelle), b = normaliser(titre); return a.length > 15 && (b.includes(a) || a.includes(b)); });
    const courant = aujourdhui && direct.seance ? j.textes.findIndex((t) => t.id === direct.seance!.dossier || normaliser(t.titre).includes(normaliser(direct.seance!.texteLibelle).slice(0, 40))) : -1;
    const examens = aujourdhui ? j.textes.map((t) => examenDe(t.id, t.titre)) : [];
    const seanceFinie = aujourdhui && statutSeance.etat === 'terminee' && !data.agenda.some((e) => e.organe === 'seance' && e.date === date && e.etat !== 'annulee' && Number(e.heure.split('h')[0]) * 60 + Number(e.heure.split('h')[1] || 0) > n.minutes);
    const textes: TexteDuJour[] = j.textes.map((t, i) => {
      const examen = examens[i];
      const resume = data.textes.find((x) => x.id === t.id)?.resume;
      let statut: StatutTexte;
      let resultatLive: ResultatTexte | undefined;
      if (t.resultat) statut = t.resultat.statut;
      else if (!aujourdhui) statut = date > n.date ? 'aVenir' : 'nonConfirme';
      else if (i === courant) statut = 'enCours';
      else if (examen?.statut === 'Terminé' || (courant >= 0 && i < courant)) {
        // La séance est passée à un texte suivant alors que des amendements restaient sans sort :
        // le texte a été retiré de l'ordre du jour (en journée réservée, par le groupe).
        const suivantCommence = (courant > i) || examens.slice(i + 1).some((e) => e?.statut === 'Terminé' || e?.statut === 'En cours');
        const tt = normaliser(t.titre).slice(0, 40);
        const motion = (data.scrutinsDirect ?? []).find((x) => x.date === date && /motion de rejet/i.test(x.objet) && normaliser(x.objet).includes(tt));
        if (motion?.resultat === 'Adopté') { statut = 'rejete'; resultatLive = { statut: 'rejete', date, detail: 'motion-rejet', scrutin: motion.numero, decompte: [motion.pour, motion.contre, motion.abstention] }; }
        else statut = suivantCommence && examen?.uid && (restants[examen.uid] ?? 0) > 0 ? 'retire' : 'nonConfirme';
      }
      else if (seanceFinie) statut = 'nonExamine';
      else statut = 'aVenir';
      const termineMainLevee = statut === 'nonConfirme' && aujourdhui;
      const libelle = termineMainLevee ? 'Examen terminé · résultat publié plus tard' : statut === 'adopte' ? (t.resultat?.definitif ? 'Adopté définitivement' : 'Adopté par l’Assemblée') : statut === 'interrompu' && t.resultat?.detail === '49-3' ? 'Interrompu : 49.3 engagé' : statut === 'retire' && j.reserveA ? 'Retiré par le groupe' : STATUTS_TEXTE[statut].libelle;
      const restantsT = examen?.uid ? restants[examen.uid] : t.resultat?.restants;
      const libelleR = statut === 'retire' ? (j.reserveA ? 'Retiré par le groupe' : 'Retiré de l’ordre du jour') : libelle;
      return { ...t, resultat: t.resultat ?? resultatLive, ordre: i + 1, statut, libelle: libelleR, examen, resume, enDirect: i === courant, restants: restantsT, niche: j.reserveA };
    });
    return { ...j, textes, aujourdhui, enDirect: courant >= 0 };
  }, [data, date, jour, direct.examensSeance, direct.seance, statutSeance.etat, n.date, n.minutes, restants]);
}

/** Ce qui s'est passé, pourquoi, et la suite du parcours du texte. */
export function expliquerTexte(t: TexteDuJour, date: string): { quoi: string; pourquoi: string; suite: string } {
  const r = t.resultat;
  const ppl = !t.projet;
  switch (t.statut) {
    case 'adopte': return {
      quoi: r?.detail === '49-3' ? `Le texte est considéré comme adopté sans vote (article 49.3), ${fr(r.date)}.` : `L’Assemblée a adopté le texte${t.lecture ? ` en ${t.lecture}` : ''}, ${fr(r?.date)}.`,
      pourquoi: r?.decompte ? `Une majorité de députés a voté pour : ${r.decompte[0]} pour, ${r.decompte[1]} contre, ${r.decompte[2]} abstentions (scrutin public n° ${r.scrutin}).` : 'Le vote sur l’ensemble a eu lieu à main levée : aucun décompte nominatif n’est publié dans ce cas.',
      suite: r?.definitif ? 'Le Parlement a définitivement adopté le texte. Le président de la République doit le promulguer dans les 15 jours, sauf saisine du Conseil constitutionnel.'
        : t.origineSenat ? 'Le texte avait déjà été adopté par le Sénat. S’il a été modifié, il y retourne pour une nouvelle lecture (la « navette ») ; une commission mixte paritaire peut être convoquée.'
        : 'Le texte est transmis au Sénat, qui l’examinera à son tour. Il n’est pas encore une loi : les deux assemblées doivent adopter le même texte.',
    };
    case 'rejete': return {
      quoi: r?.detail === 'motion-rejet' ? `L’Assemblée a adopté une motion de rejet préalable, ${fr(r.date)} : le texte est rejeté avant même l’examen des articles.` : `L’Assemblée a rejeté le texte${t.lecture ? ` en ${t.lecture}` : ''}, ${fr(r?.date)}.`,
      pourquoi: r?.decompte ? `Il n’a pas obtenu la majorité : ${r.decompte[0]} pour, ${r.decompte[1]} contre, ${r.decompte[2]} abstentions (scrutin public n° ${r.scrutin}).` : 'Le vote a eu lieu à main levée : aucun décompte nominatif n’est publié.',
      suite: ppl ? (t.origineSenat ? 'Le texte, adopté par le Sénat, n’est pas adopté par l’Assemblée. La navette peut reprendre si l’ordre du jour le permet, mais une proposition de loi rejetée s’arrête le plus souvent là.' : 'La proposition de loi n’est pas transmise au Sénat : son parcours s’arrête, sauf nouveau dépôt.')
        : 'Le projet de loi est transmis au Sénat dans sa version initiale : la navette continue.',
    };
    case 'enCours': return { quoi: 'Le texte est en discussion en ce moment dans l’hémicycle.', pourquoi: 'Les députés examinent ses articles et les amendements, puis voteront sur l’ensemble du texte.', suite: 'Le résultat s’affichera ici dès sa publication.' };
    case 'interrompu': if (r?.detail === '49-3') return {
      quoi: `Le Gouvernement a engagé sa responsabilité sur ce texte (article 49.3), ${fr(r.date)} : la discussion s’arrête sans vote.`,
      pourquoi: 'Faute de majorité assurée, le Gouvernement utilise le 49.3 pour faire adopter le texte sans vote des députés.',
      suite: 'Le texte sera considéré comme adopté si aucune motion de censure n’est votée dans les jours qui suivent ; si une motion est adoptée, le Gouvernement est renversé et le texte rejeté.',
    };
    return {
      quoi: `L’examen a commencé ${fr(r?.date)} mais n’a pas pu aller jusqu’au vote final${t.restants ? ` (${t.restants} amendement${t.restants > 1 ? 's' : ''} non examiné${t.restants > 1 ? 's' : ''})` : ''}.`,
      pourquoi: 'La séance s’est arrêtée avant la fin de la discussion (fin de la journée réservée à minuit, ou ordre du jour chargé).',
      suite: r?.suite ? `L’examen doit reprendre ${fr(r.suite)}.` : 'La discussion reprendra si le texte est de nouveau inscrit à l’ordre du jour.',
    };
    case 'retire': {
      const groupe = t.niche ? `le groupe ${t.niche.replace(/^groupe /i, '')}` : undefined;
      const officiel = r?.detail === 'officiel';
      return {
        quoi: officiel ? `Le texte a été retiré de l’ordre du jour${r?.date ? `, ${fr(r.date)}` : ''}.`
          : `L’examen a commencé, puis la séance est passée au texte suivant${t.restants ? ` alors que ${t.restants} amendement${t.restants > 1 ? 's restaient' : ' restait'} à examiner` : ' sans vote sur l’ensemble'} : le texte a été retiré${groupe ? ` par ${groupe}` : ''}.`,
        pourquoi: `${groupe ? `Lors d’une journée réservée, c’est ${groupe} qui fixe l’ordre du jour : il peut retirer un de ses textes en cours d’examen.` : 'Un texte peut être retiré de l’ordre du jour en cours de séance.'}${officiel ? '' : ' L’Assemblée ne publie pas ce retrait en direct : Hémicycle le déduit du déroulement de la séance (amendements restés sans sort, passage au texte suivant). Plus rarement, ce même déroulement correspond à une motion de rejet adoptée à main levée ; le statut sera corrigé automatiquement si c’est le cas, à la publication officielle.'}`,
        suite: 'Le texte n’est ni adopté ni rejeté : il reste déposé et peut être inscrit de nouveau plus tard.',
      };
    }
    case 'reporte': return { quoi: 'L’examen du texte a été reporté.', pourquoi: 'Il n’a pas été examiné à la date prévue.', suite: r?.suite ? `Il est de nouveau inscrit ${fr(r.suite)}.` : 'Une nouvelle date doit être fixée par la Conférence des présidents.' };
    case 'nonExamine': return r?.fin === 'niche' || t.niche ? {
      quoi: 'Le texte n’a pas été examiné : le temps réservé à la niche parlementaire est terminé.',
      pourquoi: 'Une journée réservée s’arrête à minuit. Les textes sont appelés dans l’ordre : les débats sur les précédents ont occupé tout le temps disponible.',
      suite: 'Aucune reprise de l’examen n’est annoncée pour l’instant. Le texte n’est pas abandonné pour autant : le groupe peut l’inscrire lors d’une prochaine journée réservée.',
    } : {
      quoi: 'Le texte n’a pas été appelé en séance ce jour-là.',
      pourquoi: 'Les textes inscrits sont examinés dans l’ordre ; la séance s’est terminée avant d’arriver à celui-ci.',
      suite: 'Il reste en attente : il peut être réinscrit lors d’une prochaine séance.',
    };
    case 'nonConfirme': return {
      quoi: t.examen?.statut === 'Terminé' ? 'L’examen du texte est terminé dans l’hémicycle.' : date < maintenantParis().date ? 'Aucun résultat officiel n’est encore publié pour ce texte.' : 'La séance est passée à la suite de l’ordre du jour.',
      pourquoi: 'Aucun scrutin public n’a eu lieu sur l’ensemble du texte : le vote s’est fait à main levée. Son résultat n’est publié par l’Assemblée qu’avec la mise à jour du dossier, en général le lendemain ; aucune source officielle ne le donne en direct. Hémicycle ne l’affiche qu’une fois publié.',
      suite: 'Le statut sera mis à jour automatiquement dès la publication officielle.',
    };
    default: return { quoi: `Le texte est inscrit ${fr(date)}.`, pourquoi: 'Les textes sont examinés dans l’ordre de l’ordre du jour.', suite: 'Son statut s’actualisera pendant la séance.' };
  }
}

/* ---------- Amendements d'un examen (eLiasse) ---------- */
export interface AmdtExamen { uid: string; numero: string; sort: string | null; article: string; auteur: string }
export const SORTS_ELIASSE: [string, string, string][] = [
  ['Adopté', 'Adoptés', '#1E8449'], ['Rejeté', 'Rejetés', '#C0392B'], ['Tombé', 'Tombés', '#E67E22'], ['Non soutenu', 'Non soutenus', '#95A5A6'], ['Retiré', 'Retirés', '#7F8C8D'],
];
/** eLiasse écrit « Aucun » pour un amendement pas encore examiné. */
export const sortReel = (s?: string | null) => (!s || /^aucun$/i.test(s.trim()) ? null : s);
type Place = { libelle: string; amendements: { uid: string; numero: string; sort: string | null; auteur?: { libelle: string } }[] };

/** Tous les amendements d'un examen de séance, avec leur sort, d'après eLiasse (mis à jour en direct). */
export function useAmendementsExamen(uid: string | undefined) {
  const [etat, setEtat] = useState<{ liste: AmdtExamen[]; chargement: boolean; erreur: boolean }>({ liste: [], chargement: !!uid, erreur: false });
  useEffect(() => {
    if (!uid) return;
    let vivant = true;
    const charger = () => fetch(`https://eliasse.assemblee-nationale.fr/api-eliasse/examens/${encodeURIComponent(uid)}/derouleur`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { places?: Place[] }) => {
        if (!vivant) return;
        const liste = (d.places ?? []).flatMap((p) => p.amendements.map((a) => ({ uid: a.uid, numero: a.numero, sort: sortReel(a.sort), article: p.libelle, auteur: a.auteur?.libelle ?? '' })));
        setEtat({ liste, chargement: false, erreur: false });
      })
      .catch(() => vivant && setEtat((s) => ({ ...s, chargement: false, erreur: true })));
    charger();
    const id = setInterval(charger, 60_000);
    return () => { vivant = false; clearInterval(id); };
  }, [uid]);
  const synthese = useMemo(() => {
    const par = (s: string) => etat.liste.filter((a) => a.sort === s).length;
    const examines = etat.liste.filter((a) => a.sort).length;
    return { total: etat.liste.length, examines, restants: etat.liste.length - examines, par: Object.fromEntries(SORTS_ELIASSE.map(([s]) => [s, par(s)])) as Record<string, number> };
  }, [etat.liste]);
  return { ...etat, synthese };
}

/** Phrases de contexte établies à partir de l'ordre du jour officiel (sans interprétation). */
export function contexteJournee(j: { reserveA?: string; textes: { origineSenat: boolean }[] }) {
  const groupe = j.reserveA?.replace(/^groupe /i, '');
  const nb = j.textes.length;
  const senat = j.textes.filter((t) => t.origineSenat).length;
  if (!groupe) return null;
  return [
    ['Qu’est-ce qu’une niche parlementaire ?', 'Un jour de séance réservé à un groupe d’opposition ou minoritaire : c’est lui, et non le Gouvernement, qui choisit les textes débattus. La Constitution (article 48) en garantit au moins un par mois ; en pratique, chaque groupe concerné en obtient un par session, si bien qu’il y en a souvent un chaque jeudi.'],
    [`Pourquoi le groupe ${groupe} ?`, 'Les groupes d’opposition et minoritaires ont chacun leur journée, à tour de rôle ; la Conférence des présidents en fixe la date.'],
    ['Quels textes ?', `${nb} texte${nb > 1 ? 's' : ''} inscrit${nb > 1 ? 's' : ''}, examiné${nb > 1 ? 's' : ''} dans l’ordre${senat ? `, dont ${senat} déjà adopté${senat > 1 ? 's' : ''} par le Sénat (une adoption conforme les rendrait définitifs)` : ''}.`],
    ['L’enjeu de la journée', 'La séance s’arrête à minuit : les derniers textes de la liste risquent de ne pas être examinés. Les débats sont souvent resserrés et certains amendements retirés pour gagner du temps.'],
  ] as [string, string][];
}


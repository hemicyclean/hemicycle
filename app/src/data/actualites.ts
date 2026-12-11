/**
 * Actualités : un événement par journée de séance (niche, motions de censure, budget, séance),
 * conservé par la collecte (memoire/actualites.json) pour être retrouvé après coup.
 */
import { useMemo } from 'react';
import { useAlertes } from './alertes';
import { useData, useFichier } from './store';
import type { Journee, Reunion } from './types';

export interface Fait { id: string; date: string; heure?: string; type: '493' | 'depot' | 'vote' | 'annonce'; titre: string; lien: string }
export interface Evenement {
  date: string; type: 'niche' | 'censure' | 'budget' | 'seance' | '493'; titre: string; phrase: string;
  /** Faits marquants du jour : 49.3, motion de censure déposée, résultat d'une motion. */
  faits?: Fait[];
  reserveA?: string; nbTextes: number; compte: Record<string, number>;
  amendements?: { examines: number; adoptes: number }; verifie?: boolean;
}

const NOMBRES = ['', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq'];
/** Même règle que la collecte (collecte/corriger.mjs, evenement) pour les jours pas encore archivés. */
export function evenementDe(j: Journee, agenda: Reunion[], scrutins: { date: string; objet: string; resultat: string; decompte?: number[] }[] = []): Evenement {
  const jour = agenda.filter((e) => e.organe === 'seance' && e.date === j.date && e.etat !== 'annulee');
  const points = jour.flatMap((e) => (e.points?.length ? e.points : [e.objet]));
  const motions = points.filter((p) => /motions? de censure/i.test(p));
  const disc = motions.filter((p) => !/^vote/i.test(p)); const nb = disc.length ? disc.reduce((n, p) => n + (/deux motions/i.test(p) ? 2 : /trois motions/i.test(p) ? 3 : 1), 0) : motions.length;
  const compte: Record<string, number> = {};
  for (const t of j.textes) { const s = t.resultat?.statut ?? 'enAttente'; compte[s] = (compte[s] ?? 0) + 1; }
  const budget = j.textes.find((t) => /loi de finances|financement de la s[ée]curit[ée] sociale/i.test(t.titre));
  const g = j.reserveA?.replace(/^groupe /i, '');
  const n = j.textes.length; const s = n > 1 ? 's' : '';
  if (g) return { date: j.date, type: 'niche', titre: `Niche parlementaire · ${g}`, phrase: `Journée réservée au groupe ${g} : ${n} texte${s} inscrit${s}.`, reserveA: j.reserveA, nbTextes: n, compte };
  const votes = scrutins.filter((x) => x.date === j.date && /motion de censure/i.test(x.objet));
  const bilan = votes.length ? ` ${votes.length > 1 ? 'Toutes deux' : 'Elle'} ${votes.every((x) => /rejet/i.test(x.resultat)) ? (votes.length > 1 ? 'ont été rejetées' : 'a été rejetée') : 'ont été votées'} : ${votes.map((x) => `${x.decompte?.[0] ?? '?'} voix pour`).join(' et ')} (majorité absolue requise).` : '';
  if (nb) return { date: j.date, type: 'censure', titre: `${NOMBRES[nb] ?? nb} motion${nb > 1 ? 's' : ''} de censure`, nbTextes: n, compte,
    phrase: bilan ? `Après le recours au 49.3, les députés ont examiné ${nb > 1 ? `${(NOMBRES[nb] ?? String(nb)).toLowerCase()} motions` : 'une motion'} de censure.${bilan}` : /49[, ]*al(?:inéa|\.)? ?3|49\.3/i.test(motions.join(' ')) ? `Après le recours au 49.3${budget ? ` sur ${/s[ée]curit[ée] sociale/i.test(budget.titre) ? 'le budget de la Sécurité sociale' : 'le budget de l’État'}` : ''}, les députés examinent ${nb > 1 ? `${(NOMBRES[nb] ?? String(nb)).toLowerCase()} motions` : 'une motion'} de censure.` : 'Les députés examinent une motion de censure contre le Gouvernement.' };
  if (budget) return { date: j.date, type: 'budget', titre: /s[ée]curit[ée] sociale/i.test(budget.titre) ? 'Projet de loi de financement de la sécurité sociale' : 'Projet de loi de finances', phrase: `${n} texte${s} à l’ordre du jour, dont le budget.`, nbTextes: n, compte };
  return { date: j.date, type: 'seance', titre: 'Séance publique', phrase: `${n} texte${s} à l’ordre du jour.`, nbTextes: n, compte };
}

const court = (t: string) => t.replace(/^Projet de loi de financement de la s[ée]curit[ée] sociale pour (\d{4}).*$/i, 'le budget de la Sécurité sociale $1').replace(/^Projet de loi de finances pour (\d{4}).*$/i, 'le budget de l’État $1');
/** Faits marquants tirés du fil officiel (actes du dossier, scrutins). */
export function faitsDuFil(fil: { id: string; date: string; heure: string; titre: string; lien: string; texte?: string }[]): Fait[] {
  const out: Fait[] = [];
  for (const f of fil) {
    const m493 = f.titre.match(/^49\.3\s*:\s*le Gouvernement engage sa responsabilit[ée] sur le texte\s*:\s*(.+)$/i);
    if (m493) { out.push({ id: f.id, date: f.date, heure: f.heure, type: '493', titre: `49.3 sur ${court(m493[1])}`, lien: f.texte ? `/texte/${f.texte}` : f.lien }); continue; }
    const dep = f.titre.match(/^Motion de censure déposée\s*:\s*(.+)$/i);
    if (dep) { out.push({ id: f.id, date: f.date, heure: f.heure, type: 'depot', titre: `Motion de censure déposée contre ${court(dep[1])}`, lien: f.texte ? `/texte/${f.texte}` : f.lien }); continue; }
    const vote = f.titre.match(/^Motion de censure (rejetée|adoptée) \((\d+) pour/i);
    if (vote) out.push({ id: f.id, date: f.date, heure: f.heure, type: 'vote', titre: `Motion de censure ${vote[1]} : ${vote[2]} voix pour (majorité absolue requise)`, lien: f.lien });
  }
  return out;
}

/** Tous les événements connus : archives + journées récentes et à venir, sans doublon. */
export function useActualites() {
  const { data } = useData();
  const f = useFichier<{ evenements: Evenement[] }>('memoire/actualites.json');
  const alertes = useAlertes();
  return useMemo(() => {
    const parDate = new Map<string, Evenement>();
    for (const e of f.donnees?.evenements ?? []) parDate.set(e.date, { ...e });
    for (const j of data.journees ?? []) if (!parDate.has(j.date) || j.date >= data.aujourdhui) parDate.set(j.date, { ...evenementDe(j, data.agenda, data.scrutins), verifie: j.verifie ?? parDate.get(j.date)?.verifie, faits: parDate.get(j.date)?.faits });
    // Faits marquants : fil officiel + alertes en direct (49.3 annoncé par le dérouleur…).
    const faits = [...faitsDuFil(data.fil ?? []), ...alertes.filter((a) => a.id.startsWith('493')).map((a): Fait => ({ id: a.id, date: a.date, type: '493', titre: `${a.titre}. ${a.texte}`, lien: a.lien }))];
    for (const ft of faits) {
      const e = parDate.get(ft.date) ?? { date: ft.date, type: 'seance' as const, titre: 'Séance publique', phrase: '', nbTextes: 0, compte: {} };
      const deja = e.faits ?? [];
      e.faits = [...deja.filter((x) => x.id !== ft.id), ft].sort((a, b) => (a.type === '493' ? -1 : b.type === '493' ? 1 : 0));
      parDate.set(ft.date, e);
    }
    // Le fait le plus marquant donne son titre à la journée.
    for (const e of parDate.values()) {
      const f493 = e.faits?.find((x) => x.type === '493');
      if (f493 && e.type !== 'censure') { e.type = '493'; e.titre = f493.titre.replace(/^49\.3 sur /, '49.3 sur '); if (!e.phrase) e.phrase = 'Le Gouvernement engage sa responsabilité : le texte sera adopté sans vote, sauf si une motion de censure est votée.'; }
    }
    // Motion de censure annoncée par le dérouleur pour une prochaine séance (pas encore dans l'ordre du jour publié).
    const annonce = alertes.find((a) => a.id.startsWith('493-annonce'));
    const jourMotion = annonce?.lien.match(/\/journee\/(\d{4}-\d\d-\d\d)/)?.[1];
    if (annonce && jourMotion && jourMotion > data.aujourdhui && !parDate.has(jourMotion)) {
      parDate.set(jourMotion, { date: jourMotion, type: 'censure', titre: 'Motion de censure', phrase: `Déposée après le 49.3 du ${new Date(data.aujourdhui + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}. ${annonce.texte}`, nbTextes: 0, compte: {} });
    }
    return { evenements: [...parDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1)), chargement: f.chargement };
  }, [data, f.donnees, f.chargement, alertes]);
}

/**
 * Actualités : un événement par journée de séance (niche, motions de censure, budget, séance),
 * conservé par la collecte (memoire/actualites.json) pour être retrouvé après coup.
 */
import { useMemo } from 'react';
import { useData, useFichier } from './store';
import type { Journee, Reunion } from './types';

export interface Evenement {
  date: string; type: 'niche' | 'censure' | 'budget' | 'seance'; titre: string; phrase: string;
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
  const bilan = votes.length ? ` ${votes.length > 1 ? 'Toutes deux' : 'Elle'} ${votes.every((x) => /rejet/i.test(x.resultat)) ? (votes.length > 1 ? 'ont été rejetées' : 'a été rejetée') : 'ont été votées'} : ${votes.map((x) => `${x.decompte?.[0] ?? '?'} voix pour`).join(' et ')} (289 requises).` : '';
  if (nb) return { date: j.date, type: 'censure', titre: `${NOMBRES[nb] ?? nb} motion${nb > 1 ? 's' : ''} de censure`, nbTextes: n, compte,
    phrase: bilan ? `Après le recours au 49.3, les députés ont examiné ${nb > 1 ? `${(NOMBRES[nb] ?? String(nb)).toLowerCase()} motions` : 'une motion'} de censure.${bilan}` : /49[, ]*al(?:inéa|\.)? ?3|49\.3/i.test(motions.join(' ')) ? `Après le recours au 49.3${budget ? ` sur ${/s[ée]curit[ée] sociale/i.test(budget.titre) ? 'le budget de la Sécurité sociale' : 'le budget de l’État'}` : ''}, les députés examinent ${nb > 1 ? `${(NOMBRES[nb] ?? String(nb)).toLowerCase()} motions` : 'une motion'} de censure.` : 'Les députés examinent une motion de censure contre le Gouvernement.' };
  if (budget) return { date: j.date, type: 'budget', titre: /s[ée]curit[ée] sociale/i.test(budget.titre) ? 'Budget de la Sécurité sociale' : 'Budget de l’État', phrase: `${n} texte${s} à l’ordre du jour, dont le budget.`, nbTextes: n, compte };
  return { date: j.date, type: 'seance', titre: 'Séance publique', phrase: `${n} texte${s} à l’ordre du jour.`, nbTextes: n, compte };
}

/** Tous les événements connus : archives + journées récentes et à venir, sans doublon. */
export function useActualites() {
  const { data } = useData();
  const f = useFichier<{ evenements: Evenement[] }>('memoire/actualites.json');
  return useMemo(() => {
    const parDate = new Map<string, Evenement>();
    for (const e of f.donnees?.evenements ?? []) parDate.set(e.date, e);
    for (const j of data.journees ?? []) if (!parDate.has(j.date) || j.date >= data.aujourdhui) parDate.set(j.date, { ...evenementDe(j, data.agenda, data.scrutins), verifie: j.verifie ?? parDate.get(j.date)?.verifie });
    return { evenements: [...parDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1)), chargement: f.chargement };
  }, [data, f.donnees, f.chargement]);
}

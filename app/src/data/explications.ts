/** Décryptages générés par l'IA à partir des données officielles (fichier explications.json). */
import { useFichier } from './store';

export interface Explication {
  genre: string; titre: string; express: string;
  sections: { titre: string; texte: string }[];
  incertitudes: string[]; aRelire: boolean; sources: string[];
  modele: string; genereLe: string;
}
interface Fichier { actif: boolean; majLe: string; entrees: Record<string, Explication> }

/** `cle` : « reunion:<uid> », « texte:<id> » ou « evt:<id du fil> ». */
export function useExplication(cle: string | null) {
  const { donnees, chargement } = useFichier<Fichier>('explications.json');
  return { explication: cle ? donnees?.entrees?.[cle] ?? null : null, actif: !!donnees?.actif, chargement };
}

export const SIGNALER = (titre: string, contexte: string) =>
  `https://github.com/hemicyclean/hemicycle/issues/new?${new URLSearchParams({ title: `Information à vérifier : ${titre}`.slice(0, 120), body: `Élément concerné : ${contexte}\n\nCe qui semble inexact ou incertain :\n` }).toString()}`;

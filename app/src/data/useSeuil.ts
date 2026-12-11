import { seuilCensure } from './seuil';
import { useData } from './store';

/** Seuil de la motion de censure selon le nombre de députés en exercice (voir seuil.ts). */
export function useSeuilCensure(): number {
  const { data } = useData();
  return seuilCensure(data.deputes.length || 577);
}

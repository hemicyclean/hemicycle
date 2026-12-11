/**
 * Recherche d'Hémicycle côté appli : comprend la demande (moteur.ts), télécharge à la demande
 * les index nécessaires (archives, questions, scrutins) puis applique les critères.
 */
import { useEffect, useMemo, useState } from 'react';
import { comprendre, executer, positionsGroupe, votesDepute, type Comprehension, type Couverture, type Criteres, type Element, type Resultats, type Sources } from './moteur';
import { chargerFichier, useData, useFichier } from './store';

const fichierDe = (b: string): string | null => {
  if (b === 'dossiers') return '@index/dossiers.json';
  if (b === 'amendements') return 'index/amendements-adoptes.json';
  const [k, v] = b.split(':');
  if (k === 'questions') return `@index/questions/${v}.json`;
  if (k === 'scrutins') return v === '17' ? 'scrutins.json' : `@index/${v}/scrutins.json`;
  if (k === 'votes') return `votes/${v}.json`;
  if (k === 'groupe') return `groupes/${v}.json`;
  return null;
};

export interface Filtres { cible?: Criteres['cible']; statut?: Criteres['statut'] | 'tous'; leg?: number }

export function useRecherche(requete: string, filtres: Filtres) {
  const { data, profil } = useData();
  const communes = useFichier<Record<string, string[]>>('@index/communes.json').donnees;
  const collaborateurs = useFichier<{ parDepute: Record<string, string[]> }>('@index/collaborateurs.json').donnees;
  const couverture = useFichier<Couverture>('@index/couverture.json').donnees;

  const comp: Comprehension = useMemo(() => {
    const c = comprendre(requete, { data, profil: profil ? { type: profil.type, deputes: profil.deputes } : null, communes, collaborateurs });
    // Filtres choisis à l'écran : ils priment sur ce qui a été compris.
    const cr = { ...c.criteres };
    if (filtres.cible) cr.cible = filtres.cible;
    if (filtres.statut) cr.statut = filtres.statut === 'tous' ? undefined : filtres.statut;
    if (filtres.leg) cr.legislatures = [filtres.leg];
    if (!filtres.cible && !filtres.statut && !filtres.leg) return c;
    const besoins = new Set<string>();
    const legs = cr.legislatures ?? [14, 15, 16, 17];
    if (cr.cible === 'textes' || cr.cible === 'tout') besoins.add('dossiers');
    if (cr.cible === 'questions' || cr.cible === 'tout') legs.forEach((l) => besoins.add(`questions:${l}`));
    if (cr.cible === 'scrutins' || cr.cible === 'tout') legs.forEach((l) => besoins.add(`scrutins:${l}`));
    if (cr.cible === 'amendements') besoins.add(cr.deputes.length ? 'amendements-deputes' : 'amendements');
    return { ...c, intention: { type: 'recherche' }, criteres: cr, besoins: [...besoins] };
  }, [requete, data, profil, communes, collaborateurs, filtres.cible, filtres.statut, filtres.leg]);

  // Téléchargement des index nécessaires (une fois par session pour chacun).
  const [charges, setCharges] = useState<Record<string, unknown>>({});
  const [enCours, setEnCours] = useState(false);
  const cleBesoins = comp.besoins.join('|') + '|' + comp.criteres.deputes.join(',');
  useEffect(() => {
    let vivant = true;
    const manquants = comp.besoins.filter((b) => !(b in charges));
    const deps = comp.besoins.includes('amendements-deputes') ? comp.criteres.deputes.filter((id) => !(`amdt:${id}` in charges)) : [];
    if (!manquants.length && !deps.length) return;
    setEnCours(true);
    Promise.all([
      ...manquants.filter((b) => b !== 'amendements-deputes').map((b) => chargerFichier(fichierDe(b)!).then((v) => [b, v] as const).catch(() => [b, null] as const)),
      ...deps.map((id) => chargerFichier(`amendements/${id}.json`).then((v) => [`amdt:${id}`, v] as const).catch(() => [`amdt:${id}`, null] as const)),
    ]).then((l) => { if (vivant) { setCharges((x) => ({ ...x, ...Object.fromEntries(l), 'amendements-deputes': true })); setEnCours(false); } });
    return () => { vivant = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleBesoins]);

  const pret = comp.besoins.every((b) => b in charges);
  const resultats: Resultats | null = useMemo(() => {
    if (comp.intention.type !== 'recherche' || !requete.trim()) return null;
    const src: Sources = { questions: {}, scrutins: {} };
    for (const b of comp.besoins) {
      const v = charges[b] as never;
      const [k, n] = b.split(':');
      if (k === 'dossiers') src.dossiers = v;
      else if (k === 'amendements') src.amendements = v;
      else if (k === 'questions') src.questions![Number(n)] = v;
      else if (k === 'scrutins') src.scrutins![Number(n)] = v;
    }
    if (comp.besoins.includes('amendements-deputes')) {
      src.amendementsDeputes = {};
      for (const id of comp.criteres.deputes) {
        const f = charges[`amdt:${id}`] as { auteur?: unknown[][]; colonnes?: string[]; titres?: Record<string, string> } | null | undefined;
        src.amendementsDeputes[id] = f ? { lignes: f.auteur ?? [], colonnes: f.colonnes, titres: f.titres } : null;
      }
    }
    return executer(comp, src, data);
  }, [comp, charges, data, requete]);

  // Votes d'un député (législature en cours).
  const votes: Element[] | null = useMemo(() => {
    const i = comp.intention;
    if (i.type !== 'votes-depute') return null;
    const sc = charges['scrutins:17'] as { lignes: never[] } | undefined;
    const vo = charges[`votes:${i.depute.id}`] as { votes?: string } | undefined;
    if (!sc || !vo) return null;
    return votesDepute(sc, vo.votes ?? '', i.position, i.nature, comp.criteres.periode);
  }, [comp, charges]);

  const positions = useMemo(() => {
    const i = comp.intention;
    if (i.type !== 'groupe' || !i.positions) return null;
    const sc = charges['scrutins:17'] as { lignes: never[] } | undefined;
    const g = charges[`groupe:${i.groupe}`] as { positions: string; decomptes: never[] } | undefined;
    if (!sc || !g) return null;
    const cr = { ...comp.criteres, mots: comp.criteres.mots.filter((w) => !/^(position|positions|groupe|pense|soutien|oppose)/.test(w)) };
    return positionsGroupe(sc, g, { position: i.position, nature: i.nature, criteres: cr }).sort((a, b) => b.score - a.score || ((a.date ?? '') < (b.date ?? '') ? 1 : -1));
  }, [comp, charges]);

  return { comp, resultats, votes, positions, chargement: enCours || !pret, couverture };
}

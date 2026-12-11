/**
 * Alertes info : les événements parlementaires majeurs, détectés dès qu'une source officielle
 * les publie, et affichés en bandeau sur tous les écrans.
 * - Le dérouleur officiel de la séance (actualisé en continu par l'Assemblée, lu toutes les
 *   minutes par l'appli) : engagement de la responsabilité du Gouvernement (49.3), motions.
 * - Les scrutins publics (motions de censure : résultat), le fil et l'ordre du jour publiés.
 */
import { useMemo } from 'react';
import { maintenantParis, useDirect, useScrutinsRecents } from './direct';
import { useData } from './store';
import { titreCourt } from './titres';
import { useAlertesVeille, useEngagementsVeille } from './veille';
import { useSeuilCensure } from './useSeuil';
import type { EngagementOfficiel } from './engagements';
import { lireAnnonces, nomTexteVise, type AnnonceMotions } from './annonces';
import { jourEnClair, lienAnnonce } from './dossiersActu';

export interface Alerte { id: string; titre: string; texte: string; lien: string; date: string; gravite: 'majeure' | 'importante'; source?: string; detecteLe?: string }

const liste = <T,>(x: T | T[] | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const RE_493 = /49,?\s?(alin[ée]a|al\.)?\s?3|49\.3|engag\w* (la |sa )?responsabilit/i;
const veilleDe = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10); };

export function useAlertes(): Alerte[] {
  const { data } = useData();
  const d = useDirect();
  const n = maintenantParis();
  const recents = useScrutinsRecents();
  const veille = useAlertesVeille();
  const seuil = useSeuilCensure();
  const engagements = useEngagementsVeille();
  return useMemo(() => {
    // 0. Serveur de veille (sources officielles lues chaque minute) : prioritaire, car il garde
    // l'heure de première détection et la source exacte.
    const out: Alerte[] = veille.filter((a) => a.date >= veilleDe(n.date) && !/^censure-annonce-/.test(a.id))
      .map((a) => { const x = a as { annonce?: AnnonceMotions; engagement?: EngagementOfficiel }; const an = x.annonce ?? (x.engagement?.examen ? { ...x.engagement, date: x.engagement.examen.date, objet: x.engagement.intitule } as unknown as AnnonceMotions : undefined); return an ? { ...a, lien: lienAnnonce(an, data.textes) } : a; });
    const recent = (date: string) => date === n.date || date === veilleDe(n.date);

    // 1. Dérouleur officiel : le Gouvernement engage sa responsabilité (49.3).
    const r = d.derouleur?.racine;
    if (r && String(r.jaune?.jaune_date_time ?? '').slice(0, 10) === n.date) {
      for (const p of liste(r.contenu?.phase)) {
        const textes = [p.phase_libelle ?? '', ...liste(p.ligne).flatMap((l) => [l.ligne_libelle_1 ?? '', l.ligne_libelle_2 ?? ''])];
        if (textes.some((t) => RE_493.test(t)) && !/motions? de censure/i.test(p.phase_libelle ?? '')) {
          const sur = titreCourt((p.phase_libelle ?? '').toLowerCase()).titre;
          out.push({ id: `493-${n.date}-${sur}`, gravite: 'majeure', date: n.date, titre: '49.3 : le Gouvernement engage sa responsabilité', texte: `Sur ${sur.charAt(0).toLowerCase() + sur.slice(1)}. Le texte sera adopté sans vote, sauf si une motion de censure est votée dans les jours qui viennent.`, lien: '/comprendre/49-3' });
        }
      }
    }
    // 1 bis. Annonce de la prochaine séance : motions de censure inscrites, une alerte par recours au 49.3
    // (même identifiant que le serveur de veille, pour ne pas les afficher deux fois).
    // Une annonce déjà confirmée par l'actualité officielle (dépôts publiés) n'est pas répétée.
    for (const a of lireAnnonces(d.derouleur).filter((x) => !engagements.some((e) => e.texte === x.texte && e.examen?.date === x.date))) {
      const nom = nomTexteVise(a);
      const nb = a.nombre > 1 ? `${['', 'une', 'deux', 'trois', 'quatre', 'cinq'][a.nombre] ?? a.nombre} motions de censure` : 'une motion de censure';
      out.push({ id: `annonce-${a.cle}`, gravite: a.article === '49-3' ? 'majeure' : 'importante', date: a.date, lien: lienAnnonce(a, data.textes), source: 'Dérouleur officiel : annonce de la prochaine séance',
        titre: `${nom ?? '49.3'} : ${nb} annoncée${a.nombre > 1 ? 's' : ''} pour ${jourEnClair(a.date, n.date)}`,
        texte: `${a.article === '49-3' ? `Le Gouvernement a engagé sa responsabilité (49.3)${a.objet ? ` sur ${a.objet.replace(/ du (projet de loi[^,]*?) pour \d{4}$/, ' du texte')}` : ''}. ` : ''}Examen annoncé${a.heure ? ` à la séance de ${a.heure}` : ''}, à confirmer par l’ordre du jour officiel. Il faut ${seuil} voix pour renverser le Gouvernement.` });
    }
    // 2. Fil publié (données ouvertes) : 49.3 et motions de censure récents.
    for (const f of data.fil ?? []) {
      if (!recent(f.date)) continue;
      if (/^49\.3/.test(f.titre)) out.push({ id: `493-${f.date}-${f.texte ?? f.id}`, gravite: 'majeure', date: f.date, titre: '49.3 : le Gouvernement engage sa responsabilité', texte: f.titre.replace(/^49\.3\s*[:·-]?\s*/, ''), lien: f.texte ? `/texte/${f.texte}` : '/comprendre/49-3' });
    }
    // 3. Motions de censure : résultat des votes.
    const vus = new Set<number>();
    for (const x of recents) {
      if (!x.numero || vus.has(x.numero) || !recent(x.date) || !/motion de censure/i.test(x.objet)) continue;
      vus.add(x.numero);
      const auteur = x.objet.match(/par (.+?)(?: et \d+ (?:autres )?députés)?\.?$/i)?.[1] ?? '';
      const adoptee = /adopt/i.test(x.resultat);
      out.push({ id: `censure-${x.numero}`, gravite: adoptee ? 'majeure' : 'importante', date: x.date, lien: `/scrutin/${x.numero}`,
        titre: adoptee ? 'Motion de censure adoptée : le Gouvernement est renversé' : 'Motion de censure rejetée',
        texte: `${auteur ? `Motion de ${auteur} : ` : ''}${x.pour} voix pour, ${adoptee ? 'plus que' : 'moins que'} les ${seuil} nécessaires.` });
    }
    // 4. Motions de censure inscrites à l'ordre du jour (aujourd'hui ou demain).
    const demain = (() => { const [y, m, dd] = n.date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd + 1)).toISOString().slice(0, 10); })();
    for (const e of data.agenda) {
      if (e.organe !== 'seance' || e.etat === 'annulee' || (e.date !== n.date && e.date !== demain)) continue;
      const p = (e.points?.length ? e.points : [e.objet]).find((x) => /motions? de censure/i.test(x) && !/^vote|proposition de loi/i.test(x));
      if (p && !out.some((a) => a.id.startsWith('censure-') && a.date === e.date)) out.push({ id: `motions-${e.date}`, gravite: 'importante', date: e.date, lien: `/journee/${e.date}`,
        titre: `${titreCourt(p).titre} ${e.date === n.date ? 'aujourd’hui' : 'demain'}`, texte: `Discussion à la séance de ${e.heure}, puis vote. Il faut ${seuil} voix pour renverser le Gouvernement.` });
    }
    // Une alerte par événement, la plus grave d'abord.
    const uniques = new Map<string, Alerte>();
    for (const a of out) if (!uniques.has(a.id)) uniques.set(a.id, a);
    return [...uniques.values()].sort((a, b) => (a.gravite === b.gravite ? (a.date < b.date ? 1 : -1) : a.gravite === 'majeure' ? -1 : 1));
  }, [d.derouleur, data, n.date, recents, veille, engagements, seuil]);
}

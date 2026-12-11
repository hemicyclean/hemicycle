import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { lireListeScrutins, PAGE_SCRUTINS, type ScrutinLive } from './scrutinsLive';
import { DEROULEUR, lireDirects, PAGE_DIRECTS, statutSeance, type Derouleur, type Retransmission, type StatutSeance } from './seance';
import { minutes as minutesDe, useData } from './store';

/**
 * Le direct de l'Assemblée, interrogé depuis le téléphone toutes les 30 secondes
 * auprès d'eLiasse, l'outil officiel qui suit en temps réel les amendements discutés
 * en séance et en commission. Aucun serveur intermédiaire.
 */
const API = 'https://eliasse.assemblee-nationale.fr/api-eliasse';
export const VIDEO_DIRECT = 'https://videos.assemblee-nationale.fr/direct.php';
const SEANCE = 'PO838901'; // organe « Séance » d'eLiasse (17e législature)
const INTERVALLE = 30_000;

export type Examen = { uid: string; organeRef: string; statut: string; texte: { uid: string; libelle: string; bibard: string } };
type Prochain = { uidOrgane: string; uidTexte: string; uidExamen: string; uidAmendement: string | null };
type Stat = { nombreAmendementsTotal: number; nombreAmendementsExamines: number; nombreAmendementsRestants: number };
type Amendement = { uid: string; numero: string; sort: string | null; division: { titre: string | null } | null; auteur: { libelle: string } | null };

export interface EnDirect {
  organe: string;            // 'seance' ou uid de la commission
  examenEnCours: boolean;    // l'examen de ce texte n'est pas terminé
  texteLibelle: string;
  texteNumero: string;
  /** Identifiant eLiasse de l'examen (liste des amendements et de leur sort). */
  examen: string;
  dossier?: string;          // identifiant du dossier dans les données Hémicycle
  amendement?: { uid: string; numero: string; article: string; auteur: string; sort: string | null };
  examines: number; total: number;
}

export interface Direct {
  seance: EnDirect | null;
  commissions: EnDirect[];
  majA: Date | null;
  erreur: string | null;
  /** Dérouleur officiel de la séance (null : non joignable). */
  derouleur: Derouleur | null;
  /** Retransmissions en cours sur le portail vidéo (null : non joignable). */
  directs: Retransmission[] | null;
  /** Examens de séance connus d'eLiasse (statut « En cours » ou « Terminé »). */
  examensSeance: Examen[];
  /** Scrutins publics lus en direct sur la page officielle des scrutins. */
  scrutinsLive: ScrutinLive[];
  chargement: boolean;
  actualiser: () => void;
}

async function json<T>(chemin: string, signal: AbortSignal): Promise<T> {
  const r = await fetch(`${API}/${chemin}`, { headers: { Accept: 'application/json' }, signal });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json() as Promise<T>;
}

function useDirectSource(): Direct {
  const { data } = useData();
  const [etat, setEtat] = useState<Omit<Direct, 'actualiser'>>({ seance: null, commissions: [], majA: null, erreur: null, chargement: true, derouleur: null, directs: null, examensSeance: [], scrutinsLive: [] });
  const docs = useRef(data.documents ?? {});
  docs.current = data.documents ?? {};
  const organes = useRef(data.organes);
  const dernierScrutins = useRef(0);
  organes.current = data.organes;

  const charger = useCallback(async (signal: AbortSignal) => {
    // Dérouleur et page des directs : indépendants d'eLiasse, chacun peut échouer seul.
    const [der, dir, scr] = await Promise.all([
      fetch(DEROULEUR + '?t=' + Date.now(), { signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(PAGE_DIRECTS, { signal }).then((r) => (r.ok ? r.text() : null)).then((h) => (h == null ? null : lireDirects(h))).catch(() => null),
      // Page des scrutins : au plus une fois par minute (elle est plus lourde).
      Date.now() - dernierScrutins.current < 55_000 ? Promise.resolve(null) : (dernierScrutins.current = Date.now(), fetch(PAGE_SCRUTINS, { signal }).then((r) => (r.ok ? r.text() : null)).then((h) => (h == null ? null : lireListeScrutins(h))).catch(() => null)),
    ]);
    setEtat((s) => ({ ...s, derouleur: der as Derouleur | null, directs: dir, scrutinsLive: scr ?? s.scrutinsLive }));
    try {
      const [examens, prochains] = await Promise.all([json<Examen[]>('examens', signal), json<Prochain[]>('prochainadiscuter', signal)]);
      const parUid = new Map(examens.map((e) => [e.uid, e]));
      const lire = async (p: Prochain): Promise<EnDirect | null> => {
        const ex = parUid.get(p.uidExamen);
        if (!ex) return null;
        const [stat, voisins] = await Promise.all([
          json<Stat>(`examens/${encodeURIComponent(p.uidExamen)}/statistiques`, signal).catch(() => null),
          p.uidAmendement
            ? json<Amendement[]>(`textes/${encodeURIComponent(p.uidTexte)}/examens/${encodeURIComponent(p.uidExamen)}/amendements/${encodeURIComponent(p.uidAmendement)}/with_neighbors`, signal).catch(() => [])
            : Promise.resolve([] as Amendement[]),
        ]);
        const a = voisins.find((x) => x.uid === p.uidAmendement);
        return {
          organe: p.uidOrgane === SEANCE ? 'seance' : p.uidOrgane,
          examenEnCours: ex.statut !== 'Terminé',
          texteLibelle: ex.texte.libelle,
          texteNumero: ex.texte.bibard,
          examen: ex.uid,
          dossier: docs.current[ex.texte.uid],
          amendement: a ? { uid: a.uid, numero: a.numero, article: a.division?.titre ?? '', auteur: a.auteur?.libelle ?? '', sort: a.sort && !/^aucun$/i.test(a.sort) ? a.sort : null } : undefined,
          examines: stat?.nombreAmendementsExamines ?? 0,
          total: stat?.nombreAmendementsTotal ?? 0,
        };
      };
      const tous = (await Promise.all(prochains.map(lire))).filter((x): x is EnDirect => !!x);
      setEtat((prec) => ({ ...prec,
        seance: tous.find((x) => x.organe === 'seance') ?? null,
        commissions: tous.filter((x) => x.organe !== 'seance' && x.examenEnCours),
        examensSeance: examens.filter((e) => e.organeRef === SEANCE),
        majA: new Date(), erreur: null, chargement: false,
      }));
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setEtat((s) => ({ ...s, erreur: 'Direct indisponible pour le moment.', chargement: false }));
    }
  }, []);

  const [tick, setTick] = useState(0);
  const actualiser = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let ctrl = new AbortController();
    charger(ctrl.signal);
    const id = setInterval(() => { if (AppState.currentState === 'active') { ctrl.abort(); ctrl = new AbortController(); charger(ctrl.signal); } }, INTERVALLE);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { ctrl.abort(); ctrl = new AbortController(); charger(ctrl.signal); } });
    return () => { clearInterval(id); sub.remove(); ctrl.abort(); };
  }, [charger, tick]);

  return { ...etat, actualiser };
}

const DirectContext = createContext<Direct | null>(null);
/** Un seul interrogateur d'eLiasse pour toute l'appli. */
export function DirectProvider({ children }: { children: ReactNode }) {
  return createElement(DirectContext.Provider, { value: useDirectSource() }, children);
}
export function useDirect(): Direct {
  const d = useContext(DirectContext);
  if (!d) throw new Error('useDirect doit être utilisé dans DirectProvider');
  return d;
}

/** Heure de Paris, au moment présent (horloge du téléphone). */
export function maintenantParis() {
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).reduce<Record<string, string>>((o, x) => ({ ...o, [x.type]: x.value }), {});
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), heure: `${Number(p.hour)}h${p.minute}` };
}

/** Statut de la séance publique, croisé entre dérouleur, portail vidéo, eLiasse et agenda. */
export function useStatutSeance(): StatutSeance {
  const { data } = useData();
  const d = useDirect();
  const n = maintenantParis();
  const seancesDuJour = data.agenda.filter((e) => e.organe === 'seance' && e.date === n.date);
  const prochaineAgenda = data.agenda.find((e) => e.organe === 'seance' && e.etat !== 'annulee' && (e.date > n.date || (e.date === n.date && minutesDe(e.heure) > n.minutes)));
  return statutSeance({ maintenant: n, seancesDuJour, prochaineAgenda, derouleur: d.derouleur, directs: d.directs, eliasseEnCours: d.seance?.examenEnCours ? d.seance.texteLibelle : undefined });
}

/** Scrutins récents, toutes sources : direct officiel (le plus rapide), collecte, données ouvertes. */
export function useScrutinsRecents(): ScrutinLive[] {
  const { data } = useData();
  const d = useDirect();
  const vus = new Map<number, ScrutinLive>();
  for (const x of d.scrutinsLive) vus.set(x.numero, x);
  for (const x of data.scrutinsDirect ?? []) if (!vus.has(x.numero)) vus.set(x.numero, x);
  for (const x of data.scrutins) if (x.numero && !vus.has(x.numero)) vus.set(x.numero, { numero: x.numero, date: x.date, objet: x.objet, resultat: x.resultat, pour: x.decompte?.[0] ?? 0, contre: x.decompte?.[1] ?? 0, abstention: x.decompte?.[2] ?? 0 });
  return [...vus.values()].sort((a, b) => b.numero - a.numero);
}

import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useRef, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEMO } from './demo';
import type { Donnees } from './types';

/**
 * Source des données. Aujourd'hui : les données de démonstration intégrées.
 * Étape 2 : si EXPO_PUBLIC_DATA_URL est défini, l'appli télécharge le fichier JSON
 * produit par la collecte automatique (même format que `Donnees`).
 */
const DATA_URL = process.env.EXPO_PUBLIC_DATA_URL ?? 'https://raw.githubusercontent.com/hemicyclean/hemicycle/donnees/hemicycle.json';

/** Éléments suivis. `organes` contient les commissions et « seance » pour la séance publique. */
export type Suivis = { textes: string[]; organes: string[]; deputes: string[]; groupes: string[]; sujets: string[] };
type Listes = keyof Suivis;
/** Préférences de notification par élément suivi (clé « type:id »). */
export type PrefNotif = { veille: boolean; direct: boolean; votes: boolean };
const SUIVIS_DEFAUT: Suivis = { textes: [], organes: [], deputes: [], groupes: [], sujets: [] };
const CLE_VUS = 'hemicycle.vus.v1';
const CLE_NOTIFS = 'hemicycle.notifs.v1';
/** Adresse d'un autre fichier publié avec les données (scrutins.json, votes/…, ics/…). */
export const fichierDonnees = (nom: string) => nom.startsWith('@index/') ? `${INDEX_URL}${nom.slice(7)}` : DATA_URL.replace(/hemicycle\.json(\?.*)?$/, nom);
/** Index de recherche et archives (législatures XIV à XVII), publiés chaque nuit dans une branche à part. */
const INDEX_URL = process.env.EXPO_PUBLIC_INDEX_URL ?? 'https://raw.githubusercontent.com/hemicyclean/hemicycle/index/';
const RAFRAICHIR = 5 * 60_000;
const CLE = 'hemicycle.suivis.v1';
const CLE_PROFIL = 'hemicycle.profil.v1';
/** Profils enregistrés : chacun garde ses députés, ses suivis et ses alertes. */
const CLE_PROFILS = 'hemicycle.profils.v2';
interface Espace { deputes: string[]; suivis: Suivis; notifs: Record<string, PrefNotif>; prefs?: Record<string, unknown>; infos?: { prenom?: string; codePostal?: string; interets?: string[] } }
interface Profils { actif: TypeProfil | null; espaces: Partial<Record<TypeProfil, Espace>> }

/** Profil choisi par l'utilisateur. Aucune vérification : toutes ces données sont publiques. */
export type TypeProfil = 'citoyen' | 'collaborateur' | 'depute';
export interface Profil {
  type: TypeProfil; deputes: string[];
  /** Prénom affiché dans l'accueil (citoyen, collaborateur). */
  prenom?: string;
  /** Code postal (facultatif) : sert seulement à proposer le député de la circonscription. */
  codePostal?: string;
  /** Centres d'intérêt du citoyen (clés de THEMES_INTERET). */
  interets?: string[];
}

interface Ctx {
  data: Donnees;
  chargement: boolean;
  erreur: string | null;
  suivis: Suivis;
  suit: (k: Listes, id: string) => boolean;
  basculer: (k: Listes, id: string) => void;
  /** Dernière consultation de chaque élément suivi (clé « type:id » → ISO). */
  vus: Record<string, string>;
  marquerVu: (cle: string) => void;
  notifs: Record<string, PrefNotif>;
  reglerNotif: (cle: string, p: PrefNotif) => void;
  /** Heure du dernier téléchargement réussi des données. */
  chargeA: Date | null;
  actualiserDonnees: () => void;
  profil: Profil | null;
  profilCharge: boolean;
  enregistrerProfil: (p: Profil | null) => void;
  /** Profils déjà enregistrés sur ce téléphone (pour passer de l'un à l'autre). */
  profilsEnregistres: { type: TypeProfil; deputes: string[]; nbSuivis: number }[];
  changerProfil: (t: TypeProfil) => void;
  /** Réglages d'affichage propres au profil actif (filtres de l'agenda…). */
  prefs: Record<string, unknown>;
  reglerPref: (cle: string, v: unknown) => void;
}

const DataContext = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Donnees>(DEMO);
  const [chargement, setChargement] = useState(!!DATA_URL);
  const [erreur, setErreur] = useState<string | null>(null);
  const [suivis, setSuivis] = useState<Suivis>(SUIVIS_DEFAUT);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [profilCharge, setProfilCharge] = useState(false);
  const [profils, setProfils] = useState<Profils>({ actif: null, espaces: {} });
  const prefs = useMemo(() => profils.espaces[profils.actif ?? 'citoyen']?.prefs ?? {}, [profils]);
  const [vus, setVus] = useState<Record<string, string>>({});
  const [notifs, setNotifs] = useState<Record<string, PrefNotif>>({});
  const [chargeA, setChargeA] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);
  const actualiserDonnees = useCallback(() => setTick((t) => t + 1), []);

  const profilsRef = useRef<Profils>({ actif: null, espaces: {} });
  const ecrire = (ps: Profils) => { profilsRef.current = ps; setProfils(ps); AsyncStorage.setItem(CLE_PROFILS, JSON.stringify(ps)).catch(() => {}); };
  const appliquer = (ps: Profils) => {
    profilsRef.current = ps;
    setProfils(ps);
    const e = ps.actif ? ps.espaces[ps.actif] : undefined;
    setProfil(ps.actif ? { type: ps.actif, deputes: e?.deputes ?? [], ...(e?.infos ?? {}) } : null);
    setSuivis({ ...SUIVIS_DEFAUT, ...(e?.suivis ?? {}) });
    setNotifs(e?.notifs ?? {});
  };
  /** Modifie l'espace du profil actif (sans profil : espace « citoyen » provisoire) et l'enregistre. */
  const modifierEspace = useCallback((f: (e: Espace) => Espace) => {
    const ps = profilsRef.current;
    const t = ps.actif ?? 'citoyen';
    ecrire({ ...ps, espaces: { ...ps.espaces, [t]: f(ps.espaces[t] ?? { deputes: [], suivis: SUIVIS_DEFAUT, notifs: {} }) } });
  }, []);

  // Les données officielles sont retéléchargées toutes les 5 minutes et au retour dans l'appli.
  useEffect(() => {
    const id = setInterval(() => { if (AppState.currentState === 'active') setTick((t) => t + 1); }, RAFRAICHIR);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setTick((t) => t + 1); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  useEffect(() => {
    if (!tick || !DATA_URL) return;
    fetch(DATA_URL + (DATA_URL.includes('?') ? '&' : '?') + 't=' + Date.now())
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((d: Donnees) => { setData(d); setChargeA(new Date()); setErreur(null); })
      .catch(() => {});
  }, [tick]);

  useEffect(() => {
    AsyncStorage.getItem(CLE_VUS).then((v) => { if (v) setVus(JSON.parse(v)); }).catch(() => {});
    // Profils par type. L'ancien format (un seul profil, suivis communs) est repris dans le profil actif.
    (async () => {
      try {
        const v2 = await AsyncStorage.getItem(CLE_PROFILS);
        let ps: Profils;
        if (v2) ps = JSON.parse(v2);
        else {
          const [p, sv, nt] = await Promise.all([AsyncStorage.getItem(CLE_PROFIL), AsyncStorage.getItem(CLE), AsyncStorage.getItem(CLE_NOTIFS)]);
          const ancien: Profil | null = p ? JSON.parse(p) : null;
          ps = { actif: ancien?.type ?? null, espaces: {} };
          if (ancien || sv) ps.espaces[ancien?.type ?? 'citoyen'] = { deputes: ancien?.deputes ?? [], suivis: { ...SUIVIS_DEFAUT, ...(sv ? JSON.parse(sv) : {}) }, notifs: nt ? JSON.parse(nt) : {} };
          await AsyncStorage.setItem(CLE_PROFILS, JSON.stringify(ps));
        }
        appliquer(ps);
      } catch { /* stockage indisponible : appli sans profil */ }
      setProfilCharge(true);
    })();
    if (!DATA_URL) return;
    fetch(DATA_URL)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((d: Donnees) => { setData(d); setChargeA(new Date()); })
      .catch(() => setErreur('Données en ligne indisponibles : affichage des données de démonstration.'))
      .finally(() => setChargement(false));
  }, []);

  const suit = useCallback((k: Listes, id: string) => (suivis[k] ?? []).includes(id), [suivis]);
  const marquerVu = useCallback((cle: string) => {
    setVus((v) => { const n = { ...v, [cle]: new Date().toISOString() }; AsyncStorage.setItem(CLE_VUS, JSON.stringify(n)).catch(() => {}); return n; });
  }, []);
  const reglerNotif = useCallback((cle: string, p: PrefNotif) => {
    setNotifs((v) => ({ ...v, [cle]: p }));
    modifierEspace((e) => ({ ...e, notifs: { ...e.notifs, [cle]: p } }));
  }, [modifierEspace]);
  const basculer = useCallback((k: Listes, id: string) => {
    const t = profilsRef.current.actif ?? 'citoyen';
    const s = { ...SUIVIS_DEFAUT, ...(profilsRef.current.espaces[t]?.suivis ?? {}) };
    const cur = s[k] ?? [];
    const l = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    // Un nouvel élément suivi part de maintenant : ses « nouveautés » commencent à zéro.
    if (!cur.includes(id)) marquerVu(`${k}:${id}`);
    const n = { ...s, [k]: l };
    setSuivis(n);
    modifierEspace((e) => ({ ...e, suivis: n }));
  }, [marquerVu, modifierEspace]);

  // Chaque profil (citoyen, collaborateur, député) a ses propres suivis. Enregistrer un profil
  // l'active ; un collaborateur ou un député suit automatiquement ses députés et leurs commissions.
  const enregistrerProfil = useCallback((p: Profil | null) => {
    {
      const ps = profilsRef.current;
      let n: Profils;
      if (!p) {
        const espaces = { ...ps.espaces }; if (ps.actif) delete espaces[ps.actif];
        n = { actif: null, espaces };
      } else {
        const avant = ps.espaces[p.type] ?? { deputes: [], suivis: SUIVIS_DEFAUT, notifs: {} };
        // Suivis automatiques, fondés sur les fonctions officielles : commission de chaque député,
        // séance publique, textes dont il est l'auteur. Tout reste modifiable ensuite.
        const coms = p.deputes.map((id) => data.deputes.find((d) => d.id === id)?.commission).filter((x): x is string => !!x);
        const ses = data.textes.filter((t) => t.origine?.auteurs.some((a) => p.deputes.includes(a))).map((t) => t.id);
        const pro = p.type !== 'citoyen' && p.deputes.length;
        const suivisP = p.deputes.length ? { ...avant.suivis,
          deputes: [...new Set([...avant.suivis.deputes, ...p.deputes])],
          organes: [...new Set([...avant.suivis.organes, ...coms, ...(pro ? ['seance'] : [])])],
          textes: [...new Set([...avant.suivis.textes, ...(pro ? ses : [])])],
        } : avant.suivis;
        const infos = { prenom: p.prenom?.trim() || undefined, codePostal: p.codePostal?.trim() || undefined, interets: p.interets?.length ? p.interets : undefined };
        n = { actif: p.type, espaces: { ...ps.espaces, [p.type]: { ...avant, deputes: p.deputes, suivis: suivisP, infos } } };
      }
      ecrire(n);
      appliquer(n);
    }
  }, [data.deputes]);
  const changerProfil = useCallback((t: TypeProfil) => {
    const n = { ...profilsRef.current, actif: t }; ecrire(n); appliquer(n);
  }, []);
  const reglerPref = useCallback((cle: string, v: unknown) => modifierEspace((e) => ({ ...e, prefs: { ...(e.prefs ?? {}), [cle]: v } })), [modifierEspace]);
  const profilsEnregistres = useMemo(() => (Object.entries(profils.espaces) as [TypeProfil, Espace][])
    .map(([type, e]) => ({ type, deputes: e.deputes, nbSuivis: Object.values(e.suivis).reduce((n, l) => n + l.length, 0) })), [profils]);

  const value = useMemo(() => ({ data, chargement, erreur, suivis, suit, basculer, profil, profilCharge, enregistrerProfil, profilsEnregistres, changerProfil, prefs, reglerPref, vus, marquerVu, notifs, reglerNotif, chargeA, actualiserDonnees }),
    [data, chargement, erreur, suivis, suit, basculer, profil, profilCharge, enregistrerProfil, profilsEnregistres, changerProfil, prefs, reglerPref, vus, marquerVu, notifs, reglerNotif, chargeA, actualiserDonnees]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const c = useContext(DataContext);
  if (!c) throw new Error('useData doit être utilisé dans DataProvider');
  return c;
}

/* ---------- Petites aides de lecture ---------- */
const JOURS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const versDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const isoDate = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
export const ajouterJours = (s: string, n: number) => { const x = versDate(s); x.setDate(x.getDate() + n); return isoDate(x); };
export const jourCourt = (x: Date) => JOURS[x.getDay()];
export function formatJour(s: string, aujourdhui: string) {
  if (s === aujourdhui) return 'Aujourd’hui';
  if (s === ajouterJours(aujourdhui, -1)) return 'Hier';
  const x = versDate(s);
  return `${JOURS[x.getDay()]} ${x.getDate()} ${MOIS[x.getMonth()]}`;
}
export const minutes = (h: string) => { const [a, b] = h.split('h'); return Number(a) * 60 + Number(b || 0); };

/** Recherche sans accents ni majuscules. */
export const normaliser = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const dateLongue = (iso: string) => (iso ? versDate(iso.slice(0, 10)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Télécharge (une fois par session) un fichier publié avec les données. */
const cacheFichiers = new Map<string, Promise<unknown>>();
export function chargerFichier<T>(nom: string): Promise<T> {
  if (!cacheFichiers.has(nom)) {
    const p = fetch(fichierDonnees(nom)).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    p.catch(() => cacheFichiers.delete(nom));
    cacheFichiers.set(nom, p);
  }
  return cacheFichiers.get(nom) as Promise<T>;
}
export function useFichier<T>(nom: string | null): { donnees: T | null; erreur: boolean; chargement: boolean } {
  const [etat, setEtat] = useState<{ donnees: T | null; erreur: boolean; chargement: boolean }>({ donnees: null, erreur: false, chargement: !!nom });
  useEffect(() => {
    if (!nom) return;
    let vivant = true;
    setEtat({ donnees: null, erreur: false, chargement: true });
    chargerFichier<T>(nom).then((d) => vivant && setEtat({ donnees: d, erreur: false, chargement: false })).catch(() => vivant && setEtat({ donnees: null, erreur: true, chargement: false }));
    return () => { vivant = false; };
  }, [nom]);
  return etat;
}

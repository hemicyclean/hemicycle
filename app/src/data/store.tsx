import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
export const fichierDonnees = (nom: string) => DATA_URL.replace(/hemicycle\.json(\?.*)?$/, nom);
const RAFRAICHIR = 5 * 60_000;
const CLE = 'hemicycle.suivis.v1';
const CLE_PROFIL = 'hemicycle.profil.v1';

/** Profil choisi par l'utilisateur. Aucune vérification : toutes ces données sont publiques. */
export type TypeProfil = 'citoyen' | 'collaborateur' | 'depute';
export interface Profil { type: TypeProfil; deputes: string[] }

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
}

const DataContext = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Donnees>(DEMO);
  const [chargement, setChargement] = useState(!!DATA_URL);
  const [erreur, setErreur] = useState<string | null>(null);
  const [suivis, setSuivis] = useState<Suivis>(SUIVIS_DEFAUT);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [profilCharge, setProfilCharge] = useState(false);
  const [vus, setVus] = useState<Record<string, string>>({});
  const [notifs, setNotifs] = useState<Record<string, PrefNotif>>({});
  const [chargeA, setChargeA] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);
  const actualiserDonnees = useCallback(() => setTick((t) => t + 1), []);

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
    AsyncStorage.getItem(CLE_NOTIFS).then((v) => { if (v) setNotifs(JSON.parse(v)); }).catch(() => {});
    AsyncStorage.getItem(CLE_PROFIL).then((v) => { if (v) setProfil(JSON.parse(v)); }).catch(() => {}).finally(() => setProfilCharge(true));
    AsyncStorage.getItem(CLE).then((v) => { if (v) setSuivis({ ...SUIVIS_DEFAUT, ...JSON.parse(v) }); }).catch(() => {});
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
    setNotifs((v) => { const n = { ...v, [cle]: p }; AsyncStorage.setItem(CLE_NOTIFS, JSON.stringify(n)).catch(() => {}); return n; });
  }, []);
  const basculer = useCallback((k: Listes, id: string) => {
    setSuivis((s) => {
      const cur = s[k] ?? [];
      const l = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      // Un nouvel élément suivi part de maintenant : ses « nouveautés » commencent à zéro.
      if (!cur.includes(id)) marquerVu(`${k}:${id}`);
      const n = { ...s, [k]: l };
      AsyncStorage.setItem(CLE, JSON.stringify(n)).catch(() => {});
      return n;
    });
  }, [marquerVu]);

  // Choisir un profil collaborateur ou député fait suivre automatiquement les députés et leurs commissions.
  const enregistrerProfil = useCallback((p: Profil | null) => {
    setProfil(p);
    if (!p) { AsyncStorage.removeItem(CLE_PROFIL).catch(() => {}); return; }
    AsyncStorage.setItem(CLE_PROFIL, JSON.stringify(p)).catch(() => {});
    if (p.deputes.length) {
      setSuivis((s) => {
        const coms = p.deputes.map((id) => data.deputes.find((d) => d.id === id)?.commission).filter((x): x is string => !!x);
        const n = { ...s, deputes: [...new Set([...s.deputes, ...p.deputes])], organes: [...new Set([...s.organes, ...coms])] };
        AsyncStorage.setItem(CLE, JSON.stringify(n)).catch(() => {});
        return n;
      });
    }
  }, [data.deputes]);

  const value = useMemo(() => ({ data, chargement, erreur, suivis, suit, basculer, profil, profilCharge, enregistrerProfil, vus, marquerVu, notifs, reglerNotif, chargeA, actualiserDonnees }),
    [data, chargement, erreur, suivis, suit, basculer, profil, profilCharge, enregistrerProfil, vus, marquerVu, notifs, reglerNotif, chargeA, actualiserDonnees]);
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

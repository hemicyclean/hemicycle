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

type Suivis = { textes: string[]; organes: string[]; deputes: string[] };
const SUIVIS_DEFAUT: Suivis = { textes: ['loyers', 'plf'], organes: ['fin'], deputes: ['cm'] };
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
  suit: (k: keyof Suivis, id: string) => boolean;
  basculer: (k: keyof Suivis, id: string) => void;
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

  useEffect(() => {
    AsyncStorage.getItem(CLE_PROFIL).then((v) => { if (v) setProfil(JSON.parse(v)); }).catch(() => {}).finally(() => setProfilCharge(true));
    AsyncStorage.getItem(CLE).then((v) => { if (v) setSuivis({ ...SUIVIS_DEFAUT, ...JSON.parse(v) }); }).catch(() => {});
    if (!DATA_URL) return;
    fetch(DATA_URL)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((d: Donnees) => setData(d))
      .catch(() => setErreur('Données en ligne indisponibles : affichage des données de démonstration.'))
      .finally(() => setChargement(false));
  }, []);

  const suit = useCallback((k: keyof Suivis, id: string) => suivis[k].includes(id), [suivis]);
  const basculer = useCallback((k: keyof Suivis, id: string) => {
    setSuivis((s) => {
      const l = s[k].includes(id) ? s[k].filter((x) => x !== id) : [...s[k], id];
      const n = { ...s, [k]: l };
      AsyncStorage.setItem(CLE, JSON.stringify(n)).catch(() => {});
      return n;
    });
  }, []);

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

  const value = useMemo(() => ({ data, chargement, erreur, suivis, suit, basculer, profil, profilCharge, enregistrerProfil }), [data, chargement, erreur, suivis, suit, basculer, profil, profilCharge, enregistrerProfil]);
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

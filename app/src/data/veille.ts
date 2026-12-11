/**
 * Alertes du serveur de veille d'Hémicycle (dossier veille/) : il lit les sources officielles
 * chaque minute, même quand personne n'a l'appli ouverte, et garde l'heure de première détection.
 * Son adresse est publiée dans config/veille.json une fois le serveur déployé.
 */
import { useEffect, useState } from 'react';

const CONFIG = process.env.EXPO_PUBLIC_VEILLE_CONFIG ?? 'https://raw.githubusercontent.com/hemicyclean/hemicycle/main/config/veille.json';

export interface AlerteVeille { id: string; titre: string; texte: string; lien: string; date: string; gravite: 'majeure' | 'importante'; source?: string; detecteLe?: string }

let adresse: Promise<string | null> | null = null;
function adresseVeille() {
  if (!adresse) {
    adresse = fetch(CONFIG, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => (j?.url ? String(j.url).replace(/\/$/, '') : null)).catch(() => null);
    adresse.then((u) => { if (!u) setTimeout(() => { adresse = null; }, 5 * 60_000); });
  }
  return adresse;
}

let cache: AlerteVeille[] = [];
const abonnes = new Set<(a: AlerteVeille[]) => void>();
let minuterie: ReturnType<typeof setInterval> | null = null;
async function rafraichir() {
  const url = await adresseVeille();
  if (!url) return;
  try {
    const r = await fetch(`${url}/alertes`, { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    if (Array.isArray(j?.alertes)) { cache = j.alertes; abonnes.forEach((f) => f(cache)); }
  } catch { /* hors ligne : on garde les dernières alertes connues */ }
}

/** Alertes détectées par le serveur de veille, relues toutes les 30 secondes. */
export function useAlertesVeille(): AlerteVeille[] {
  const [a, setA] = useState(cache);
  useEffect(() => {
    abonnes.add(setA);
    if (!minuterie) { rafraichir(); minuterie = setInterval(rafraichir, 30_000); }
    return () => { abonnes.delete(setA); if (!abonnes.size && minuterie) { clearInterval(minuterie); minuterie = null; } };
  }, []);
  return a;
}

/** Engagements de responsabilité et dépôts de motions lus par le serveur dans les actualités officielles. */
/** Heure de la dernière synchronisation de l'appli avec le serveur de veille. */
export let derniereSynchro: Date | null = null;
let engagementsCache: import('./engagements').EngagementOfficiel[] = [];
const abonnesE = new Set<(e: typeof engagementsCache) => void>();
let minuterieE: ReturnType<typeof setInterval> | null = null;
async function rafraichirEngagements() {
  const url = await adresseVeille();
  if (!url) return;
  try {
    const r = await fetch(`${url}/engagements`, { cache: 'no-store' });
    const j = r.ok ? await r.json() : null;
    if (Array.isArray(j?.engagements)) { engagementsCache = j.engagements; derniereSynchro = new Date(); abonnesE.forEach((f) => f(engagementsCache)); }
  } catch { /* hors ligne */ }
}
export function useEngagementsVeille() {
  const [e, setE] = useState(engagementsCache);
  useEffect(() => {
    abonnesE.add(setE);
    if (!minuterieE) { rafraichirEngagements(); minuterieE = setInterval(rafraichirEngagements, 60_000); }
    return () => { abonnesE.delete(setE); if (!abonnesE.size && minuterieE) { clearInterval(minuterieE); minuterieE = null; } };
  }, []);
  return e;
}

/**
 * Réponses rédigées par l'IA, à partir des vraies données parlementaires.
 * Le téléphone n'a pas la clé de l'API : il interroge le serveur d'Hémicycle (dossier ia/),
 * dont l'adresse est publiée dans config/ia.json une fois le serveur déployé.
 */
import { useEffect, useState } from 'react';

const CONFIG = process.env.EXPO_PUBLIC_IA_CONFIG ?? 'https://raw.githubusercontent.com/hemicyclean/hemicycle/main/config/ia.json';

export type BlocIA =
  | { type: 'texte' | 'incertitude'; titre?: string; contenu?: string }
  | { type: 'liste' | 'etapes'; titre?: string; elements?: string[] }
  | { type: 'frise'; titre?: string; frise?: { date?: string; libelle: string; detail?: string }[] }
  | { type: 'chiffres'; titre?: string; chiffres?: { libelle: string; valeur: number }[] }
  | { type: 'schema'; titre?: string; schema?: string }
  | { type: 'resultats'; titre?: string; resultats?: { titre: string; detail?: string; lien?: string }[] };
export interface ReponseIA {
  resume: string; blocs: BlocIA[]; nature?: 'explication' | 'faits' | 'mixte';
  sources: { titre: string; url: string }[]; notions?: string[]; relances?: string[];
}
export interface EchangeIA { question: string; reponse?: ReponseIA; erreur?: string; majLe?: string; cache?: boolean; chargement?: boolean }

let adresse: Promise<string | null> | null = null;
export function adresseIA(): Promise<string | null> {
  if (!adresse) {
    adresse = fetch(CONFIG, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => (j?.url ? String(j.url).replace(/\/$/, '') : null)).catch(() => null);
    adresse.then((u) => { if (!u) setTimeout(() => { adresse = null; }, 60_000); });
  }
  return adresse;
}
/** null : on ne sait pas encore ; false : IA non activée ; true : disponible. */
export function useIADisponible(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { let v = true; adresseIA().then((u) => v && setOk(!!u)); return () => { v = false; }; }, []);
  return ok;
}

export async function demanderIA(echanges: EchangeIA[], profil: { type: string; deputes: string[] } | null): Promise<{ reponse?: ReponseIA; erreur?: string; majLe?: string; cache?: boolean }> {
  const url = await adresseIA();
  if (!url) return { erreur: 'Les réponses rédigées par l’IA ne sont pas encore activées.' };
  // Contexte de la conversation : questions précédentes et résumés des réponses.
  const messages: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const e of echanges) {
    messages.push({ role: 'user', content: e.question });
    if (e.reponse) messages.push({ role: 'assistant', content: [e.reponse.resume, ...e.reponse.blocs.map((b) => ('contenu' in b && b.contenu) || ('elements' in b && b.elements?.join(' ; ')) || '').filter(Boolean)].join('\n').slice(0, 3000) });
  }
  if (messages[messages.length - 1]?.role !== 'user') return { erreur: 'Question manquante.' };
  try {
    const r = await fetch(`${url}/question`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages, profil }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { erreur: j.erreur ?? `Le serveur n’a pas pu répondre (${r.status}).` };
    return { reponse: j.reponse, majLe: j.majLe, cache: j.cache };
  } catch {
    return { erreur: 'Pas de connexion au serveur de l’IA.' };
  }
}

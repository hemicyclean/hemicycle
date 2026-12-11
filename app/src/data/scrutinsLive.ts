/**
 * Résultats des scrutins publics lus EN DIRECT sur le site de l'Assemblée (page des scrutins,
 * publiée dans la minute qui suit le vote), quand l'appli est ouverte. Même lecture que la collecte
 * (collecte/build.mjs) : les données ouvertes, plus lentes, prennent ensuite le relais.
 */
import { useEffect, useState } from 'react';
import type { DetailScrutin } from './scrutins';

export const PAGE_SCRUTINS = 'https://www.assemblee-nationale.fr/dyn/17/scrutins';
export interface ScrutinLive { numero: number; date: string; objet: string; resultat: string; pour: number; contre: number; abstention: number }

const ENT: Record<string, string> = { nbsp: ' ', amp: '&', quot: '"', apos: "'", rsquo: '’', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', ugrave: 'ù' };
const decoder = (x: string) => x.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function lireListeScrutins(html: string): ScrutinLive[] {
  const out: ScrutinLive[] = []; const vus = new Set<number>();
  for (const bloc of html.split(/data-id="VTANR5L17V/).slice(1)) {
    const numero = Number(bloc.match(/^(\d+)/)?.[1]); if (!numero || vus.has(numero)) continue; vus.add(numero);
    const t = decoder(bloc.slice(0, 6000).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    const m = t.match(/n°\s*\d+ sur (.+?) (?:(?:Première|Deuxième|Troisième|Quatrième|Unique) )?s[ée]ance du \S+ (\d{1,2})(?:er)? (\S+) (\d{4})/i);
    const mois = m ? MOIS.indexOf(m[3].toLowerCase()) : -1;
    if (!m || mois < 0) continue;
    const nb = (re: RegExp) => Number(t.match(re)?.[1] ?? 0);
    out.push({ numero, objet: m[1].trim().replace(/^./, (x) => x.toUpperCase()), date: `${m[4]}-${String(mois + 1).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`,
      resultat: /n.a pas adopt/i.test(t) ? 'Rejeté' : /a adopt/i.test(t) ? 'Adopté' : '', pour: nb(/Pour l.adoption\s*:\s*(\d+)/i), contre: nb(/Contre\s*:\s*(\d+)/i), abstention: nb(/Abstentions?\s*:\s*(\d+)/i) });
  }
  return out;
}

const CLES: Record<string, 'pours' | 'contres' | 'abstentions' | 'nonVotantsListe'> = { Pour: 'pours', Contre: 'contres', Abstention: 'abstentions', 'Non votant': 'nonVotantsListe', 'Non votants': 'nonVotantsListe' };
/** Détail d'un scrutin (groupes et députés) à partir de sa page officielle. */
export function lireDetailScrutin(html: string, r: ScrutinLive): DetailScrutin | null {
  const groupes: DetailScrutin['groupes'] = [];
  for (const bloc of html.split(/<ul id="groupe/).slice(1)) {
    const g = bloc.match(/data-organe-id="(PO\d+)"/)?.[1]; if (!g) continue;
    const v = { pours: [] as string[], contres: [] as string[], abstentions: [] as string[], nonVotantsListe: [] as string[] };
    for (const part of bloc.split(/<span class="h6[^"]*">/).slice(1)) {
      const cle = CLES[part.slice(0, part.indexOf('<')).trim()]; if (!cle) continue;
      v[cle] = [...part.matchAll(/data-acteur-id="(PA\d+)/g)].map((m) => m[1]);
    }
    const pour = v.pours.length, contre = v.contres.length, abstention = v.abstentions.length;
    groupes.push({ groupe: g, membres: Number(bloc.match(/\((\d+) membres?\)/)?.[1] ?? 0), position: pour >= contre && pour >= abstention && pour ? 'pour' : contre >= abstention && contre ? 'contre' : abstention ? 'abstention' : '', pour, contre, abstention, nonVotants: v.nonVotantsListe.length, ...v });
  }
  if (!groupes.length) return null;
  const o = r.objet.toLowerCase();
  const texte = decoder(html.replace(/<[^>]+>/g, ' '));
  const nb = (re: RegExp) => Number(texte.match(re)?.[1] ?? 0);
  return {
    id: `VTANR5L17V${r.numero}`, numero: r.numero, date: r.date, objet: r.objet, type: 'Scrutin public', resultat: r.resultat,
    categorie: /^l.ensemble/.test(o) ? 'ensemble' : /^l.amendement|^le sous-amendement/.test(o) ? 'amendement' : /^l.article/.test(o) ? 'article' : /motion de censure/.test(o) ? 'censure' : /motion/.test(o) ? 'motion' : 'autre',
    dossier: '', titreDossier: '', demandeur: '', votants: nb(/Nombre de votants\s*:\s*(\d+)/), exprimes: nb(/suffrages exprim[ée]s\s*:\s*(\d+)/), requis: nb(/Majorit[ée] absolue[^:]*:\s*(\d+)/),
    pour: r.pour, contre: r.contre, abstention: r.abstention, url: `${PAGE_SCRUTINS}/${r.numero}`, groupes, seance: '',
  } as DetailScrutin;
}

/** Détail d'un scrutin pas encore publié dans les données d'Hémicycle : lu sur la page officielle. */
export function useDetailLive(numero: number, actif: boolean, resume?: ScrutinLive) {
  const [d, setD] = useState<DetailScrutin | null>(null);
  const [chargement, setChargement] = useState(false);
  useEffect(() => {
    if (!actif || !numero) return;
    let vivant = true; setChargement(true);
    (async () => {
      try {
        let r = resume;
        if (!r) { const h = await fetch(PAGE_SCRUTINS).then((x) => (x.ok ? x.text() : '')); r = lireListeScrutins(h).find((x) => x.numero === numero); }
        if (!r) return;
        const html = await fetch(`${PAGE_SCRUTINS}/${numero}`).then((x) => (x.ok ? x.text() : ''));
        if (vivant) setD(lireDetailScrutin(html, r));
      } catch { /* hors ligne */ } finally { if (vivant) setChargement(false); }
    })();
    return () => { vivant = false; };
  }, [numero, actif, resume]);
  return { detail: d, chargement };
}

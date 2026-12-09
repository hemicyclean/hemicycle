/**
 * Recherche d'Hémicycle : classique (tolérante aux accents, aux fautes de frappe et aux sigles)
 * et compréhension des questions courantes, transformées en critères appliqués aux données
 * réelles. Aucun résultat n'est inventé : une intention reconnue renvoie vers une liste filtrée
 * ou une fiche existante. Tout se fait sur le téléphone, sans appel à une IA.
 */
import { NOTIONS } from './glossaire';
import { quandVote } from './parcours';
import { normaliser } from './store';
import type { Depute, Donnees } from './types';

export const SIGLES: Record<string, string> = {
  plf: 'loi de finances', plfss: 'financement de la securite sociale', budget: 'loi de finances', secu: 'securite sociale',
  cmp: 'commission mixte paritaire', qag: 'questions au gouvernement', qe: 'questions ecrites', qosd: 'questions orales sans debat',
  ppl: 'proposition de loi', pjl: 'projet de loi', an: 'assemblee nationale', '49.3': '49-3', '493': '49-3',
  defense: 'defense', lois: 'lois constitutionnelles', finances: 'finances', 'affaires sociales': 'affaires sociales', culture: 'affaires culturelles',
};

/** Distance d'édition bornée (tolérance aux fautes de frappe). */
function distance(a: string, b: string, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); min = Math.min(min, cur[j]); }
    if (min > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const motsDe = (s: string) => normaliser(s).replace(/[^a-z0-9 -]/g, ' ').split(/\s+/).filter(Boolean);
/** Le mot de la requête correspond-il à un mot du texte (préfixe, ou une faute de frappe) ? */
const correspondMot = (m: string, mots: string[]) => mots.some((w) => (m.length < 4 ? w === m : w.startsWith(m)) || (m.length >= 5 && distance(m, w.slice(0, m.length + 1), m.length >= 8 ? 2 : 1) <= (m.length >= 8 ? 2 : 1)));
export const correspond = (requete: string[], texte: string) => { const mots = motsDe(texte); return requete.every((m) => correspondMot(m, mots)); };

const VIDES = new Set(['le', 'la', 'les', 'de', 'des', 'du', 'd', 'l', 'un', 'une', 'sur', 'a', 'au', 'aux', 'et', 'en', 'pour', 'par', 'que', 'qui', 'quoi', 'est', 'il', 'elle', 'ce', 'ces', 'son', 'sa', 'ses', 'quand', 'quel', 'quelle', 'quels', 'quelles', 's', 'se', 'passe', 'sera', 'vote', 'votee', 'textes', 'texte', 'lesquels', 'lesquelles', 'derniere', 'dernieres', 'dernier', 'derniers', 'prochaine', 'prochain', 'avec', 'ont', 'ete', 'reunion', 'reunions', 'commission', 'commision', 'seance', 'sera', 'voter', 'quoi', 'comment']);

/** Trouve le député nommé dans une phrase (nom complet, nom de famille, fautes tolérées). */
export function deputeDans(data: Donnees, phrase: string): Depute | undefined {
  const m = motsDe(phrase);
  let best: { d: Depute; score: number } | undefined;
  for (const d of data.deputes) {
    const n = motsDe(d.nom); const nom = n[n.length - 1];
    let score = 0;
    for (const w of n) if (m.some((x) => x === w || (w.length >= 5 && x.length >= 5 && !VIDES.has(x) && distance(x, w, 1) <= 1))) score += w === nom ? 2 : 1;
    // Le nom de famille doit figurer dans la phrase.
    if (score >= 2 && m.some((x) => x === nom || (x.length >= 5 && distance(x, nom, 1) <= 1)) && (!best || score > best.score)) best = { d, score };
  }
  return best?.d;
}

export interface Reponse { titre: string; detail?: string; lien: string; action: string }
export interface Resultats {
  intention?: Reponse;
  deputes: Depute[]; textes: { id: string; titre: string; detail: string }[]; commissions: { id: string; nom: string }[];
  scrutins: { numero: number; objet: string; date: string }[]; actualites: { id: string; titre: string; date: string }[];
  notions: { cle: string; titre: string }[];
}

export function rechercher(data: Donnees, brut: string): Resultats {
  const vide: Resultats = { deputes: [], textes: [], commissions: [], scrutins: [], actualites: [], notions: [] };
  let q = normaliser(brut.trim());
  if (q.length < 2) return vide;
  for (const [s, v] of Object.entries(SIGLES)) q = q.replace(new RegExp(`(^|\\s)${s.replace('.', '\\.')}(?=\\s|$|\\?)`, 'g'), `$1${v}`);
  const r: Resultats = { ...vide };

  // 1. Intentions reconnues.
  const quand = /\bquand\b|\bdate\b/.test(q) && /vot/.test(q);
  const dep = quand ? undefined : deputeDans(data, q);
  if (dep && /vot(e|é)|scrutin/.test(q)) {
    const contre = /contre/.test(q), pour = /\bpour\b/.test(q), abst = /abst/.test(q);
    const textes = /texte|loi|ensemble/.test(q);
    const pos = contre ? 'C' : pour ? 'P' : abst ? 'A' : '';
    r.intention = { titre: `Votes de ${dep.nom}${pos ? ` : ${contre ? 'contre' : pour ? 'pour' : 'abstention'}` : ''}${textes ? ', sur l’ensemble des textes' : ''}`, detail: textes ? 'Uniquement les votes sur des textes entiers, sans les amendements ni les articles.' : 'Tous les scrutins publics depuis le début du mandat, filtrables.', lien: `/depute/${dep.id}/votes?${new URLSearchParams({ ...(textes ? { natures: 'ensemble' } : {}), ...(pos ? { position: pos } : {}) }).toString()}`, action: 'Voir les votes' };
  } else if (dep && /question/.test(q)) {
    const type = /gouvernement/.test(q) ? 'QG' : /orale/.test(q) ? 'QOSD' : /ecrite/.test(q) ? 'QE' : '';
    r.intention = { titre: `Questions de ${dep.nom}`, detail: type === 'QE' ? 'Questions écrites, de la plus récente à la plus ancienne, avec les réponses.' : 'Questions écrites, orales et au Gouvernement.', lien: `/depute/${dep.id}/activite?vue=questions${type ? '&type=' + type : ''}`, action: 'Voir les questions' };
  } else if (dep && /amendement/.test(q)) {
    r.intention = { titre: `Amendements de ${dep.nom}`, detail: 'Déposés en auteur principal ou cosignés, avec leur sort.', lien: `/depute/${dep.id}/activite?vue=amendements`, action: 'Voir les amendements' };
  } else if (/reunion|commission|seance/.test(q) && /prochain/.test(q)) {
    const org = Object.entries(data.organes).find(([, o]) => { const m = motsDe(`${o.nom} ${o.court ?? ''}`).filter((w) => w.length > 3 && !['commission', 'affaires'].includes(w)); return m.some((w) => q.includes(w)); });
    const id = /seance/.test(q) && !org ? 'seance' : org?.[0];
    const e = id ? data.agenda.find((x) => x.organe === id && x.date >= data.aujourdhui && x.etat !== 'annulee') : undefined;
    if (e?.uid) r.intention = { titre: `Prochaine réunion : ${e.date.split('-').reverse().join('/')} à ${e.heure}`, detail: `${id === 'seance' ? 'Séance publique' : data.organes[id!]?.nom} · ${e.objet}`, lien: `/reunion/${e.uid}`, action: 'Voir la réunion' };
    else if (id) r.intention = { titre: 'Aucune réunion annoncée', detail: 'L’agenda officiel ne publie pas encore de prochaine réunion pour cet organe.', lien: `/organe/${id}`, action: 'Voir la commission' };
  } else if (/quand|date/.test(q) && /vot/.test(q)) {
    const mots = motsDe(q).filter((w) => !VIDES.has(w) && !/^(quand|date|vot)/.test(w));
    // Une expression connue (« loi de finances »…) doit figurer telle quelle dans le titre.
    const expr = Object.values(SIGLES).find((v) => v.split(' ').length > 1 && q.includes(v));
    const nt = (x: string) => normaliser(x).replace(/[^a-z0-9]+/g, ' ');
    const t = data.textes.filter((x) => mots.length && (expr ? nt(x.titre).includes(expr) : correspond(mots, x.titre))).sort((a, b) => (a.derniereActivite ?? '') < (b.derniereActivite ?? '') ? 1 : -1)[0];
    if (t) { const qv = quandVote(t, data); r.intention = { titre: qv.titre, detail: `${t.titre} — ${qv.detail}`, lien: `/texte/${t.id}`, action: 'Voir le texte' }; }
  } else if (/49-3|censure/.test(q)) {
    const f = data.fil.find((x) => /^49\.3|censure/i.test(x.titre));
    r.intention = f ? { titre: f.titre, detail: 'Ce qui s’est passé, la procédure, qui défend quoi et la suite.', lien: `/evenement/${f.id}`, action: 'Comprendre' } : { titre: 'L’article 49.3', detail: 'Pas de 49.3 récent ; voici comment fonctionne la procédure.', lien: '/comprendre/49-3', action: 'Comprendre' };
  } else if (/annuaire|tous les deputes|liste des deputes/.test(q)) {
    r.intention = { titre: 'Annuaire des députés', lien: '/deputes', action: 'Ouvrir l’annuaire' };
  } else if (/annuaire des commissions|les commissions/.test(q)) {
    r.intention = { titre: 'Annuaire des commissions', lien: '/commissions', action: 'Ouvrir' };
  }

  // 2. Recherche classique par catégories.
  const mots = motsDe(q).filter((w) => !VIDES.has(w));
  if (!mots.length) return r;
  r.deputes = data.deputes.filter((d) => {
    const g = data.groupes.find((x) => x.id === d.groupe);
    return correspond(mots, `${d.nom} ${d.departement ?? ''} ${d.numDepartement ?? ''} ${d.circonscription} ${g?.abrege ?? ''} ${g?.nom ?? ''} ${data.organes[d.commission]?.nom ?? ''} ${d.qualiteCommission ?? ''} ${d.qualiteGroupe ?? ''}`);
  }).slice(0, 12);
  r.textes = data.textes.filter((t) => correspond(mots, `${t.titre} ${t.type}`)).slice(0, 10).map((t) => ({ id: t.id, titre: t.titre, detail: t.statut }));
  r.commissions = Object.entries(data.organes).filter(([, o]) => o.court && correspond(mots, `${o.nom} ${o.court}`)).slice(0, 6).map(([id, o]) => ({ id, nom: o.nom }));
  r.scrutins = data.scrutins.filter((s) => s.numero && correspond(mots, s.objet)).slice(0, 6).map((s) => ({ numero: s.numero!, objet: s.objet, date: s.date }));
  r.actualites = [...data.fil, ...(data.filCommissions ?? [])].filter((f) => correspond(mots, f.titre)).slice(0, 6).map((f) => ({ id: f.id, titre: f.titre, date: f.date }));
  r.notions = NOTIONS.filter((n) => n.motif.test(brut) || correspond(mots, n.titre)).slice(0, 4).map((n) => ({ cle: n.cle, titre: n.titre }));
  return r;
}

export const EXEMPLES = [
  'Prochaine réunion de la commission Défense',
  'Quand sera voté le budget ?',
  'Que s’est-il passé avec le 49.3 ?',
  'Commission des finances',
  'Députés de Gironde',
];

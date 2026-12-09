/**
 * Modèle des suivis : pour chaque élément suivi, statut, dernière actualité, prochaine échéance
 * et nombre de nouveautés depuis la dernière consultation, calculés à partir des données officielles.
 */
import { useMemo } from 'react';
import { maintenantParis } from './direct';
import { normaliser, useData, type Suivis } from './store';
import type { Donnees, Flash, Reunion } from './types';

export type TypeSuivi = 'textes' | 'organes' | 'deputes' | 'groupes' | 'sujets';
export interface Actu { date: string; heure?: string; titre: string; lien: string }
export interface ElementSuivi {
  type: TypeSuivi; id: string; cle: string;
  nom: string; statut: string; couleur?: string;
  derniere?: Actu; prochaine?: Actu; nouveautes: number; lien: string;
}

/** Sujets proposés, avec les mots qui les repèrent dans les intitulés officiels. */
export const THEMES: { id: string; nom: string; mots: string[] }[] = [
  { id: 'budget', nom: 'Budget de l’État', mots: ['loi de finances', 'budget', 'finances publiques', 'loi spéciale'] },
  { id: 'secu', nom: 'Sécurité sociale et santé', mots: ['sécurité sociale', 'santé', 'hôpital', 'médic', 'soins'] },
  { id: 'retraites', nom: 'Retraites', mots: ['retraite', 'pension'] },
  { id: 'travail', nom: 'Travail et emploi', mots: ['travail', 'emploi', 'salari', 'chômage'] },
  { id: 'agriculture', nom: 'Agriculture et alimentation', mots: ['agricol', 'agricult', 'alimentation', 'pêche', 'élevage'] },
  { id: 'defense', nom: 'Défense nationale', mots: ['défense', 'armée', 'militaire', 'programmation militaire'] },
  { id: 'immigration', nom: 'Immigration et asile', mots: ['immigration', 'étrangers', 'asile', 'nationalité'] },
  { id: 'securite', nom: 'Sécurité et justice', mots: ['justice', 'pénal', 'police', 'sécurité intérieure', 'narcotrafic', 'criminalité', 'prison'] },
  { id: 'logement', nom: 'Logement', mots: ['logement', 'loyer', 'habitat', 'urbanisme', 'copropriét'] },
  { id: 'education', nom: 'Éducation et jeunesse', mots: ['éducation', 'école', 'scolaire', 'enseignement', 'enfant', 'jeunesse', 'université'] },
  { id: 'environnement', nom: 'Environnement et énergie', mots: ['environnement', 'climat', 'énergie', 'écolog', 'biodiversité', 'eau'] },
  { id: 'numerique', nom: 'Numérique', mots: ['numérique', 'données', 'intelligence artificielle', 'plateforme', 'cyber', 'internet'] },
  { id: 'collectivites', nom: 'Collectivités et territoires', mots: ['collectivit', 'commune', 'département', 'région', 'élus locaux', 'outre-mer'] },
  { id: 'institutions', nom: 'Institutions et vie démocratique', mots: ['constitution', 'élection', 'électoral', 'ingérence', 'démocratie'] },
];

export const nomSujet = (id: string) => THEMES.find((t) => t.id === id)?.nom ?? id.replace(/^mot:/, '« ') + (id.startsWith('mot:') ? ' »' : '');
const motsSujet = (id: string) => THEMES.find((t) => t.id === id)?.mots ?? [id.replace(/^mot:/, '')];
export const correspond = (texte: string, id: string) => { const t = normaliser(texte); return motsSujet(id).some((m) => t.includes(normaliser(m))); };

const posterieur = (date: string, heure: string | undefined, vu?: string) => {
  if (!vu) return false;
  const jourVu = vu.slice(0, 10);
  if (date > jourVu) return true;
  if (date < jourVu) return false;
  if (!heure) return false;
  const [h, m] = heure.split('h').map((x) => Number(x || 0));
  const v = new Date(vu);
  const vuMin = Number(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', hour12: false }).format(v)) * 60 + v.getMinutes();
  return h * 60 + m > vuMin;
};

function actusDe(data: Donnees, type: TypeSuivi, id: string): { passees: Actu[]; futures: Actu[] } {
  const fil: Flash[] = [...data.fil, ...(data.filCommissions ?? [])];
  const aujourdhui = data.aujourdhui;
  let evts: Flash[] = []; let reunions: Reunion[] = [];
  if (type === 'textes') {
    evts = fil.filter((f) => f.texte === id);
    reunions = data.agenda.filter((e) => (e.textes ?? [e.texte]).includes(id));
    evts.push(...data.scrutins.filter((s) => s.texte === id).map((s) => ({ id: 'v' + s.id, date: s.date, heure: '', type: 'vote' as const, titre: `${s.resultat} : ${s.objet}`, lien: `/texte/${id}` })));
  } else if (type === 'organes') {
    evts = id === 'seance' ? data.fil.filter((f) => f.type === 'seance' || f.type === 'vote') : fil.filter((f) => f.organe === id);
    reunions = data.agenda.filter((e) => e.organe === id);
  } else if (type === 'deputes') {
    const d = data.deputes.find((x) => x.id === id);
    if (d) {
      evts = (d.votes ?? '').split('').map((l, i) => ({ l, s: data.scrutins[i] })).filter((x) => x.s && 'PCApca'.includes(x.l))
        .map(({ l, s }) => ({ id: 'v' + s.id, date: s.date, heure: '', type: 'vote' as const, titre: `A voté ${l.toUpperCase() === 'P' ? 'pour' : l.toUpperCase() === 'C' ? 'contre' : 'abstention'} : ${s.objet}`, lien: `/depute/${id}` }));
      reunions = data.agenda.filter((e) => e.organe === d.commission);
    }
  } else if (type === 'groupes') {
    evts = data.scrutins.filter((s) => s.groupes[id]).map((s) => ({ id: 'v' + s.id, date: s.date, heure: '', type: 'vote' as const, titre: `Position du groupe : ${String(s.groupes[id]).toLowerCase()} · ${s.objet}`, lien: s.texte ? `/texte/${s.texte}` : '/direct' }));
  } else if (type === 'sujets') {
    evts = fil.filter((f) => correspond(f.titre, id));
    reunions = data.agenda.filter((e) => correspond([e.objet, ...(e.points ?? [])].join(' '), id));
  }
  const passees: Actu[] = [
    ...evts.filter((f) => f.date <= aujourdhui).map((f) => ({ date: f.date, heure: f.heure, titre: f.titre, lien: f.id.startsWith('r') ? f.lien : `/evenement/${f.id}` })),
    ...reunions.filter((e) => e.date < aujourdhui && e.etat !== 'annulee').map((e) => ({ date: e.date, heure: e.heure, titre: e.objet, lien: `/reunion/${e.uid}` })),
  ].sort((a, b) => (a.date + (a.heure ?? '').padStart(5, '0') < b.date + (b.heure ?? '').padStart(5, '0') ? 1 : -1));
  const n = maintenantParis();
  const aVenir = (e: Reunion) => e.date > n.date || (e.date === n.date && Number(e.heure.split('h')[0]) * 60 + Number(e.heure.split('h')[1] || 0) > n.minutes);
  const futures = reunions.filter((e) => aVenir(e) && e.etat !== 'annulee').map((e) => ({ date: e.date, heure: e.heure, titre: e.objet, lien: `/reunion/${e.uid}` }));
  return { passees, futures };
}

export function element(data: Donnees, type: TypeSuivi, id: string, vu?: string): ElementSuivi {
  const { passees, futures } = actusDe(data, type, id);
  const cle = `${type}:${id}`;
  let nom = id, statut = '', couleur: string | undefined, lien = '/suivis';
  if (type === 'textes') { const t = data.textes.find((x) => x.id === id); nom = t?.titre ?? 'Texte'; statut = t?.statut ?? ''; lien = `/texte/${id}`; }
  if (type === 'organes') { const o = id === 'seance' ? { nom: 'Séance publique', couleur: '#C0392B' } : data.organes[id]; nom = o?.nom ?? id; couleur = o?.couleur; statut = id === 'seance' ? 'Hémicycle' : 'Commission'; lien = id === 'seance' ? '/organe/seance' : `/organe/${id}`; }
  if (type === 'deputes') { const d = data.deputes.find((x) => x.id === id); const g = data.groupes.find((x) => x.id === d?.groupe); nom = d?.nom ?? id; statut = g ? `${g.abrege || g.nom} · ${d?.circonscription}` : ''; couleur = g?.couleur; lien = `/depute/${id}`; }
  if (type === 'groupes') { const g = data.groupes.find((x) => x.id === id); nom = g?.nom ?? id; couleur = g?.couleur; statut = `${data.deputes.filter((d) => d.groupe === id).length} députés`; lien = `/groupe/${id}`; }
  if (type === 'sujets') { nom = nomSujet(id); statut = 'Sujet'; lien = `/sujet/${encodeURIComponent(id)}`; }
  const nouveautes = vu ? passees.filter((a) => posterieur(a.date, a.heure, vu)).length : 0;
  return { type, id, cle, nom, statut, couleur, derniere: passees[0], prochaine: futures[0], nouveautes, lien };
}

export function useElementsSuivis() {
  const { data, suivis, vus } = useData();
  return useMemo(() => (Object.keys(suivis) as TypeSuivi[]).flatMap((type) => (suivis[type as keyof Suivis] ?? []).map((id) => element(data, type, id, vus[`${type}:${id}`]))), [data, suivis, vus]);
}

export function useNouveautes() {
  const elements = useElementsSuivis();
  return { total: elements.reduce((n, e) => n + e.nouveautes, 0), elements };
}

/** Recherche globale de tout ce qui peut être suivi. */
export function rechercher(data: Donnees, q: string) {
  const n = normaliser(q.trim());
  if (n.length < 2) return [];
  const mots = n.split(/\s+/);
  const ok = (s: string) => { const h = normaliser(s); return mots.every((m) => h.includes(m)); };
  const out: { type: TypeSuivi; id: string; nom: string; detail: string }[] = [];
  for (const t of THEMES) if (ok(t.nom + ' ' + t.mots.join(' '))) out.push({ type: 'sujets', id: t.id, nom: t.nom, detail: 'Sujet' });
  if ('seance publique hemicycle'.includes(n) || ok('séance publique hémicycle')) out.push({ type: 'organes', id: 'seance', nom: 'Séance publique', detail: 'Hémicycle' });
  for (const [id, o] of Object.entries(data.organes)) if (ok(`${o.nom} ${o.court ?? ''}`)) out.push({ type: 'organes', id, nom: o.nom, detail: o.court === 'CMP' ? 'Commission mixte paritaire' : 'Commission' });
  for (const t of data.textes) if (ok(t.titre)) out.push({ type: 'textes', id: t.id, nom: t.titre, detail: `${t.type} · ${t.statut}` });
  for (const g of data.groupes) if (ok(`${g.nom} ${g.abrege ?? ''}`)) out.push({ type: 'groupes', id: g.id, nom: g.nom, detail: 'Groupe politique' });
  for (const d of data.deputes) {
    const g = data.groupes.find((x) => x.id === d.groupe);
    if (ok(`${d.nom} ${d.departement ?? ''} ${d.numDepartement ?? ''} ${d.circonscription} ${g?.abrege ?? ''}`)) out.push({ type: 'deputes', id: d.id, nom: d.nom, detail: `${g?.abrege || g?.nom || ''} · ${d.circonscription}` });
  }
  if (!out.some((x) => x.type === 'sujets') && n.length >= 3) out.push({ type: 'sujets', id: 'mot:' + q.trim(), nom: `« ${q.trim()} »`, detail: 'Suivre ce mot dans les textes, l’agenda et le fil' });
  return out.slice(0, 40);
}

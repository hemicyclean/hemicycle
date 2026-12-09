// Décryptages automatiques par l'IA (API Anthropic).
// Lancé après build.mjs : node collecte/explications.mjs <dossier-sortie>
//
// Principes :
// - l'IA ne reçoit que des faits officiels collectés (dossier législatif, actes, scrutins,
//   ordre du jour, extrait du texte déposé) et doit dire clairement ce qu'elle ne sait pas ;
// - chaque explication est enregistrée avec une empreinte de ses sources : elle n'est
//   régénérée que si ces sources changent ;
// - un nombre limité de générations par passage, pour maîtriser le coût ;
// - les sujets sensibles (49.3, censure) sont marqués « à relire ».
// Sans clé ANTHROPIC_API_KEY, le script conserve les explications existantes et s'arrête.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const OUTDIR = process.argv[2] ?? 'out';
const FICHIER = path.join(OUTDIR, 'explications.json');
const CLE = process.env.ANTHROPIC_API_KEY;
const MAX_DECRYPTAGES = Number(process.env.HEMICYCLE_MAX_DECRYPTAGES ?? 12);
const MAX_EXPRESS = Number(process.env.HEMICYCLE_MAX_EXPRESS ?? 40);
const MODELE_DECRYPTAGE = process.env.HEMICYCLE_MODELE ?? 'claude-sonnet-5-5';
const MODELE_EXPRESS = process.env.HEMICYCLE_MODELE_EXPRESS ?? 'claude-haiku-5-5';

const lire = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
const cache = lire(FICHIER, {});
const entrees = cache.entrees ?? {};
const data = lire(path.join(OUTDIR, 'hemicycle.json'), null);
if (!data) { console.error('hemicycle.json introuvable'); process.exit(1); }

const ecrire = (etat) => {
  fs.writeFileSync(FICHIER, JSON.stringify({ actif: !!CLE, majLe: new Date().toISOString(), ...etat, entrees }));
};
if (!CLE) {
  console.log('Pas de clé ANTHROPIC_API_KEY : décryptages automatiques désactivés (les existants sont conservés).');
  ecrire({ message: 'Décryptages automatiques non activés' });
  process.exit(0);
}

const empreinte = (o) => crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const groupeNom = Object.fromEntries(data.groupes.map((g) => [g.id, g.nom]));
const organeNom = (o) => (o === 'seance' ? 'Séance publique' : data.organes[o]?.nom ?? o);

/* ---------- Faits fournis à l'IA ---------- */
async function extraitTexte(docUid) {
  if (!docUid) return '';
  try {
    const r = await fetch(`https://www.assemblee-nationale.fr/dyn/docs/${docUid}.raw`, { headers: { 'User-Agent': 'Hemicycle (+https://github.com/hemicyclean/hemicycle)' } });
    if (!r.ok) return '';
    const html = await r.text();
    return html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\s+/g, ' ').trim().slice(0, 14000);
  } catch { return ''; }
}

function faitsTexte(t) {
  const votes = data.scrutins.filter((s) => s.texte === t.id).slice(0, 6).map((s) => ({
    date: s.date, objet: s.objet, type: s.type, resultat: s.resultat, pour: s.decompte[0], contre: s.decompte[1], abstention: s.decompte[2],
    positionsDesGroupes: Object.fromEntries(Object.entries(s.groupes).map(([g, p]) => [groupeNom[g] ?? g, p === 'Partagé' ? 'abstention majoritaire ou partagé' : p.toLowerCase()])),
    lien: `https://www.assemblee-nationale.fr/dyn/17/scrutins/${s.numero}`,
  }));
  const agenda = data.agenda.filter((e) => (e.textes ?? [e.texte]).includes(t.id)).slice(-6).map((e) => ({ date: e.date, heure: e.heure, organe: organeNom(e.organe), objet: e.objet, etat: e.etat }));
  return {
    titre: t.titre, type: t.type, statut: t.statut, commissionAuFond: data.organes[t.commission]?.nom,
    derniereEtape: t.derniereEtape, prochaineEtape: t.prochainVote || 'non annoncée', chronologie: t.chronologie, votesConstates: votes, agenda,
    pageOfficielle: t.source,
  };
}

/* ---------- Sujets à expliquer ---------- */
const sujets = [];
const today = data.aujourdhui;
const recents = (d, n) => d >= new Date(new Date(today).getTime() - n * 86400000).toISOString().slice(0, 10);
for (const f of data.fil.filter((x) => x.important && recents(x.date, 14))) {
  const t = data.textes.find((x) => x.id === f.texte);
  const genre = /^49\.3/.test(f.titre) ? '49-3' : /censure/i.test(f.titre) ? 'censure' : 'evenement';
  sujets.push({ cle: 'evt:' + f.id, genre, sensible: genre !== 'evenement', titre: f.titre, faits: { evenement: { date: f.date, libelle: f.titre }, texte: t ? faitsTexte(t) : null }, doc: t?.texteInitial, sources: [t?.source].filter(Boolean) });
}
// Textes examinés en séance ou en CMP dans les 7 prochains jours, puis textes suivis récemment actifs.
const prochains = new Set(data.agenda.filter((e) => e.date >= today && !recents(e.date, -7) && (e.organe === 'seance' || e.genres?.includes('cmp'))).flatMap((e) => e.textes ?? []));
for (const t of data.textes.filter((x) => prochains.has(x.id) || recents(x.derniereActivite, 3))) {
  sujets.push({ cle: 'texte:' + t.id, genre: 'texte', sensible: false, titre: t.titre, faits: { texte: faitsTexte(t) }, doc: t.texteInitial, sources: [t.source] });
}
// Explications express des réunions à venir (agenda des 7 prochains jours).
const express = data.agenda.filter((e) => e.date >= today && !recents(e.date, -7) && e.etat !== 'annulee').map((e) => ({
  cle: 'reunion:' + e.uid, genre: 'reunion', titre: e.objet,
  faits: { reunion: { date: e.date, heure: e.heure, organe: organeNom(e.organe), objet: e.objet, ordreDuJour: e.points, etat: e.etat }, texte: e.texte ? faitsTexte(data.textes.find((x) => x.id === e.texte) ?? {}) : null },
}));

/* ---------- Appel à l'API ---------- */
const CONSIGNES = `Tu rédiges pour Hémicycle, une application qui rend l'actualité de l'Assemblée nationale compréhensible par tous, y compris par une personne sans aucune connaissance politique.
Règles impératives :
- Français clair, phrases courtes, aucun jargon non expliqué. Pas d'écriture inclusive.
- Neutralité stricte : aucun jugement, aucun adjectif valorisant ou dévalorisant, traitement équitable de tous les groupes.
- N'utilise QUE les faits fournis et tes connaissances générales et stables sur les institutions (Constitution, Règlement). N'invente jamais un chiffre, une date, une mesure, une déclaration ou une position politique.
- Distingue toujours : votes effectivement constatés (fournis), intentions ou déclarations (non fournies : écris qu'aucune déclaration officielle n'a été collectée), mesures proposées et dispositions définitivement adoptées.
- Si une information manque, écris-le simplement (« Information non disponible dans les sources officielles collectées. »).
- Réponds uniquement avec un objet JSON valide, sans texte autour.`;

const SECTIONS = {
  '49-3': ['Ce qui vient de se passer', 'Pourquoi le Gouvernement utilise-t-il cette procédure ?', "Qu'est-ce que le 49.3 ?", 'Sur quel texte porte cette décision ?', 'Qui défend quoi ?', 'Et maintenant ?', "Qu'est-ce que cela change concrètement ?"],
  censure: ['Ce qui vient de se passer', "Qu'est-ce qu'une motion de censure ?", 'Sur quel texte ou quelle situation ?', 'Qui défend quoi ?', 'Et maintenant ?', "Qu'est-ce que cela change concrètement ?"],
  evenement: ['Ce qui vient de se passer', 'Pourquoi ?', 'La procédure en clair', 'Sur quel texte ?', 'Qui défend quoi ?', 'Et maintenant ?', "Qu'est-ce que cela change concrètement ?"],
  texte: ['En bref', 'Pourquoi ce texte ?', 'Ce que prévoit le texte', 'Où en est-on ?', 'Qui défend quoi ?', 'Et maintenant ?', "Qu'est-ce que cela change concrètement ?"],
};

async function appeler(modele, prompt, max) {
  for (let essai = 0; essai < 3; essai++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': CLE, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: modele, max_tokens: max, system: CONSIGNES, messages: [{ role: 'user', content: prompt }] }),
    });
    if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, 5000 * (essai + 1))); continue; }
    if (!r.ok) throw new Error(`API ${r.status} : ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    const texte = j.content?.map((c) => c.text ?? '').join('') ?? '';
    const debut = texte.indexOf('{'); const fin = texte.lastIndexOf('}');
    return JSON.parse(texte.slice(debut, fin + 1));
  }
  throw new Error('API indisponible');
}

let generes = 0; let erreurs = 0;
for (const s of sujets) {
  if (generes >= MAX_DECRYPTAGES) break;
  const doc = s.doc ? await extraitTexte(s.doc) : '';
  const h = empreinte({ f: s.faits, doc: doc.length, v: 3 });
  if (entrees[s.cle]?.empreinte === h) continue;
  const sections = SECTIONS[s.genre];
  const prompt = `Rédige la fiche pédagogique de cet élément de l'actualité parlementaire.
Faits officiels (JSON) :
${JSON.stringify(s.faits)}
${doc ? `\nExtrait du texte officiel déposé :\n${doc}\n` : '\nLe contenu du texte lui-même n’a pas pu être récupéré : ne décris pas ses mesures au-delà de son titre.\n'}
Format de réponse :
{"express": "2 ou 3 phrases qui résument l'essentiel",
 "sections": [${sections.map((t) => `{"titre": ${JSON.stringify(t)}, "texte": "..."}`).join(', ')}],
 "incertitudes": ["ce qui n'est pas établi par les sources fournies"],
 "aRelire": true ou false (true si le sujet est politiquement sensible ou si les sources sont insuffisantes)}
Chaque section : 2 à 6 phrases. Dans « Qui défend quoi ? », cite uniquement les votes constatés fournis, groupe par groupe, et dis explicitement quand aucune position n'a été collectée.`;
  try {
    const r = await appeler(MODELE_DECRYPTAGE, prompt, 2500);
    entrees[s.cle] = { empreinte: h, genre: s.genre, titre: s.titre, express: r.express, sections: r.sections, incertitudes: r.incertitudes ?? [], aRelire: s.sensible || !!r.aRelire, sources: s.sources, modele: MODELE_DECRYPTAGE, genereLe: new Date().toISOString() };
    generes++;
  } catch (e) { erreurs++; console.error(s.cle, e.message); }
}

let expressGeneres = 0;
for (const s of express) {
  if (expressGeneres >= MAX_EXPRESS) break;
  const h = empreinte({ f: s.faits, v: 3 });
  if (entrees[s.cle]?.empreinte === h) continue;
  const prompt = `Explique en clair cette réunion de l'agenda de l'Assemblée nationale à une personne qui ne connaît pas les institutions.
Faits officiels (JSON) :
${JSON.stringify(s.faits)}
Format : {"express": "2 ou 3 phrases : de quoi il s'agit et pourquoi c'est important",
 "sections": [{"titre": "Ce qui va se passer", "texte": "..."}, {"titre": "Le vocabulaire en clair", "texte": "définitions des termes techniques présents dans l'intitulé"}, {"titre": "Et ensuite ?", "texte": "..."}],
 "incertitudes": [], "aRelire": false}`;
  try {
    const r = await appeler(MODELE_EXPRESS, prompt, 900);
    entrees[s.cle] = { empreinte: h, genre: 'reunion', titre: s.titre, express: r.express, sections: r.sections, incertitudes: r.incertitudes ?? [], aRelire: !!r.aRelire, sources: [], modele: MODELE_EXPRESS, genereLe: new Date().toISOString() };
    expressGeneres++;
  } catch (e) { erreurs++; console.error(s.cle, e.message); }
}

// Ménage : on oublie les réunions passées depuis plus de 30 jours.
for (const k of Object.keys(entrees)) if (k.startsWith('reunion:') && !data.agenda.some((e) => 'reunion:' + e.uid === k) && Date.now() - new Date(entrees[k].genereLe).getTime() > 30 * 86400000) delete entrees[k];

ecrire({ generes, expressGeneres, erreurs });
console.log(`Décryptages : ${generes} fiches et ${expressGeneres} explications express générées, ${erreurs} erreurs, ${Object.keys(entrees).length} en cache.`);

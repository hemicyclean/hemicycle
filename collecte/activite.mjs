// Activité parlementaire de chaque député, à partir de l'open data de l'Assemblée :
//   - amendements (auteur principal ou cosignataire, sort : adopté, rejeté, retiré, tombé,
//     non soutenu, irrecevable, à examiner) ;
//   - questions écrites (et réponse du Gouvernement), questions orales sans débat,
//     questions au Gouvernement ;
//   - propositions de loi dont il est l'auteur (dossiers législatifs) ;
//   - principaux sujets de travail : à partir de l'indexation officielle des questions
//     (rubriques attribuées par l'Assemblée) et des textes amendés, rapprochés de thèmes.
// Usage : node collecte/activite.mjs <raw> <out>
//   <raw>/amendements/**.json, <raw>/questions_ecrites/**.json, <raw>/qosd/**.json, <raw>/qag/**.json
//   <raw>/dossiers/**.json (déjà téléchargé pour la collecte principale)
// Sortie : <out>/activite/<PAxxx>.json et <out>/activite-resume.json

import fs from 'node:fs';
import path from 'node:path';

const RAW = process.argv[2] ?? 'raw';
const OUT = process.argv[3] ?? 'out';
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const nul = (x) => x == null || (typeof x === 'object' && x['@xsi:nil'] === 'true');
const txt = (x) => (nul(x) ? '' : typeof x === 'string' ? x : typeof x === 'object' && '#text' in x ? String(x['#text']) : '');
const ENT = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', rsquo: '’', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', agrave: 'à' };
const propre = (h, max = 4000) => String(h ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, max);

function* fichiers(dir) {
  if (!fs.existsSync(dir)) return;
  const pile = [dir];
  while (pile.length) {
    const d = pile.pop();
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) pile.push(p); else if (e.name.endsWith('.json')) yield p;
    }
  }
}
const lire = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };

// Thèmes (mêmes repères que l'appli), utilisés pour regrouper rubriques et textes.
export const THEMES = [
  ['secu', 'Santé et sécurité sociale', /sant[eé]|sécurité sociale|securite sociale|h[oô]pita|m[eé]dic|soins|pharmac|maladie|handicap|autonomie|personnes [aâ]g[eé]es/],
  ['budget', 'Budget et fiscalité', /loi de finances|finances publiques|budg|fiscal|imp[oô]t|tax|douane|comptes publics|dette/],
  ['retraites', 'Retraites', /retraite|pension/],
  ['travail', 'Travail et emploi', /travail|emploi|ch[oô]mage|salari|entreprises|formation professionnelle|apprentissage/],
  ['agriculture', 'Agriculture et alimentation', /agricult|agroalimentaire|alimentation|p[eê]che|[eé]levage|for[eê]t|bois|viticult/],
  ['defense', 'Défense', /d[eé]fense|arm[eé]e|militaire|anciens combattants/],
  ['immigration', 'Immigration et asile', /immigration|[eé]trangers|asile|nationalit/],
  ['securite', 'Sécurité et justice', /justice|p[eé]nal|police|gendarmerie|s[eé]curit[eé] (publique|int[eé]rieure|routi[eè]re)|ordre public|prison|p[eé]nitentiaire|drogue|crimin/],
  ['logement', 'Logement et urbanisme', /logement|loyer|urbanisme|b[aâ]timent|copropri/],
  ['education', 'Éducation et jeunesse', /enseignement|[eé]ducation|[eé]cole|scolaire|jeunesse|enfan|universit|recherche/],
  ['environnement', 'Environnement et énergie', /environnement|[eé]nergie|climat|\beau\b|biodiversit|pollution|d[eé]chets|nucl[eé]aire|[eé]lectricit/],
  ['transports', 'Transports', /transport|ferroviaire|routes|a[eé]rien|automobile|sncf/],
  ['numerique', 'Numérique et télécoms', /num[eé]rique|t[eé]l[eé]com|internet|donn[eé]es|intelligence artificielle|cyber|postes/],
  ['collectivites', 'Collectivités et territoires', /collectivit|communes|d[eé]partements|r[eé]gions|[eé]lus|outre-mer|am[eé]nagement du territoire|ruralit/],
  ['culture', 'Culture, sport et médias', /culture|patrimoine|sport|audiovisuel|presse|cin[eé]ma|m[eé]dias/],
  ['institutions', 'Institutions et vie publique', /constitution|[eé]lection|[eé]lectoral|institutions|parlement|fonction publique|administration/],
  ['international', 'Europe et international', /europ|affaires [eé]trang[eè]res|international|diplomat|coop[eé]ration/],
  ['economie', 'Économie et commerce', /commerce|consommation|[eé]conomi|industrie|banques|assurance|tourisme|artisanat/],
  ['social', 'Solidarité et famille', /famille|pauvret|solidarit|action sociale|prestations|femmes|[eé]galit/],
];
const themeDe = (s) => { const t = String(s ?? '').toLowerCase(); for (const [id, , re] of THEMES) if (re.test(t)) return id; return null; };

const SORTS = { 'Adopté': 'adopte', 'Rejeté': 'rejete', 'Retiré': 'retire', 'Tombé': 'tombe', 'Non soutenu': 'nonSoutenu' };
function etatAmendement(cy) {
  const sort = txt(cy?.sort);
  if (SORTS[sort]) return SORTS[sort];
  const etat = txt(cy?.etatDesTraitements?.etat?.libelle);
  if (/irrecevable/i.test(etat)) return 'irrecevable';
  if (/retir/i.test(etat)) return 'retire';
  return 'aExaminer';
}

export function construireActivite({ raw = RAW, out = OUT, deputes, titresDossiers = new Map() } = {}) {
  const ids = new Set(deputes ?? []);
  const parDep = new Map();
  const dep = (id) => {
    if (!parDep.has(id)) parDep.set(id, { amendements: [], questions: [], propositions: [], themes: new Map() });
    return parDep.get(id);
  };
  const noteTheme = (d, theme, type) => { if (!theme) return; const t = d.themes.get(theme) ?? { n: 0, amendements: 0, questions: 0, propositions: 0 }; t.n++; t[type]++; d.themes.set(theme, t); };

  // Dossiers : titres et propositions de loi déposées par chaque député.
  const docVersDossier = new Map();
  for (const p of fichiers(path.join(raw, 'dossiers'))) {
    const j = lire(p); const d = j?.dossierParlementaire; if (!d) continue;
    const uid = txt(d.uid);
    const titre = String(d.titreDossier?.titre ?? '');
    if (titre) titresDossiers.set(uid, titre.charAt(0).toUpperCase() + titre.slice(1));
    const pile = arr(d.actesLegislatifs?.acteLegislatif);
    while (pile.length) { const a = pile.pop(); if (a?.texteAssocie) docVersDossier.set(txt(a.texteAssocie), uid); pile.push(...arr(a?.actesLegislatifs?.acteLegislatif)); }
    const proc = String(d.procedureParlementaire?.libelle ?? '');
    if (!/proposition de loi/i.test(proc) && !/^proposition de loi/i.test(titre)) continue;
    const auteurs = arr(d.initiateur?.acteurs?.acteur).map((a) => txt(a.acteurRef)).filter(Boolean);
    const date = String(JSON.stringify(d.actesLegislatifs ?? {}).match(/"dateActe":"(\d{4}-\d{2}-\d{2})/)?.[1] ?? '');
    for (const a of auteurs.slice(0, 1)) {
      if (ids.size && !ids.has(a)) continue;
      const x = dep(a);
      x.propositions.push({ dossier: uid, titre, date });
      noteTheme(x, themeDe(titre), 'propositions');
    }
  }

  // Amendements.
  let nAm = 0;
  for (const p of fichiers(path.join(raw, 'amendements'))) {
    const a = lire(p)?.amendement; if (!a) continue;
    nAm++;
    const auteur = txt(a.signataires?.auteur?.acteurRef);
    const cos = arr(a.signataires?.cosignataires?.acteurRef).map(txt).filter(Boolean);
    const cy = a.cycleDeVie ?? {};
    const etat = etatAmendement(cy);
    const doc = txt(a.texteLegislatifRef);
    const dossier = docVersDossier.get(doc) ?? (p.match(/(DLR\w+)/)?.[1] ?? '');
    const div = a.pointeurFragmentTexte?.division ?? {};
    const organe = String(a.uid).match(/PO(\d+)/)?.[0] ?? '';
    const base = {
      uid: txt(a.uid), numero: txt(a.identification?.numeroLong), date: String(cy.dateDepot ?? '').slice(0, 10), dossier, etat,
      article: txt(div.articleDesignationCourte) || txt(div.titre), seance: organe === 'PO838901',
      objet: propre(a.corps?.contenuAuteur?.exposeSommaire, 160),
    };
    const theme = themeDe(base.objet) ?? themeDe(titresDossiers.get(dossier) ?? '');
    if (auteur && (!ids.size || ids.has(auteur))) { const d = dep(auteur); d.amendements.push({ ...base, role: 'A' }); noteTheme(d, theme, 'amendements'); }
    for (const c of cos) if (!ids.size || ids.has(c)) dep(c).amendements.push({ ...base, role: 'C' });
  }

  // Questions écrites, orales sans débat, au Gouvernement.
  const TYPES = [['questions_ecrites', 'QE'], ['qosd', 'QOSD'], ['qag', 'QG']];
  let nQ = 0;
  for (const [dir, type] of TYPES) {
    for (const p of fichiers(path.join(raw, dir))) {
      const q = lire(p)?.question; if (!q) continue;
      nQ++;
      const auteur = txt(q.auteur?.identite?.acteurRef);
      if (!auteur || (ids.size && !ids.has(auteur))) continue;
      const numero = txt(q.identifiant?.numero);
      const rubrique = txt(q.indexationAN?.rubrique);
      const analyse = arr(q.indexationAN?.analyses?.analyse).map(txt).join(' ; ');
      const tq = arr(q.textesQuestion?.texteQuestion)[0];
      const tr = arr(q.textesReponse?.texteReponse)[0];
      const date = String(tq?.infoJO?.dateJO ?? tr?.infoJO?.dateJO ?? '').slice(0, 10);
      const d = dep(auteur);
      d.questions.push({
        uid: txt(q.uid), type, numero, date, rubrique, analyse,
        ministere: txt(q.minAttribs?.minAttrib?.denomination?.abrege) || txt(q.minInt?.abrege),
        // Pour une question au Gouvernement ou orale, le « texte de réponse » est l'échange en séance.
        texte: tq ? propre(tq.texte, 1500) : '',
        reponse: tr ? propre(tr.texte, 2500) : '',
        dateReponse: tr ? String(tr.infoJO?.dateJO ?? '').slice(0, 10) : '',
        retiree: /retir|caduc/i.test(String(q.cloture?.libelleCloture ?? q.cloture?.codeCloture ?? '')),
        url: `https://questions.assemblee-nationale.fr/q17/17-${numero}${type}.htm`,
      });
      noteTheme(d, themeDe(rubrique + ' ' + analyse), 'questions');
    }
  }

  // Écriture : un fichier par député, plus un résumé chiffré pour toutes les fiches.
  fs.mkdirSync(path.join(out, 'activite'), { recursive: true });
  const resume = {};
  const compte = (l, role) => { const x = l.filter((a) => !role || a.role === role); const c = { total: x.length }; for (const k of ['adopte', 'rejete', 'retire', 'tombe', 'nonSoutenu', 'irrecevable', 'aExaminer']) c[k] = x.filter((a) => a.etat === k).length; return c; };
  for (const [id, d] of parDep) {
    d.amendements.sort((a, b) => (a.date < b.date ? 1 : -1));
    d.questions.sort((a, b) => (a.date < b.date ? 1 : -1));
    d.propositions.sort((a, b) => (a.date < b.date ? 1 : -1));
    // Poids : une question ou une proposition de loi compte davantage qu'un amendement isolé.
    const themes = [...d.themes].map(([theme, v]) => ({ theme, nom: THEMES.find((t) => t[0] === theme)[1], ...v, score: v.questions * 3 + v.propositions * 5 + v.amendements }))
      .sort((a, b) => b.score - a.score);
    const qe = d.questions.filter((q) => q.type === 'QE');
    const stats = {
      amendements: { auteur: compte(d.amendements, 'A'), cosigne: compte(d.amendements, 'C') },
      questionsEcrites: qe.length, questionsEcritesRepondues: qe.filter((q) => q.reponse).length,
      qosd: d.questions.filter((q) => q.type === 'QOSD').length, qag: d.questions.filter((q) => q.type === 'QG').length,
      propositions: d.propositions.length,
    };
    resume[id] = { ...stats, themes: themes.slice(0, 6).map((t) => ({ theme: t.theme, nom: t.nom, n: t.n, score: t.score })) };
    fs.writeFileSync(path.join(out, 'activite', `${id}.json`), JSON.stringify({
      id, genereLe: new Date().toISOString(), stats, themes,
      // Amendements : les 400 plus récents en tant qu'auteur principal et les 200 plus récents cosignés.
      amendements: [...d.amendements.filter((a) => a.role === 'A').slice(0, 300), ...d.amendements.filter((a) => a.role === 'C').slice(0, 100)],
      propositions: d.propositions,
      titres: Object.fromEntries([...new Set(d.amendements.slice(0, 600).map((a) => a.dossier).concat(d.propositions.map((p) => p.dossier)))].filter(Boolean).map((k) => [k, titresDossiers.get(k) ?? ''])),
    }));
  }
  fs.mkdirSync(path.join(out, 'questions'), { recursive: true });
  for (const [id, d] of parDep) fs.writeFileSync(path.join(out, 'questions', `${id}.json`), JSON.stringify({ id, questions: d.questions.slice(0, 250) }));
  fs.writeFileSync(path.join(out, 'activite-resume.json'), JSON.stringify({ genereLe: new Date().toISOString(), amendements: nAm, questions: nQ, deputes: resume }));
  console.log(`Activité : ${nAm} amendements, ${nQ} questions, ${parDep.size} députés.`);
  return resume;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = lire(path.join(OUT, 'hemicycle.json'));
  construireActivite({ deputes: h?.deputes?.map((d) => d.id) });
}

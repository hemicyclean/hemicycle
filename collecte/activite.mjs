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
export const ETATS = ['adopte', 'rejete', 'retire', 'tombe', 'nonSoutenu', 'irrecevable', 'nonExamine', 'aExaminer', 'depose', 'nonConfirme'];
export const COLONNES = ['uid', 'numero', 'date', 'dossier', 'texte', 'article', 'organe', 'etat', 'raison', 'dateEtat', 'heure', 'detail', 'organeId', 'objet'];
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
export const themeDe = (s) => { const t = String(s ?? '').toLowerCase(); for (const [id, , re] of THEMES) if (re.test(t)) return id; return null; };

// Sort officiel d'un amendement. Aucun statut par défaut : un amendement sans sort officiel
// est ensuite classé selon l'avancement réel de la lecture (voir situer()).
const SORTS = { 'Adopté': 'adopte', 'Rejeté': 'rejete', 'Retiré': 'retire', 'Tombé': 'tombe', 'Non soutenu': 'nonSoutenu' };
// Motifs officiels d'irrecevabilité (sous-état publié par l'Assemblée) → code de raison.
const IRRECEVABILITES = [
  [/^charge/i, 'irr-charge'], [/gage/i, 'irr-gage'], [/cr[ée]dits/i, 'irr-credits'], [/cavalier social/i, 'irr-cavalier-social'], [/cavalier budg/i, 'irr-cavalier-budgetaire'],
  [/cavalier/i, 'irr-cavalier'], [/entonnoir/i, 'irr-entonnoir'], [/sous-amendement/i, 'irr-sous-amendement'], [/doublon/i, 'irr-doublon'], [/satisfait|inop[ée]rant/i, 'irr-satisfait'],
  [/hors champ/i, 'irr-hors-champ'], [/hors-d[ée]lai/i, 'irr-delai'], [/injonction/i, 'irr-injonction'], [/ordre du jour/i, 'irr-odj'], [/r[ée]glementaire/i, 'irr-reglementaire'],
  [/loi organique/i, 'irr-organique'], [/domaine de la loi/i, 'irr-domaine'], [/habilitation/i, 'irr-habilitation'], [/trait[ée]/i, 'irr-traite'],
  [/premi[eè]re partie|seconde partie|lolf/i, 'irr-lolf'],
];
function sortOfficiel(cy) {
  const sort = txt(cy?.sort);
  const etat = txt(cy?.etatDesTraitements?.etat?.libelle);
  const sous = txt(cy?.etatDesTraitements?.sousEtat?.libelle);
  if (SORTS[sort]) return { etat: SORTS[sort], raison: sort === 'Retiré' ? 'retire-auteur' : sort === 'Non soutenu' ? 'non-soutenu' : sort === 'Tombé' ? 'tombe' : '', dateSort: String(cy?.dateSort ?? '').slice(0, 10) };
  if (/^retir/i.test(etat)) return { etat: 'retire', raison: /avant publication/i.test(sous) ? 'retire-avant-publication' : 'retire-auteur' };
  if (/irrecevable/i.test(etat)) { const r = IRRECEVABILITES.find(([re]) => re.test(sous)); return { etat: 'irrecevable', raison: r ? r[1] : /40/.test(etat) ? 'irr-40' : 'irr-autre', detail: sous }; }
  if (/effac/i.test(etat)) return { etat: 'retire', raison: 'efface' };
  return null; // pas de sort officiel : à situer selon l'avancement de la lecture
}

const TYPES_DOC = { PION: 'ppl', PNRE: 'ppr', RAPP: 'rapport', RINF: 'rinf', AVIS: 'avis' };
const lienDossier = (d) => (d ? `https://www.assemblee-nationale.fr/dyn/17/dossiers/${d}` : '');
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Précision lisible : PPL constitutionnelle, PPR européenne, commission d'enquête, rapport d'enquête…
function natureDoc(type, sousType, formule, titreDossier) {
  const s = `${sousType} ${formule}`;
  if (type === 'ppl') return /constitutionnelle/i.test(s) ? 'constitutionnelle' : /organique/i.test(s) ? 'organique' : '';
  if (type === 'ppr') return /34-1/.test(s) ? 'article 34-1' : /europ/i.test(s) ? 'européenne' : /commission d'enqu[êe]te/i.test(s) ? "création d'une commission d'enquête" : /r[èe]glement/i.test(s) ? 'modification du Règlement' : /haute cour|mise en accusation/i.test(s) ? 'mise en accusation' : '';
  if (type === 'rapport') return /enqu[êe]te/i.test(s) ? "commission d'enquête" : /151-5/.test(s) ? 'application de la loi' : /p[ée]tition/i.test(s) ? 'pétition' : /office/i.test(s) ? 'office parlementaire' : '';
  if (type === 'rinf') return /budg/i.test(s) ? 'contrôle budgétaire' : /mission/i.test(s) ? "mission d'information" : /union europ|europ/i.test(s) ? 'affaires européennes' : /application des lois|145-7/i.test(s) ? 'application des lois' : /OPECST/i.test(s) ? 'OPECST' : '';
  return '';
}

export const SOMMEIL = new Set(['jamais-discute', 'non-atteint', 'discussion-inachevee', 'niche-terminee', 'texte-retire']);
const joursAvant = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

export function construireActivite({ raw = RAW, out = OUT, deputes, agenda = [], titresDossiers = new Map() } = {}) {
  const ids = new Set(deputes ?? []);
  const parDep = new Map();
  const dep = (id) => {
    if (!parDep.has(id)) parDep.set(id, { amendements: [], questions: [], propositions: [], documents: [], themes: new Map() });
    return parDep.get(id);
  };
  const noteTheme = (d, theme, type) => { if (!theme) return; const t = d.themes.get(theme) ?? { n: 0, amendements: 0, questions: 0, propositions: 0 }; t.n++; t[type]++; d.themes.set(theme, t); };

  // Dossiers : titres, actes datés (pour situer chaque lecture), documents et propositions de loi.
  const docVersDossier = new Map();
  const documents = [];
  const actesParDossier = new Map();
  const infosDossiers = new Map();
  for (const p of fichiers(path.join(raw, 'dossiers'))) {
    const j = lire(p);
    // Fichiers « document » : lien officiel document → dossier (le plus fiable).
    if (j?.document) { const doc = j.document; const dr = txt(doc.dossierRef); if (dr) docVersDossier.set(txt(doc.uid), dr); documents.push(doc); continue; }
    const d = j?.dossierParlementaire; if (!d) continue;
    const uid = txt(d.uid);
    const titre = String(d.titreDossier?.titre ?? '');
    if (titre) titresDossiers.set(uid, titre.charAt(0).toUpperCase() + titre.slice(1));
    // Auteur (premier député initiateur) et nature du texte, pour situer chaque amendement.
    infosDossiers.set(uid, { auteur: arr(d.initiateur?.acteurs?.acteur).map((a) => txt(a.acteurRef)).find((x) => /^PA/.test(x)) ?? '', nature: String(d.procedureParlementaire?.libelle ?? '') });
    const actes = [];
    const pile = [...arr(d.actesLegislatifs?.acteLegislatif)];
    while (pile.length) {
      const a = pile.pop(); if (!a) continue;
      for (const k of ['texteAssocie', 'texteAdopte']) if (txt(a[k]) && !docVersDossier.has(txt(a[k]))) docVersDossier.set(txt(a[k]), uid);
      const code = txt(a.codeActe);
      if (code) actes.push({ code, prefixe: code.split('-')[0], date: String(a.dateActe ?? '').slice(0, 10), docs: [txt(a.texteAssocie), txt(a.texteAdopte)].filter(Boolean), statut: String(a.statutConclusion?.libelle ?? a.decision?.libelle ?? '') });
      pile.push(...arr(a?.actesLegislatifs?.acteLegislatif));
    }
    actesParDossier.set(uid, actes.sort((x, y) => (x.date < y.date ? -1 : 1)));
  }

  // Propositions de loi et de résolution (auteur ou cosignataire) et rapports (rapporteur),
  // tirés des documents parlementaires. Les rapports budgétaires sont découpés en tomes et
  // annexes : on retient la partie la plus large dont le député est l'auteur.
  for (const doc of documents) {
    const type = TYPES_DOC[txt(doc.classification?.type?.code)]; if (!type) continue;
    if ((type === 'ppl' || type === 'ppr') && txt(doc.classification?.famille?.depot?.code) !== 'INITDEP') continue;
    const dossier = txt(doc.dossierRef);
    const titreDossier = titresDossiers.get(dossier) ?? '';
    const sousType = txt(doc.classification?.sousType?.libelle);
    const formule = txt(doc.notice?.formule);
    const base = {
      uid: txt(doc.uid), type, nature: natureDoc(type, sousType, formule, titreDossier), dossier,
      numero: txt(doc.notice?.numNotice), date: txt(doc.cycleDeVie?.chrono?.dateDepot).slice(0, 10),
      titre: majuscule(txt(doc.titres?.titrePrincipalCourt) || txt(doc.titres?.titrePrincipal)),
      budget: /loi de finances|financement de la s[ée]curit[ée] sociale|r[ée]sultats de la gestion|contr[ôo]le budg[ée]taire|approbation des comptes/i.test(`${formule} ${sousType} ${titreDossier} ${txt(doc.titres?.titrePrincipal)}`),
    };
    const vus = new Set();
    const parcourir = (n, chemin) => {
      const auteurs = arr(n.auteurs?.auteur).map((a) => a.acteur).filter(Boolean);
      const enfants = arr(n.divisions?.division);
      for (const a of auteurs) {
        const id = txt(a.acteurRef); if (!id || vus.has(id) || (ids.size && !ids.has(id))) continue;
        const partout = !enfants.length || enfants.every((e) => arr(e.auteurs?.auteur).some((x) => txt(x.acteur?.acteurRef) === id));
        if (!partout) continue;
        vus.add(id);
        const role = type === 'ppl' || type === 'ppr' ? 'auteur' : txt(a.qualite) || 'rapporteur';
        const uid = txt(n.uid) || base.uid;
        dep(id).documents.push({ ...base, uid, role, partie: chemin.join(' · '), lien: enfants.length ? lienDossier(dossier) : `https://www.assemblee-nationale.fr/dyn/docs/${uid}.raw` });
        noteTheme(dep(id), themeDe(`${base.titre} ${titreDossier} ${chemin.join(' ')}`), 'propositions');
      }
      for (const e of enfants) {
        // Titre de la partie (mission budgétaire…), sans répéter le titre générique du texte.
        const generique = (t) => !t || /^(rapport sur le )?(projet|proposition) de loi (de finances|de financement)[^.]*?\d{4}\.?$/i.test(t.trim()) || t.trim().toLowerCase() === base.titre.toLowerCase();
        const titre = [txt(e.titres?.titrePrincipalCourt), txt(e.titres?.titrePrincipal)].find((t) => !generique(t)) ?? '';
        parcourir(e, [...chemin, [txt(e.denominationStructurelle), majuscule(titre.replace(/\.$/, ''))].filter(Boolean).join(' : ')]);
      }
    };
    parcourir(doc, []);
    if (type === 'ppl' || type === 'ppr') for (const c of arr(doc.coSignataires?.coSignataire)) {
      const id = txt(c.acteur?.acteurRef); if (!id || vus.has(id) || (ids.size && !ids.has(id)) || !nul(c.dateRetraitCosignature) && txt(c.dateRetraitCosignature)) continue;
      vus.add(id); dep(id).documents.push({ ...base, role: 'cosignataire', partie: '', lien: `https://www.assemblee-nationale.fr/dyn/docs/${base.uid}.raw` });
    }
  }

  // Séances passées où chaque texte était inscrit (agenda complet de la législature).
  const seancesInscrites = new Map();
  for (const p of fichiers(path.join(raw, 'agenda'))) {
    const r = lire(p)?.reunion; if (!r) continue;
    const brut = JSON.stringify(r);
    if (!/PO838901/.test(brut) && !/seance/i.test(String(r['@xsi:type'] ?? ''))) continue;
    if (/annul/i.test(String(r.cycleDeVie?.etat ?? ''))) continue;
    const date = String(r.timeStampDebut ?? '').slice(0, 10);
    for (const dl of new Set(brut.match(/DLR5L17N\d+/g) ?? [])) { const l = seancesInscrites.get(dl) ?? []; l.push(date); seancesInscrites.set(dl, l); }
  }

  // Situe un amendement sans sort officiel d'après l'avancement réel de la lecture du texte.
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const agendaFutur = (agenda ?? []).filter((e) => e.date >= aujourdhui && e.etat !== 'annulee');
  function situer({ dossier, doc, seance, organe, date }) {
    const actes = actesParDossier.get(dossier) ?? [];
    if (!actes.length) return { etat: 'nonConfirme', raison: 'dossier-inconnu' };
    // Lecture concernée : celle de l'acte qui cite le document amendé, sinon la dernière lecture
    // de l'Assemblée ouverte à la date de dépôt.
    const cite = actes.find((a) => a.docs.includes(doc));
    const avant = actes.filter((a) => a.date && a.date <= date && /^AN|^CMP/.test(a.prefixe));
    const lecture = cite?.prefixe ?? avant[avant.length - 1]?.prefixe;
    const apres = actes.filter((a) => a.date >= date);
    const dans = apres.filter((a) => a.prefixe === lecture);
    const suite = apres.find((a) => a.prefixe !== lecture && a.date > date);
    if (seance) {
      const dgvt = dans.find((a) => /DGVT/.test(a.code));
      if (dgvt) return { etat: 'nonExamine', raison: '49-3', date: dgvt.date };
      const motion = dans.find((a) => /MOTION/.test(a.code) && /adopt/i.test(a.statut));
      if (motion) return { etat: 'nonExamine', raison: 'motion-rejet', date: motion.date };
      const vote = dans.find((a) => /DEBATS-DEC/.test(a.code));
      // Texte rejeté (vote sur l'ensemble ou sur la première partie d'un budget, motion de rejet) :
      // les amendements encore en attente n'ont jamais été appelés.
      if (vote && /rejet/i.test(vote.statut)) return { etat: 'nonExamine', raison: 'texte-rejete', date: vote.date };
      if (vote && /consid[ée]r[ée] comme adopt/i.test(vote.statut)) return { etat: 'nonExamine', raison: '49-3', date: vote.date };
      if (vote) return { etat: 'nonConfirme', raison: 'lecture-votee-sans-sort', date: vote.date };
      if (suite) return { etat: 'nonConfirme', raison: 'lecture-terminee-sans-sort', date: suite.date };
      const discussion = dans.filter((a) => /DEBATS-SEANCE/.test(a.code)).pop();
      const prevu = agendaFutur.find((e) => e.organe === 'seance' && (e.textes ?? [e.texte]).includes(dossier));
      // Texte de nouveau inscrit après un premier passage manqué : l'amendement redevient d'actualité.
      const dejaInscrit = (seancesInscrites.get(dossier) ?? []).some((x) => x >= date && x < aujourdhui) || date < joursAvant(aujourdhui, 14);
      if (prevu) return { etat: 'aExaminer', raison: dejaInscrit ? 'reinscrit' : 'inscrit', date: prevu.date, heure: prevu.heure };
      if (discussion && discussion.date < aujourdhui) return { etat: 'nonExamine', raison: 'discussion-inachevee', date: discussion.date };
      // Inscrit à l'ordre du jour d'une séance passée, mais jamais discuté.
      const inscrit = (seancesInscrites.get(dossier) ?? []).filter((x) => x >= date && x < aujourdhui).pop();
      if (inscrit) return { etat: 'nonExamine', raison: 'non-atteint', date: inscrit };
      // Un amendement de séance ne peut être déposé que pour un texte inscrit à l'ordre du jour.
      // Commission terminée, aucune discussion en séance enregistrée depuis plus de deux semaines :
      // le texte n'a pas été appelé (journée réservée achevée avant lui, ordre du jour modifié…).
      const rapport = dans.some((a) => /COM-FOND-RAPPORT/.test(a.code)) || actes.some((a) => a.prefixe === lecture && /COM-FOND-RAPPORT/.test(a.code));
      if (rapport && date < joursAvant(aujourdhui, 14)) return { etat: 'nonExamine', raison: 'jamais-discute', date };
      return { etat: 'depose', raison: 'non-programme' };
    }
    const fin = dans.find((a) => /COM-FOND-RAPPORT|COM-FOND-REUNION|DEBATS-SEANCE|DEBATS-DEC/.test(a.code) && a.date >= date);
    if (fin || suite) return { etat: 'nonConfirme', raison: 'commission-terminee-sans-sort', date: (fin ?? suite).date };
    const prevu = agendaFutur.find((e) => e.organe === organe && (e.textes ?? [e.texte]).includes(dossier));
    if (prevu) return { etat: 'aExaminer', raison: 'inscrit', date: prevu.date, heure: prevu.heure };
    return { etat: 'depose', raison: 'non-programme' };
  }

  // Amendements.
  let nAm = 0;
  const adoptes = [];
  for (const p of fichiers(path.join(raw, 'amendements'))) {
    const a = lire(p)?.amendement; if (!a) continue;
    nAm++;
    const auteur = txt(a.signataires?.auteur?.acteurRef);
    const cos = arr(a.signataires?.cosignataires?.acteurRef).map(txt).filter(Boolean);
    const cy = a.cycleDeVie ?? {};
    const doc = txt(a.texteLegislatifRef);
    // Rattachement : document officiel → dossier ; à défaut, dossier du répertoire de l'open data
    // (sauf le répertoire « incorrect_data », signalé incohérent par l'Assemblée elle-même).
    const dossier = docVersDossier.get(doc) ?? (/incorrect_data/.test(p) ? '' : (p.match(/(DLR\w+)/)?.[1] ?? ''));
    const div = a.pointeurFragmentTexte?.division ?? {};
    const organe = String(a.uid).match(/PO\d+/)?.[0] ?? '';
    const seance = organe === 'PO838901';
    const date = txt(cy.dateDepot).slice(0, 10) || txt(cy.datePublication).slice(0, 10);
    const off = sortOfficiel(cy);
    const sit = off ?? (dossier ? situer({ dossier, doc, seance, organe, date }) : { etat: 'nonConfirme', raison: 'dossier-inconnu' });
    const numDoc = (doc.match(/B(TC)?(\d+)/) ?? []);
    const ligne = [
      txt(a.uid), txt(a.identification?.numeroLong), date, dossier, numDoc[2] ? `${numDoc[1] ? 'texte de commission ' : ''}n° ${numDoc[2]}` : '',
      txt(div.articleDesignationCourte) || txt(div.titre), seance ? 'S' : 'C', sit.etat, sit.raison ?? '', sit.date ?? sit.dateSort ?? '', sit.heure ?? '', sit.detail ?? '', organe,
    ];
    const objet = propre(a.corps?.contenuAuteur?.exposeSommaire, 320);
    const theme = themeDe(objet) ?? themeDe(titresDossiers.get(dossier) ?? '');
    if (sit.etat === 'adopte') adoptes.push([ligne[0], ligne[1], [sit.dateSort, sit.date, date].find((x) => /^\d{4}-\d\d-\d\d$/.test(String(x ?? ''))) ?? '', dossier, titresDossiers.get(dossier) ?? '', auteur, organe, objet.slice(0, 240)]);
    if (auteur && (!ids.size || ids.has(auteur))) { const d = dep(auteur); d.amendements.push({ ligne: [...ligne, objet], role: 'A', etat: sit.etat, raison: sit.raison, dossier, date }); noteTheme(d, theme, 'amendements'); }
    for (const c of cos) if (!ids.size || ids.has(c)) dep(c).amendements.push({ ligne: [...ligne, ''], role: 'C', etat: sit.etat, raison: sit.raison, dossier, date });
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
  fs.mkdirSync(path.join(out, 'amendements'), { recursive: true });
  fs.mkdirSync(path.join(out, 'documents'), { recursive: true });
  const resume = {};
  // « En sommeil » : non examinés parce que le texte n'a pas (encore) été discuté. Comptés à part :
  // ils ne disent rien du travail de l'auteur et reviennent « à examiner » si le texte est réinscrit.
  const compte = (l, role) => { const x = l.filter((a) => !role || a.role === role); const c = { total: x.length, sommeil: x.filter((a) => SOMMEIL.has(a.raison)).length }; for (const k of ETATS) c[k] = x.filter((a) => a.etat === k && !SOMMEIL.has(a.raison)).length; return c; };
  for (const [id, d] of parDep) {
    const vusAm = new Map();
    for (const a of d.amendements) { const k = `${a.role}|${a.dossier}|${a.ligne[COLONNES.indexOf('organeId')]}|${a.ligne[1]}`; const prec = vusAm.get(k); if (!prec || (/BTC/.test(a.ligne[0]) && !/BTC/.test(prec.ligne[0]))) vusAm.set(k, a); }
    d.amendements = [...vusAm.values()];
    d.amendements.sort((a, b) => (a.date < b.date ? 1 : -1));
    d.questions.sort((a, b) => (a.date < b.date ? 1 : -1));
    d.documents.sort((a, b) => (a.date < b.date ? 1 : -1));
    const prem = (t) => d.documents.filter((x) => x.type === t && x.role === 'auteur');
    d.propositions = prem('ppl').map((x) => ({ dossier: x.dossier, titre: x.titre, date: x.date }));
    // Poids : une question ou une proposition de loi compte davantage qu'un amendement isolé.
    const themes = [...d.themes].map(([theme, v]) => ({ theme, nom: THEMES.find((t) => t[0] === theme)[1], ...v, score: v.questions * 3 + v.propositions * 5 + v.amendements }))
      .sort((a, b) => b.score - a.score);
    const qe = d.questions.filter((q) => q.type === 'QE');
    const stats = {
      amendements: { auteur: compte(d.amendements, 'A'), cosigne: compte(d.amendements, 'C') },
      questionsEcrites: qe.length, questionsEcritesRepondues: qe.filter((q) => q.reponse).length,
      qosd: d.questions.filter((q) => q.type === 'QOSD').length, qag: d.questions.filter((q) => q.type === 'QG').length,
      propositions: d.propositions.length,
      ppr: prem('ppr').length,
      cosignees: d.documents.filter((x) => x.role === 'cosignataire').length,
      rapports: d.documents.filter((x) => /rapport|rinf|avis/.test(x.type)).length,
      rapportsBudget: d.documents.filter((x) => /rapport|rinf|avis/.test(x.type) && x.budget).length,
    };
    resume[id] = { ...stats, themes: themes.slice(0, 6).map((t) => ({ theme: t.theme, nom: t.nom, n: t.n, score: t.score })) };
    fs.writeFileSync(path.join(out, 'activite', `${id}.json`), JSON.stringify({
      id, genereLe: new Date().toISOString(), stats, themes,
      propositions: d.propositions,
    }));
    fs.writeFileSync(path.join(out, 'documents', `${id}.json`), JSON.stringify({ id, titres: Object.fromEntries([...new Set(d.documents.map((x) => x.dossier))].filter(Boolean).map((k) => [k, titresDossiers.get(k) ?? ''])), documents: d.documents }));
    // Tous les amendements, sans limite : fichier séparé chargé à la demande. Un même amendement
    // publié deux fois (texte initial et texte de la commission) n'est gardé qu'une fois.
    const dossiersAm = [...new Set(d.amendements.map((a) => a.dossier))].filter(Boolean);
    fs.writeFileSync(path.join(out, 'amendements', `${id}.json`), JSON.stringify({
      id, genereLe: new Date().toISOString(), colonnes: COLONNES,
      titres: Object.fromEntries(dossiersAm.map((k) => [k, titresDossiers.get(k) ?? ''])),
      textes: Object.fromEntries(dossiersAm.map((k) => [k, infosDossiers.get(k) ?? { auteur: '', nature: '' }])),
      auteur: d.amendements.filter((a) => a.role === 'A').map((a) => a.ligne),
      cosigne: d.amendements.filter((a) => a.role === 'C').map((a) => a.ligne),
    }));
  }
  fs.mkdirSync(path.join(out, 'questions'), { recursive: true });
  for (const [id, d] of parDep) fs.writeFileSync(path.join(out, 'questions', `${id}.json`), JSON.stringify({ id, questions: d.questions.slice(0, 250) }));
  // Index de recherche : amendements adoptés de la législature (recherche par sujet).
  fs.mkdirSync(path.join(out, 'index'), { recursive: true });
  adoptes.sort((a, b) => (a[2] < b[2] ? 1 : -1));
  fs.writeFileSync(path.join(out, 'index', 'amendements-adoptes.json'), JSON.stringify({ genereLe: new Date().toISOString(), colonnes: ['uid', 'numero', 'date', 'dossier', 'texte', 'auteur', 'organe', 'objet'], lignes: adoptes }));
  fs.writeFileSync(path.join(out, 'activite-resume.json'), JSON.stringify({ genereLe: new Date().toISOString(), amendements: nAm, questions: nQ, deputes: resume }));
  console.log(`Activité : ${nAm} amendements, ${nQ} questions, ${parDep.size} députés.`);
  return resume;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = lire(path.join(OUT, 'hemicycle.json'));
  construireActivite({ deputes: h?.deputes?.map((d) => d.id), agenda: h?.agenda ?? [] });
}

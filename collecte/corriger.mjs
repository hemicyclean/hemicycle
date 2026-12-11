// Vérification et correction des statuts, à chaque passage de la collecte.
// node collecte/corriger.mjs <raw> <out>
//
// Les données ouvertes de l'Assemblée arrivent avec un ou plusieurs jours de retard. Pour ne
// jamais laisser un statut faux (« à examiner » après la fin d'une niche, par exemple), ce script :
// 1. tient un JOURNAL du direct officiel (eLiasse : sort de chaque amendement en séance, publié
//    dans la minute), conservé d'un passage à l'autre (out/memoire/journal.json) ;
// 2. conclut les journées de séance passées que les données ouvertes n'ont pas encore traitées :
//    textes retirés, non atteints, examen terminé dont le résultat reste à publier ;
// 3. corrige le statut des amendements de séance (sort officiel eLiasse, ou situation de fin de
//    journée), sans jamais inventer un sort : à défaut, « en attente de confirmation officielle » ;
// 4. archive chaque journée (out/memoire/journees/<date>.json) et l'index des actualités ;
// 5. contrôle la cohérence de l'ensemble (out/controle.json), affiché dans l'appli.
import fs from 'node:fs';
import path from 'node:path';

const SEANCE = 'PO838901';
const lire = (p, defaut = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return defaut; } };
const ecrire = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o)); };
const ajouterJours = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const sortReel = (s) => (!s || /^aucun$/i.test(String(s).trim()) ? null : String(s));
const SOMMEIL = new Set(['jamais-discute', 'non-atteint', 'discussion-inachevee', 'niche-terminee', 'texte-retire']);
const ETATS = ['adopte', 'rejete', 'retire', 'tombe', 'nonSoutenu', 'irrecevable', 'nonExamine', 'aExaminer', 'depose', 'nonConfirme'];
const FINAL = new Set(['adopte', 'rejete', 'retire', 'tombe', 'nonSoutenu', 'irrecevable']);
export const SORT_VERS_ETAT = { 'Adopté': ['adopte', ''], 'Rejeté': ['rejete', ''], 'Tombé': ['tombe', 'tombe'], 'Non soutenu': ['nonSoutenu', 'non-soutenu'], 'Retiré': ['retire', 'retire-auteur'] };

/* ---------- 1. Journal du direct ---------- */
export function majJournal(precedent, examens, derouleurs, aujourdhui) {
  const j = { examens: { ...(precedent?.examens ?? {}) } };
  for (const e of examens ?? []) {
    if (e.organeRef !== SEANCE) continue;
    const d = derouleurs[e.uid];
    const ancien = j.examens[e.uid] ?? { vu: aujourdhui, sorts: {} };
    const sorts = { ...ancien.sorts };
    let total = ancien.total ?? 0;
    if (d?.places) {
      const am = d.places.flatMap((p) => p.amendements ?? []);
      total = am.length;
      for (const a of am) { const s = sortReel(a.sort); if (s) sorts[a.uid] = s; }
    }
    j.examens[e.uid] = { texte: e.texte?.uid, bibard: e.texte?.bibard, libelle: e.texte?.libelle, statut: e.statut, total, sorts, vu: ancien.vu, maj: aujourdhui };
  }
  // On garde 60 jours d'historique.
  for (const [k, v] of Object.entries(j.examens)) if (v.maj < ajouterJours(aujourdhui, -60)) delete j.examens[k];
  return j;
}

/* ---------- 2. Conclusion des journées passées ---------- */
/**
 * Pour une journée passée : retrouve le dernier texte effectivement discuté (résultat officiel ou
 * amendement dont le sort est publié). Avant lui, un texte quitté avec des amendements restants a
 * été retiré ; après lui, les textes n'ont pas été atteints. Rien n'est conclu sans signal.
 */
export function conclureJournee(j, examenDe, aujourdhui, futurs) {
  if (j.date >= aujourdhui) return j;
  const infos = j.textes.map((t) => {
    const ex = examenDe(t.id, t.titre);
    const examines = ex ? Object.keys(ex.sorts ?? {}).length : 0;
    return { ex, examines, restants: ex ? Math.max(0, (ex.total ?? 0) - examines) : undefined };
  });
  const actif = (t, i) => (t.resultat && ['adopte', 'rejete', 'interrompu', 'retire'].includes(t.resultat.statut) && t.resultat.date === j.date) || infos[i].examines > 0;
  let dernier = -1;
  j.textes.forEach((t, i) => { if (actif(t, i)) dernier = i; });
  const textes = j.textes.map((t, i) => {
    const inf = infos[i];
    const amendements = inf.ex ? { total: inf.ex.total ?? 0, sorts: compterSorts(inf.ex.sorts) } : undefined;
    const base = { ...t, ...(amendements ? { amendements } : {}) };
    if (t.resultat && t.resultat.statut !== 'interrompu' && t.resultat.statut !== 'nonExamine' && t.resultat.statut !== 'reporte') return base;
    if (dernier < 0) return base;
    const suite = futurs.get(t.id);
    if (i < dernier && inf.ex && inf.restants > 0) return { ...base, resultat: { statut: 'retire', date: j.date, detail: 'deduit', restants: inf.restants, ...(suite ? { suite: suite.date } : {}) } };
    if (i === dernier && inf.restants > 0 && !t.resultat) return { ...base, resultat: { statut: suite ? 'reporte' : 'interrompu', date: j.date, restants: inf.restants, ...(suite ? { suite: suite.date } : {}), ...(j.reserveA ? { fin: 'niche' } : {}) } };
    if (i > dernier && !(inf.examines > 0)) return { ...base, resultat: { statut: suite ? 'reporte' : 'nonExamine', date: j.date, ...(suite ? { suite: suite.date } : {}), ...(j.reserveA ? { fin: 'niche' } : {}) } };
    return base;
  });
  return { ...j, textes, verifie: true };
}
const compterSorts = (sorts) => { const c = {}; for (const s of Object.values(sorts ?? {})) c[s] = (c[s] ?? 0) + 1; return c; };

/* ---------- 3. Correction des amendements ---------- */
/** Nouveau statut d'un amendement de séance, ou null s'il n'y a rien à corriger. */
export function corrigerAmendement(a, { sortDe, journeeDe, futurs, aujourdhui }) {
  if (a.organeId !== SEANCE || FINAL.has(a.etat)) return null;
  const s = sortDe(a.uid);
  if (s && SORT_VERS_ETAT[s.sort]) {
    const [etat, raison] = SORT_VERS_ETAT[s.sort];
    return { etat, raison, dateEtat: s.date ?? a.dateEtat, detail: 'Sort publié en séance (eLiasse)' };
  }
  if (a.etat !== 'aExaminer' || !a.dateEtat || a.dateEtat >= aujourdhui) return null;
  // La séance prévue est passée sans sort connu pour cet amendement.
  const suite = futurs.get(a.dossier);
  if (suite) return { etat: 'aExaminer', raison: 'reinscrit', dateEtat: suite.date, heure: suite.heure ?? '' };
  const t = journeeDe(a.dateEtat, a.dossier);
  const r = t?.resultat;
  if (r?.statut === 'retire') return { etat: 'nonExamine', raison: 'texte-retire', dateEtat: a.dateEtat, heure: '' };
  if (r?.statut === 'nonExamine') return { etat: 'nonExamine', raison: r.fin === 'niche' ? 'niche-terminee' : 'non-atteint', dateEtat: a.dateEtat, heure: '' };
  if (r?.statut === 'interrompu') return { etat: 'nonExamine', raison: r.fin === 'niche' ? 'niche-terminee' : 'discussion-inachevee', dateEtat: a.dateEtat, heure: '' };
  if (r?.statut === 'adopte' || r?.statut === 'rejete') return { etat: 'nonConfirme', raison: 'lecture-votee-sans-sort', dateEtat: r.date, heure: '' };
  return { etat: 'nonConfirme', raison: 'en-attente', dateEtat: a.dateEtat, heure: '' };
}
export function compte(lignes, colonnes, role) {
  const k = (n) => colonnes.indexOf(n);
  const c = { total: lignes.length, sommeil: lignes.filter((l) => SOMMEIL.has(l[k('raison')])).length };
  for (const e of ETATS) c[e] = lignes.filter((l) => l[k('etat')] === e && !SOMMEIL.has(l[k('raison')])).length;
  void role; return c;
}

/* ---------- 4. Actualités ---------- */
const NOMBRES = ['', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq'];
/** Un événement parlementaire par journée de séance, avec un titre court et une phrase. */
export function evenement(j, agendaDuJour, scrutins = [], fil = []) {
  const points = agendaDuJour.flatMap((e) => e.points?.length ? e.points : [e.objet]);
  const motions = points.filter((p) => /motions? de censure/i.test(p));
  const disc = motions.filter((p) => !/^vote/i.test(p)); const nbMotions = disc.length ? disc.reduce((n, p) => n + (/deux motions/i.test(p) ? 2 : /trois motions/i.test(p) ? 3 : 1), 0) : motions.length;
  const compteT = {}; for (const t of j.textes) { const s = t.resultat?.statut ?? 'enAttente'; compteT[s] = (compteT[s] ?? 0) + 1; }
  const budget = j.textes.find((t) => /loi de finances|financement de la s[ée]curit[ée] sociale/i.test(t.titre));
  let type = 'seance'; let titre = 'Séance publique'; let phrase = '';
  if (j.reserveA) {
    type = 'niche'; titre = `Niche parlementaire · ${j.reserveA.replace(/^groupe /i, '')}`;
    phrase = `Journée réservée au groupe ${j.reserveA.replace(/^groupe /i, '')} : ${j.textes.length} texte${j.textes.length > 1 ? 's' : ''} inscrit${j.textes.length > 1 ? 's' : ''}.`;
  } else if (nbMotions) {
    const votes = scrutins.filter((x) => x.date === j.date && /motion de censure/i.test(x.objet));
    type = 'censure'; titre = `${NOMBRES[nbMotions] ?? nbMotions} motion${nbMotions > 1 ? 's' : ''} de censure`;
    if (votes.length) phrase = `Après le recours au 49.3, les députés ont examiné ${nbMotions > 1 ? `${NOMBRES[nbMotions].toLowerCase()} motions` : 'une motion'} de censure. ${votes.length > 1 ? 'Toutes deux' : 'Elle'} ${votes.every((x) => /rejet/i.test(x.resultat)) ? (votes.length > 1 ? 'ont été rejetées' : 'a été rejetée') : 'ont été votées'} : ${votes.map((x) => `${x.decompte?.[0] ?? '?'} voix pour`).join(' et ')} (majorité absolue requise).`;
    else phrase = /49[, ]*al(?:inéa|\.)? ?3|49\.3/i.test(motions.join(' ')) ? `Après le recours au 49.3${budget ? ` sur ${/s[ée]curit[ée] sociale/i.test(budget.titre) ? 'le budget de la Sécurité sociale' : 'le budget de l’État'}` : ''}, les députés examinent ${nbMotions > 1 ? `${NOMBRES[nbMotions].toLowerCase()} motions` : 'une motion'} de censure.` : 'Les députés examinent une motion de censure contre le Gouvernement.';
  } else if (budget) {
    type = 'budget'; titre = /s[ée]curit[ée] sociale/i.test(budget.titre) ? 'Projet de loi de financement de la sécurité sociale' : 'Projet de loi de finances';
    phrase = `${j.textes.length} texte${j.textes.length > 1 ? 's' : ''} à l’ordre du jour, dont ${budget.titre.replace(/^Projet de loi/, 'le projet de loi')}.`;
  } else {
    phrase = `${j.textes.length} texte${j.textes.length > 1 ? 's' : ''} à l’ordre du jour.`;
  }
  // Faits marquants publiés dans le fil officiel (49.3, motion déposée, résultat), conservés dans l'archive.
  const faits = (fil ?? []).filter((f) => f.date === j.date && (/^49\.3/.test(f.titre) || /^Motion de censure (déposée|rejetée|adoptée)/i.test(f.titre)))
    .map((f) => ({ id: f.id, date: f.date, heure: f.heure, type: /^49\.3/.test(f.titre) ? '493' : /déposée/i.test(f.titre) ? 'depot' : 'vote', titre: f.titre.replace(/^49\.3\s*:\s*le Gouvernement engage sa responsabilit[ée] sur le texte\s*:\s*/i, '49.3 sur : ').replace(/^Motion de censure déposée\s*:\s*/i, 'Motion de censure déposée contre : ').replace(/\s*:\s*La motion de censure.*$/, ''), lien: f.texte ? `/texte/${f.texte}` : f.lien }));
  return { date: j.date, type, titre, phrase, reserveA: j.reserveA, nbTextes: j.textes.length, compte: compteT, faits,
    amendements: j.textes.reduce((a, t) => { const s = t.amendements?.sorts ?? {}; a.examines += Object.values(s).reduce((x, y) => x + y, 0); a.adoptes += s['Adopté'] ?? 0; return a; }, { examines: 0, adoptes: 0 }),
    verifie: !!j.verifie };
}

/* ---------- Programme principal ---------- */
if (import.meta.url === `file://${process.argv[1]}`) {
  const RAW = process.argv[2] ?? 'raw'; const OUT = process.argv[3] ?? 'out';
  const fichierData = path.join(OUT, 'hemicycle.json');
  const data = lire(fichierData);
  if (!data) { console.log('Pas de hemicycle.json : rien à corriger.'); process.exit(0); }
  const aujourdhui = data.aujourdhui;
  const anomalies = [];
  const corrections = { journees: 0, amendements: 0 };

  // 1. Journal
  const examens = lire(path.join(RAW, 'eliasse', 'examens.json'), []);
  const derouleurs = {};
  for (const e of Array.isArray(examens) ? examens : []) { const d = lire(path.join(RAW, 'eliasse', `${e.uid}.json`)); if (d) derouleurs[e.uid] = d; }
  const journal = majJournal(lire(path.join(RAW, 'memoire', 'journal.json')), Array.isArray(examens) ? examens : [], derouleurs, aujourdhui);
  ecrire(path.join(OUT, 'memoire', 'journal.json'), journal);
  const eliasseOk = Array.isArray(examens) && examens.length > 0;
  if (!eliasseOk) anomalies.push({ niveau: 'source', message: 'eLiasse (direct officiel) n’a pas répondu lors de ce passage : statuts du jour non vérifiés.' });

  const docs = data.documents ?? {};
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const examenDe = (dossier, titre) => Object.values(journal.examens).find((e) => docs[e.texte] === dossier)
    ?? Object.values(journal.examens).find((e) => { const a = norm(e.libelle), b = norm(titre); return a.length > 15 && (b.includes(a) || a.includes(b)); });

  // Prochaine inscription connue de chaque texte (journées à venir).
  const futurs = new Map();
  for (const j of [...(data.journees ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (j.date < aujourdhui) continue;
    for (const t of j.textes) if (!futurs.has(t.id)) futurs.set(t.id, { date: j.date, heure: j.seances?.[0]?.heure ?? '' });
  }

  // 2. Journées passées
  data.journees = (data.journees ?? []).map((j) => {
    const c = conclureJournee(j, examenDe, aujourdhui, futurs);
    if (c !== j && JSON.stringify(c.textes.map((t) => t.resultat)) !== JSON.stringify(j.textes.map((t) => t.resultat))) corrections.journees++;
    return c;
  });
  fs.writeFileSync(fichierData, JSON.stringify(data));

  // 3. Amendements
  const sortParUid = new Map();
  for (const e of Object.values(journal.examens)) {
    const dos = docs[e.texte];
    const jour = (data.journees ?? []).filter((j) => j.date <= aujourdhui && j.textes.some((t) => t.id === dos)).map((j) => j.date).sort().pop();
    for (const [uid, s] of Object.entries(e.sorts)) sortParUid.set(uid, { sort: s, date: jour });
  }
  const journeeDe = (date, dossier) => data.journees?.find((j) => j.date === date)?.textes.find((t) => t.id === dossier);
  const dirAm = path.join(OUT, 'amendements');
  const resume = lire(path.join(OUT, 'activite-resume.json'));
  const aDefendreDepasses = [];
  if (fs.existsSync(dirAm)) for (const f of fs.readdirSync(dirAm)) {
    const p = path.join(dirAm, f); const d = lire(p); if (!d?.colonnes) continue;
    const k = Object.fromEntries(d.colonnes.map((c, i) => [c, i]));
    let modifie = false;
    for (const role of ['auteur', 'cosigne']) for (const l of d[role] ?? []) {
      const a = Object.fromEntries(d.colonnes.map((c) => [c, l[k[c]]]));
      const n = corrigerAmendement(a, { sortDe: (uid) => sortParUid.get(uid), journeeDe, futurs, aujourdhui });
      if (!n) continue;
      for (const [c, v] of Object.entries(n)) if (k[c] !== undefined) l[k[c]] = v;
      modifie = true; corrections.amendements++;
    }
    // Contrôle : aucun amendement « à examiner » dont la séance est passée.
    for (const l of d.auteur ?? []) if (l[k.etat] === 'aExaminer' && l[k.dateEtat] && l[k.dateEtat] < aujourdhui) aDefendreDepasses.push(l[k.uid]);
    if (modifie) {
      fs.writeFileSync(p, JSON.stringify(d));
      const id = f.replace('.json', '');
      const stats = { auteur: compte(d.auteur ?? [], d.colonnes), cosigne: compte(d.cosigne ?? [], d.colonnes) };
      if (resume?.deputes?.[id]) resume.deputes[id].amendements = stats;
      const pa = path.join(OUT, 'activite', f); const act = lire(pa);
      if (act?.stats) { act.stats.amendements = stats; fs.writeFileSync(pa, JSON.stringify(act)); }
    }
  }
  if (resume) fs.writeFileSync(path.join(OUT, 'activite-resume.json'), JSON.stringify(resume));
  if (aDefendreDepasses.length) anomalies.push({ niveau: 'erreur', message: `${aDefendreDepasses.length} amendement(s) encore « à examiner » alors que leur séance est passée.`, exemples: aDefendreDepasses.slice(0, 5) });

  // 4. Archives des journées et actualités
  const dirJ = path.join(OUT, 'memoire', 'journees');
  fs.mkdirSync(dirJ, { recursive: true });
  const prec = path.join(RAW, 'memoire', 'journees');
  if (fs.existsSync(prec)) for (const f of fs.readdirSync(prec)) if (!fs.existsSync(path.join(dirJ, f))) fs.copyFileSync(path.join(prec, f), path.join(dirJ, f));
  for (const j of data.journees ?? []) if (j.date <= aujourdhui) {
    const agendaDuJour = (data.agenda ?? []).filter((e) => e.organe === 'seance' && e.date === j.date && e.etat !== 'annulee');
    ecrire(path.join(dirJ, `${j.date}.json`), { ...j, evenement: evenement(j, agendaDuJour, data.scrutins ?? [], data.fil ?? []), points: agendaDuJour.map((e) => ({ heure: e.heure, objet: e.objet, points: e.points ?? [] })), verifieLe: data.genereLe ?? new Date().toISOString() });
  }
  const evenements = fs.readdirSync(dirJ).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse()
    .map((f) => lire(path.join(dirJ, f))?.evenement).filter(Boolean);
  ecrire(path.join(OUT, 'memoire', 'actualites.json'), { genereLe: new Date().toISOString(), evenements });

  // 5. Contrôle de cohérence
  for (const j of data.journees ?? []) {
    if (j.date >= aujourdhui) continue;
    const sans = j.textes.filter((t) => !t.resultat);
    if (sans.length && j.date < ajouterJours(aujourdhui, -3)) anomalies.push({ niveau: 'attention', message: `Journée du ${j.date} : ${sans.length} texte(s) sans résultat confirmé après 3 jours.`, textes: sans.map((t) => t.id) });
  }
  for (const t of data.textes ?? []) {
    if (t.etape >= 2 && /commission/i.test(t.statut ?? '') && !/s[ée]ance|adopt|mixte paritaire/i.test(t.statut)) anomalies.push({ niveau: 'attention', message: `Texte ${t.id} : étape et statut incohérents (${t.statut}).` });
  }
  ecrire(path.join(OUT, 'controle.json'), {
    verifieLe: new Date().toISOString(),
    sources: { donneesOuvertes: data.genereLe ?? null, activite: resume?.genereLe ?? null, eliasse: eliasseOk ? new Date().toISOString() : null },
    corrections, anomalies,
  });
  console.log(`Corrections : ${corrections.journees} journée(s), ${corrections.amendements} amendement(s). Anomalies : ${anomalies.length}. Journées archivées : ${evenements.length}.`);
}

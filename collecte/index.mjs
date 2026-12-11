// Index de recherche et archives parlementaires (législatures XIV à XVII).
// Lancé par le workflow « index » : node collecte/index.mjs <raw> <out>
//
// <raw> contient, décompressés depuis l'open data officiel de l'Assemblée nationale :
//   d14 d15 d16 d17   dossiers législatifs
//   s14 s15 s16       scrutins publics (la XVIIe est déjà publiée par la collecte principale)
//   q14 q15 q16 q17   questions écrites
//   amo               tous les acteurs et organes, historique
//   collaborateurs.json (facultatif) : collaborateurs publiés sur les fiches des députés
//
// Sortie (<out>, publiée dans la branche « index ») :
//   couverture.json            ce que contient l'index, période par période (affiché dans l'appli)
//   dossiers.json              tous les dossiers législatifs, avec leur issue
//   acteurs.json, organes.json noms des députés et des groupes de toutes ces législatures
//   places.json             siège de chaque député dans l'hémicycle, par législature
//   <L>/scrutins.json          scrutins publics d'une législature passée, avec la position des groupes
//   <L>/votes/<PA>.json        vote de chaque député, une lettre par scrutin (même format que la XVIIe)
//   <L>/detail/<n>.json        votes nominatifs d'un scrutin, par groupe
//   questions/<L>.json         toutes les questions écrites d'une législature
//   collaborateurs.json        collaborateur -> député(s)
// Rien n'est déduit au-delà des données : un dossier sans acte final reste « sans issue connue ».

import fs from 'node:fs';
import path from 'node:path';
import { themeDe } from './activite.mjs';

const RAW = process.argv[2] ?? 'raw';
const OUT = process.argv[3] ?? 'out-index';
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const nul = (x) => x == null || (typeof x === 'object' && x['@xsi:nil'] === 'true');
const txt = (x) => (nul(x) ? '' : typeof x === 'string' ? x : typeof x === 'object' && '#text' in x ? String(x['#text']) : '');
const lire = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const ecrire = (f, o) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), JSON.stringify(o)); };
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
/** Objets d'un type donné, que l'open data les livre un par fichier (XV et suivantes) ou tous
 *  dans un seul gros fichier d'export (XIV). */
export function* objets(dir, cle) {
  for (const p of fichiers(dir)) {
    const j = lire(p); if (!j) continue;
    if (j[cle] && !Array.isArray(j[cle])) { yield j[cle]; continue; }
    const pile = [[j, 0]];
    while (pile.length) {
      const [o, prof] = pile.pop();
      if (!o || typeof o !== 'object' || prof > 7) continue;
      if (Array.isArray(o)) { for (const x of o) pile.push([x, prof + 1]); continue; }
      for (const [k, v] of Object.entries(o)) {
        if (k === cle) { if (Array.isArray(v)) { for (const x of v) yield x; } else if (v && typeof v === 'object') yield v; }
        else if (v && typeof v === 'object') pile.push([v, prof + 1]);
      }
    }
  }
}
const LEGISLATURES = { 14: ['2012-06-20', '2017-06-20'], 15: ['2017-06-21', '2022-06-21'], 16: ['2022-06-22', '2024-06-09'], 17: ['2024-07-18', ''] };

/* ---------- Acteurs et organes ---------- */
export function lireActeurs(dir) {
  const acteurs = {}; const organes = {}; const places = {};
  for (const p of fichiers(dir)) {
    const j = lire(p); if (!j) continue;
    if (j.acteur) {
      const a = j.acteur; const id = txt(a.uid);
      const ec = a.etatCivil?.ident;
      if (id && ec) acteurs[id] = `${txt(ec.prenom)} ${txt(ec.nom)}`.trim();
      // Siège dans l'hémicycle pour chaque mandat de député (dernière place connue du mandat).
      for (const m of arr(a.mandats?.mandat)) {
        const place = Number(txt(m?.mandature?.placeHemicycle));
        const leg = txt(m?.legislature);
        if (txt(m?.typeOrgane) === 'ASSEMBLEE' && place && leg) (places[leg] ??= {})[id] = place;
      }
    } else if (j.organe) {
      const o = j.organe;
      if (['GP', 'COMPER', 'CONFPT', 'ASSEMBLEE'].includes(o.codeType)) organes[txt(o.uid)] = [txt(o.libelleAbrev) || txt(o.libelleAbrege), txt(o.libelle), o.codeType, txt(o.legislature)];
    }
  }
  return { acteurs, organes, places };
}

/* ---------- Dossiers législatifs ---------- */
function actes(liste, out = []) {
  for (const a of arr(liste)) {
    if (!a || typeof a !== 'object') continue;
    out.push({
      code: a.codeActe ?? '', date: String(a.dateActe ?? '').slice(0, 10),
      statut: txt(a.statutConclusion?.libelle) || txt(a.decision?.libelle) || '',
      votes: arr(a.voteRefs?.voteRef).map(txt).filter(Boolean),
      loi: txt(a.codeLoi) || txt(a.titreLoi) || '', titreLoi: txt(a.titreLoi), url: txt(a.urlLegifrance),
    });
    actes(a.actesLegislatifs?.acteLegislatif, out);
  }
  return out;
}
/** Issue d'un dossier, uniquement d'après ses actes officiels. */
export function issueDossier(liste) {
  const tri = [...liste].filter((a) => a.date).sort((a, b) => (a.date < b.date ? -1 : 1));
  const prom = tri.find((a) => /^PROM/.test(a.code));
  if (prom) {
    const n = (prom.titreLoi || prom.loi).match(/n°\s*([\d-]+)/i)?.[1] ?? '';
    return { etat: 'promulgue', date: prom.date, loi: n ? `Loi n° ${n}` : (prom.titreLoi || 'Loi promulguée'), url: prom.url };
  }
  const dec = tri.filter((a) => /^(AN|SN|CMP)[A-Z0-9]*-(DEBATS-DEC|DEC)|-DGVT|^CC-/.test(a.code) || /DEC$/.test(a.code));
  const der = dec[dec.length - 1];
  if (der) {
    const s = der.statut.toLowerCase();
    const ou = der.code.startsWith('SN') ? 'senat' : 'an';
    if (/rejet|non adopt/.test(s)) return { etat: `rejete-${ou}`, date: der.date };
    if (/adopt|considéré/.test(s)) return { etat: /définitiv/.test(s) ? 'adopte-definitif' : `adopte-${ou}`, date: der.date };
  }
  const depot = tri.find((a) => /DEPOT/.test(a.code));
  // « Examiné en commission » seulement si la commission a rendu son rapport : le simple renvoi
  // en commission, automatique au dépôt, ne veut pas dire que le texte a été examiné.
  const rapport = tri.find((a) => /^AN[0-9A-Z]*-COM-FOND-RAPPORT/.test(a.code));
  return { etat: rapport ? 'commission' : 'depose', date: rapport?.date ?? depot?.date ?? tri[0]?.date ?? '' };
}

export function indexDossiers(dirs) {
  const lignes = []; const voteVersDossier = new Map();
  for (const [leg, dir] of dirs) {
    for (const d of objets(dir, 'dossierParlementaire')) {
      const uid = txt(d.uid); const titre = txt(d.titreDossier?.titre);
      if (!uid || !titre) continue;
      const liste = actes(d.actesLegislatifs?.acteLegislatif);
      for (const a of liste) for (const v of a.votes) voteVersDossier.set(v, [uid, titre]);
      const depot = liste.filter((a) => /DEPOT/.test(a.code) && a.date).map((a) => a.date).sort()[0] ?? '';
      const iss = issueDossier(liste);
      const init = arr(d.initiateur?.acteurs?.acteur).map((a) => txt(a.acteurRef)).filter(Boolean)[0] ?? '';
      // Premier passage en séance publique à l'Assemblée (discussion ou vote), s'il y en a eu un.
      const seance = liste.filter((a) => a.date && (/^AN[0-9A-Z]*-DEBATS-(SEANCE|DEC)/.test(a.code) || /^CMP-DEBATS-AN/.test(a.code))).map((a) => a.date).sort()[0] ?? '';
      lignes.push([Number(leg), uid, titre, txt(d.procedureParlementaire?.libelle), depot, iss.etat, iss.date, iss.loi ?? '', themeDe(titre) ?? '', init, txt(d.titreDossier?.senatChemin), iss.url ?? '', seance]);
    }
  }
  // Un même dossier peut figurer dans deux législatures (navette) : on garde la plus récente.
  const parUid = new Map();
  for (const l of lignes) { const p = parUid.get(l[1]); if (!p || l[0] > p[0]) parUid.set(l[1], l); }
  const res = [...parUid.values()].sort((a, b) => (a[4] < b[4] ? 1 : -1));
  return { colonnes: ['leg', 'uid', 'titre', 'procedure', 'depot', 'etat', 'dateEtat', 'loi', 'theme', 'auteur', 'senat', 'legifrance', 'seance'], lignes: res, voteVersDossier };
}

/* ---------- Scrutins d'une législature passée ---------- */
const TYPES = { MOC: 'Motion de censure', SPS: 'Scrutin solennel', SPO: 'Scrutin public ordinaire' };
export const categorieScrutin = (objet, type) => {
  const o = String(objet).toLowerCase();
  if (type === 'Motion de censure' || /motion de censure/.test(o)) return 'censure';
  if (/^l.ensemble|sur l.ensemble|^la proposition de résolution|^le projet de loi|^la proposition de loi/.test(o)) return 'ensemble';
  if (/motion|renvoi en commission|question préalable/.test(o)) return 'motion';
  if (/amendement/.test(o)) return 'amendement';
  if (/article/.test(o)) return 'article';
  return 'autre';
};
const LETTRE = { pours: 'P', contres: 'C', abstentions: 'A', nonVotants: 'N' };

export function indexScrutins(leg, dir, voteVersDossier) {
  const liste = [];
  for (const s of objets(dir, 'scrutin')) if (s?.numero) liste.push(s);
  liste.sort((a, b) => Number(b.numero) - Number(a.numero));
  const lignes = []; const details = new Map(); const parDepute = new Map();
  liste.forEach((s, i) => {
    const n = Number(s.numero);
    const type = TYPES[s.typeVote?.codeTypeVote] ?? txt(s.typeVote?.libelleTypeVote);
    const objet = txt(s.objet?.libelle) || txt(s.titre);
    const dec = s.syntheseVote?.decompte ?? {};
    const dos = voteVersDossier.get(txt(s.uid));
    const groupes = []; const detail = {};
    for (const g of arr(s.ventilationVotes?.organe?.groupes?.groupe)) {
      const po = txt(g.organeRef); const v = g.vote ?? {}; const dc = v.decompteVoix ?? {};
      const pos = { pour: 'P', contre: 'C', abstention: 'A' }[String(v.positionMajoritaire ?? '').toLowerCase()] ?? 'N';
      groupes.push([po, pos, Number(dc.pour ?? 0), Number(dc.contre ?? 0), Number(dc.abstentions ?? 0), Number(g.nombreMembresGroupe ?? 0)]);
      const nom = v.decompteNominatif ?? {}; const d = {};
      for (const [k, l] of Object.entries(LETTRE)) {
        const ids = arr(nom[k]?.votant).map((x) => ({ id: txt(x.acteurRef), dl: x.parDelegation === 'true' })).filter((x) => x.id);
        if (ids.length) d[l] = ids.map((x) => x.id.replace(/^PA/, ''));
        for (const x of ids) {
          if (!parDepute.has(x.id)) parDepute.set(x.id, new Map());
          parDepute.get(x.id).set(i, x.dl && l !== 'N' ? l.toLowerCase() : l);
        }
      }
      detail[po] = d;
    }
    details.set(n, detail);
    lignes.push([txt(s.uid), n, String(s.dateScrutin).slice(0, 10), objet, type, /adopt/i.test(txt(s.sort?.code)) ? 'Adopté' : 'Rejeté',
      Number(dec.pour ?? 0), Number(dec.contre ?? 0), Number(dec.abstentions ?? 0), dos?.[0] ?? '', dos?.[1] ?? '', txt(s.demandeur?.texte), categorieScrutin(objet, type), groupes]);
  });
  return { leg, colonnes: ['id', 'numero', 'date', 'objet', 'type', 'resultat', 'pour', 'contre', 'abstention', 'dossier', 'titreDossier', 'demandeur', 'categorie', 'groupes'], lignes, details, parDepute, nombre: lignes.length };
}

/* ---------- Questions écrites ---------- */
export function indexQuestions(leg, dir) {
  const lignes = [];
  for (const q of objets(dir, 'question')) {
    const tq = arr(q.textesQuestion?.texteQuestion)[0];
    const tr = arr(q.textesReponse?.texteReponse)[0];
    const numero = txt(q.identifiant?.numero);
    lignes.push([txt(q.uid), Number(numero) || numero, txt(q.auteur?.identite?.acteurRef), String(tq?.infoJO?.dateJO ?? '').slice(0, 10),
      txt(q.indexationAN?.rubrique), arr(q.indexationAN?.analyses?.analyse).map(txt).join(' ; ') || txt(q.indexationAN?.teteAnalyse),
      tr ? String(tr.infoJO?.dateJO ?? '').slice(0, 10) || 'oui' : '', txt(q.minAttribs?.minAttrib?.denomination?.abrege) || txt(q.minInt?.abrege),
      /retir|caduc/i.test(String(q.cloture?.libelleCloture ?? q.cloture?.codeCloture ?? '')) ? 1 : 0]);
  }
  lignes.sort((a, b) => (a[3] < b[3] ? 1 : -1));
  return { leg: Number(leg), colonnes: ['uid', 'numero', 'auteur', 'date', 'rubrique', 'analyse', 'reponse', 'ministere', 'close'], lignes };
}

/* ---------- Programme principal ---------- */
if (import.meta.url === `file://${process.argv[1]}`) {
  fs.mkdirSync(OUT, { recursive: true });
  const couverture = { genereLe: new Date().toISOString(), legislatures: {}, limites: [] };
  const { acteurs, organes, places } = lireActeurs(path.join(RAW, 'amo'));
  console.log(`Acteurs : ${Object.keys(acteurs).length}, organes : ${Object.keys(organes).length}`);

  const legs = [14, 15, 16, 17].filter((l) => fs.existsSync(path.join(RAW, `d${l}`)));
  const dos = indexDossiers(legs.map((l) => [l, path.join(RAW, `d${l}`)]));
  const auteurs = new Set();
  for (const l of dos.lignes) if (l[9]) auteurs.add(l[9]);
  ecrire('dossiers.json', { genereLe: couverture.genereLe, colonnes: dos.colonnes, lignes: dos.lignes });
  console.log(`Dossiers : ${dos.lignes.length}`);

  for (const l of legs) {
    const c = { du: LEGISLATURES[l][0], au: LEGISLATURES[l][1], dossiers: dos.lignes.filter((x) => x[0] === l).length };
    if (l < 17 && fs.existsSync(path.join(RAW, `s${l}`))) {
      const s = indexScrutins(l, path.join(RAW, `s${l}`), dos.voteVersDossier);
      ecrire(`${l}/scrutins.json`, { genereLe: couverture.genereLe, nombre: s.nombre, colonnes: s.colonnes, lignes: s.lignes });
      for (const [n, d] of s.details) ecrire(`${l}/detail/${n}.json`, d);
      for (const [id, m] of s.parDepute) {
        auteurs.add(id);
        let chaine = ''; for (let i = 0; i < s.nombre; i++) chaine += m.get(i) ?? '-';
        ecrire(`${l}/votes/${id}.json`, { id, legislature: l, votes: chaine });
      }
      c.scrutins = s.nombre;
      console.log(`Scrutins ${l} : ${s.nombre}, députés : ${s.parDepute.size}`);
    }
    if (fs.existsSync(path.join(RAW, `q${l}`))) {
      const q = indexQuestions(l, path.join(RAW, `q${l}`));
      for (const x of q.lignes) if (x[2]) auteurs.add(x[2]);
      ecrire(`questions/${l}.json`, { genereLe: couverture.genereLe, ...q });
      c.questions = q.lignes.length;
      console.log(`Questions ${l} : ${q.lignes.length}`);
    }
    couverture.legislatures[l] = c;
  }
  ecrire('acteurs.json', Object.fromEntries([...auteurs].filter((id) => acteurs[id]).map((id) => [id, acteurs[id]])));
  ecrire('organes.json', organes);
  ecrire('places.json', places);

  const collab = lire(path.join(RAW, 'collaborateurs.json'));
  if (collab) { ecrire('collaborateurs.json', collab); couverture.collaborateurs = Object.keys(collab.parDepute ?? {}).length; }
  couverture.limites = [
    'Législatures XIV (2012) à XVII : au-delà, l’Assemblée ne publie pas ses données au format ouvert ; les archives antérieures se consultent sur le site de l’Assemblée.',
    'Votes : seuls les scrutins publics sont nominatifs. Les votes à main levée ne disent pas qui a voté quoi.',
    'Questions : questions écrites uniquement pour les législatures passées.',
    ...(couverture.legislatures[14] && !couverture.legislatures[14].questions ? ['Questions écrites de la XIVe législature (2012-2017) : le fichier officiel, publié en un seul bloc géant, n’est pas encore exploité ; la recherche de questions commence en 2017.'] : []),
    'Sénat et Légifrance : liens vers leurs pages depuis chaque dossier, sans recherche dans leurs propres bases.',
  ];
  ecrire('couverture.json', couverture);
  console.log('Index publié :', JSON.stringify(couverture.legislatures));
}

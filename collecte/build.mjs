// Collecte Hémicycle : transforme l'open data de l'Assemblée nationale en un fichier JSON pour l'application.
// Entrée : dossiers décompressés (agenda, acteurs-organes, scrutins, dossiers législatifs).
// Sortie : un fichier au format `Donnees` (voir app/src/data/types.ts).
// Utilisation : node collecte/build.mjs <dossier-données-brutes> <fichier-sortie.json>
// Aucune dépendance : Node 20 ou plus suffit.

import fs from 'node:fs';
import path from 'node:path';
import { lireVideos, rattacher } from './videos.mjs';
import { construireHistorique } from './historique.mjs';
import { ecrireCalendriers } from './ics.mjs';

const [, , RAW = 'raw', OUT = 'public/hemicycle.json'] = process.argv;
const NOW = new Date(process.env.HEMICYCLE_NOW ?? Date.now());

/* ---------- Outils ---------- */
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const txt = (x) => (x == null ? '' : typeof x === 'string' ? x : typeof x === 'object' && '#text' in x ? String(x['#text']) : '');
const paris = (d, opts) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...opts }).formatToParts(d).reduce((o, p) => ({ ...o, [p.type]: p.value }), {});
const isoParis = (d) => { const p = paris(d, { year: 'numeric', month: '2-digit', day: '2-digit' }); return `${p.year}-${p.month}-${p.day}`; };
const heureParis = (d) => { const p = paris(d, { hour: '2-digit', minute: '2-digit', hour12: false }); return `${Number(p.hour)}h${p.minute}`; };
const TODAY = isoParis(NOW);
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const court = (iso) => { if (!iso) return ''; const [, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d === 1 ? '1er' : d} ${MOIS[m - 1]}`; };
const couper = (s, n = 160) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);
const majuscule = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/* ---------- Lecture : on parcourt tous les fichiers JSON et on récupère les objets utiles, où qu'ils soient ---------- */
const CIBLES = ['reunion', 'scrutin', 'acteur', 'organe', 'dossierParlementaire', 'document'];
const stock = Object.fromEntries(CIBLES.map((k) => [k, []]));
function ramasser(o, prof = 0) {
  if (!o || typeof o !== 'object' || prof > 5) return;
  if (Array.isArray(o)) { o.forEach((x) => ramasser(x, prof + 1)); return; }
  for (const [k, v] of Object.entries(o)) {
    if (CIBLES.includes(k) && v && typeof v === 'object') {
      for (const it of arr(v)) {
        // Certains fichiers emboîtent : { dossierParlementaire: { dossierParlementaire: {...} } }
        const inner = it && typeof it === 'object' && it[k] && typeof it[k] === 'object' && !Array.isArray(it[k]) && !('uid' in it) ? it[k] : it;
        stock[k].push(inner);
      }
    } else if (v && typeof v === 'object') ramasser(v, prof + 1);
  }
}
function lireDossier(d) {
  if (!fs.existsSync(d)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) n += lireDossier(p);
    else if (e.name.endsWith('.json')) {
      try { ramasser(JSON.parse(fs.readFileSync(p, 'utf8'))); n++; } catch (err) { console.warn('Fichier illisible :', p, err.message); }
    }
  }
  return n;
}
const nbFichiers = lireDossier(RAW);
console.log(`Fichiers lus : ${nbFichiers}`, Object.fromEntries(CIBLES.map((k) => [k, stock[k].length])));
if (!nbFichiers) { console.error('Aucune donnée brute trouvée dans', RAW); process.exit(1); }

/* ---------- Organes, groupes, commissions ---------- */
const organes = new Map();
for (const o of stock.organe) { const uid = txt(o.uid); if (uid) organes.set(uid, o); }
const actif = (o) => !o?.viMoDe?.dateFin;
const PALETTE = ['#C0392B', '#E67E22', '#D4AC0D', '#2E86C1', '#1B4F72', '#7D3C98', '#16A085', '#2E8B57', '#8E44AD', '#5D6D7E', '#B7950B', '#A93226'];
const gp = [...organes.values()].filter((o) => o.codeType === 'GP' && actif(o));
const groupes = gp.map((o, i) => ({ id: txt(o.uid), nom: o.libelle || o.libelleAbrege, abrege: o.libelleAbrev || o.libelleAbrege || '', couleur: /^#?[0-9a-f]{6}$/i.test(o.couleurAssociee ?? '') ? '#' + String(o.couleurAssociee).replace('#', '') : PALETTE[i % PALETTE.length] }));
const assemblee = [...organes.values()].find((o) => o.codeType === 'ASSEMBLEE' && actif(o));
const comper = [...organes.values()].filter((o) => o.codeType === 'COMPER' && actif(o));
const organesSortie = { seance: { nom: 'Hémicycle · séance publique', couleur: '#C0392B', type: 'seance' } };
// Nature de chaque organe, pour distinguer partout séance, commissions, CMP, enquêtes, groupes d'amitié…
const TYPE_ORGANE = { COMPER: 'permanente', COMNL: 'speciale', CMP: 'cmp', CNPE: 'enquete', CNPS: 'enquete', GA: 'amitie', GE: 'etudes', DELEG: 'delegation', DELEGBUREAU: 'delegation', MISINFO: 'mission', OFFPAR: 'office', CONFPT: 'conference' };
// Une couleur fixe par commission permanente, reconnaissable partout dans l'appli.
const COULEUR_COMMISSION = [[/culturelles/i, '#7D3C98'], [/économiques/i, '#B7950B'], [/étrangères/i, '#16A085'], [/sociales/i, '#E67E22'], [/défense/i, '#5D6D7E'], [/développement durable/i, '#2E8B57'], [/finances/i, '#2E86C1'], [/lois/i, '#1B4F72']];
const ABREGE_COMMISSION = [[/culturelles/i, 'Culture et éducation'], [/économiques/i, 'Affaires économiques'], [/étrangères/i, 'Affaires étrangères'], [/sociales/i, 'Affaires sociales'], [/défense/i, 'Défense'], [/développement durable/i, 'Développement durable'], [/finances/i, 'Finances'], [/lois/i, 'Lois']];
comper.forEach((o, i) => { organesSortie[txt(o.uid)] = { nom: o.libelle, court: (ABREGE_COMMISSION.find(([re]) => re.test(o.libelle)) ?? [, o.libelleAbrege])[1], couleur: (COULEUR_COMMISSION.find(([re]) => re.test(o.libelle)) ?? [, PALETTE[(i + 1) % PALETTE.length]])[1], type: 'permanente' }; });
const nomOrgane = (uid) => organesSortie[uid]?.nom ?? organes.get(uid)?.libelle ?? null;
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', laquo: '«', raquo: '»' };
const decoder = (x) => x.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENTITES[n.toLowerCase()] ?? m);
const propre = (x) => decoder(x).replace(/[●•]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—:•]+/, '').replace(/[\s:;,–—-]+$/, '').trim();

/* ---------- Députés ---------- */
const deputes = [];
for (const a of stock.acteur) {
  const uid = txt(a.uid);
  const ident = a.etatCivil?.ident ?? {};
  const mandats = arr(a.mandats?.mandat);
  const encours = mandats.filter((m) => !m.dateFin);
  const an = encours.find((m) => m.typeOrgane === 'ASSEMBLEE');
  if (!uid || !an) continue;
  const gpM = encours.find((m) => m.typeOrgane === 'GP');
  const com = encours.find((m) => m.typeOrgane === 'COMPER');
  const lieu = an.election?.lieu ?? {};
  const circ = lieu.numCirco ? `${lieu.departement ?? ''}, ${lieu.numCirco === '1' ? '1re' : lieu.numCirco + 'e'} circ.` : (lieu.departement ?? '');
  // Coordonnées publiques : courriel, site, réseaux sociaux.
  const contacts = {};
  for (const ad of arr(a.adresses?.adresse)) {
    const v = txt(ad.valElec).trim(); const t = `${ad.typeLibelle ?? ''} ${ad['@xsi:type'] ?? ''}`;
    if (!v) continue;
    if (/m[èe]l|mail/i.test(t)) { if (!contacts.mail || /assemblee-nationale/.test(v)) contacts.mail = v; }
    else if (/twitter|\bx\b/i.test(t)) contacts.x = v.replace(/^@/, '');
    else if (/facebook/i.test(t)) contacts.facebook = v;
    else if (/instagram/i.test(t)) contacts.instagram = v.replace(/^@/, '');
    else if (/linkedin/i.test(t)) contacts.linkedin = v;
    else if (/site/i.test(t)) contacts.site = v;
  }
  const num = uid.replace(/^PA/, '');
  deputes.push({
    id: uid, nom: `${ident.prenom ?? ''} ${ident.nom ?? ''}`.trim(), civ: ident.civ ?? '',
    groupe: txt(arr(gpM?.organes?.organeRef)[0]) || '', circonscription: circ,
    departement: lieu.departement ?? '', numDepartement: lieu.numDepartement ?? '', numCirco: lieu.numCirco ?? '',
    commission: txt(arr(com?.organes?.organeRef)[0]) || '',
    qualiteCommission: com?.infosQualite?.libQualite && !/^membre/i.test(com.infosQualite.libQualite) ? com.infosQualite.libQualite : '',
    qualiteGroupe: gpM?.infosQualite?.libQualite && !/^membre/i.test(gpM.infosQualite.libQualite) ? gpM.infosQualite.libQualite : '',
    depuis: (an.mandature?.datePriseFonction ?? an.dateDebut ?? '').slice(0, 10),
    // Numéro de siège dans l'hémicycle (plan officiel) : sert au schéma des votes place par place.
    place: Number(an.mandature?.placeHemicycle) || undefined,
    naissance: (a.etatCivil?.infoNaissance?.dateNais ?? '').slice(0, 10),
    profession: a.profession?.libelleCourant ?? '',
    photo: `https://www.assemblee-nationale.fr/dyn/static/tribun/17/photos/carre/${num}.jpg`,
    page: `https://www.assemblee-nationale.fr/dyn/deputes/${uid}`,
    contacts,
    collaborateurs: arr(an.collaborateurs?.collaborateur).map((c) => `${c.prenom ?? ''} ${c.nom ?? ''}`.trim()).filter(Boolean),
    stats: { amendements: 0, adoptes: 0, questions: 0 },
    votes: '',
  });
}

/* ---------- Dossiers législatifs : étape actuelle à partir des actes ---------- */
function actes(liste, out = []) {
  for (const a of arr(liste)) {
    if (!a || typeof a !== 'object') continue;
    const code = a.codeActe ?? '';
    const date = (a.dateActe ?? '').slice(0, 10);
    out.push({ code, date, organe: txt(a.organeRef), statut: a.statutConclusion?.libelle ?? a.decision?.libelle ?? '', libelle: a.libelleActe?.nomCanonique ?? '', votes: arr(a.voteRefs?.voteRef).map(txt).filter(Boolean), texte: txt(a.texteAssocie) || txt(a.texteAdopte) });
    actes(a.actesLegislatifs?.acteLegislatif, out);
  }
  return out;
}
const etapeDe = (code) => {
  if (/^PROM|^CC-/.test(code)) return 5;
  if (/^CMP/.test(code)) return 4;
  if (/^SN/.test(code)) return 3;
  if (/^AN[A-Z0-9]*-DEBATS|^AN[A-Z0-9]*-MOTION|^AN[A-Z0-9]*-DGVT/.test(code)) return 2;
  if (/^AN[A-Z0-9]*-COM/.test(code)) return 1;
  if (/^AN[A-Z0-9]*-DEPOT/.test(code)) return 0;
  return -1;
};
const STATUTS = [['Déposé', 'com'], ['En commission', 'com'], ['En séance', 'live'], ['Au Sénat', 'senat'], ['Commission mixte paritaire', 'senat'], ['Adopté définitivement', 'done']];
const typeDe = (lib = '') => (/projet de loi/i.test(lib) ? 'Projet de loi' : /proposition de loi/i.test(lib) ? 'Proposition de loi' : majuscule(lib) || 'Texte');

const reunionsBrutes = stock.reunion;
const refsAgenda = new Set();
for (const r of reunionsBrutes) for (const p of arr(r.ODJ?.pointsODJ?.pointODJ)) for (const ref of arr(p.dossiersLegislatifsRefs?.dossierRef)) refsAgenda.add(txt(ref));

const LIMITE = addDays(TODAY, -90);
const dossiers = [];
const voteVersDossier = new Map();
const titres = new Map(); // titre de tous les dossiers, pour l'historique des scrutins
// Porteurs de chaque texte à l'Assemblée (auteurs députés, rapporteurs) : sert à repérer
// les journées réservées à un groupe quand l'ordre du jour officiel ne le précise pas.
const porteurs = new Map();
const actesParDossier = new Map();
for (const d of stock.dossierParlementaire) {
  const uid = txt(d.uid);
  if (!uid) continue;
  const procedure = d.procedureParlementaire?.libelle ?? '';
  {
    const ids = arr(d.initiateur?.acteurs?.acteur).map((a) => txt(a.acteurRef)).slice(0, 1);
    const pile = [...arr(d.actesLegislatifs?.acteLegislatif)];
    while (pile.length) { const a = pile.pop(); if (!a || typeof a !== 'object') continue; if (/^AN.*-COM-FOND-NOMIN$/.test(a.codeActe ?? '')) ids.push(...arr(a.rapporteurs?.rapporteur).map((r) => txt(r.acteurRef))); pile.push(...arr(a.actesLegislatifs?.acteLegislatif)); }
    porteurs.set(uid, { projet: /projet de loi|finances|financement/i.test(procedure) || /^projet/i.test(d.titreDossier?.titre ?? ''), ids: ids.filter(Boolean) });
  }
  if (!/loi/i.test(procedure)) continue; // on garde les projets et propositions de loi
  titres.set(uid, majuscule(d.titreDossier?.titre ?? ''));
  const liste = actes(d.actesLegislatifs?.acteLegislatif).filter((a) => a.date);
  actesParDossier.set(uid, liste);
  for (const a of liste) for (const v of a.votes) voteVersDossier.set(v, uid);
  // Les actes datés dans le futur (séance programmée) ne font pas avancer le texte.
  const derniers = liste.filter((a) => etapeDe(a.code) >= 0 && a.date <= TODAY).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!derniers.length) continue;
  const dernier = derniers[derniers.length - 1];
  if (dernier.date < LIMITE && !refsAgenda.has(uid)) continue;
  const etape = Math.max(0, etapeDe(dernier.code));
  const dates = [0, 1, 2, 3, 4, 5].map((e) => { const a = derniers.find((x) => etapeDe(x.code) === e); return a ? court(a.date) : ''; }).slice(0, etape + 1);
  const comFond = liste.filter((a) => /-COM-FOND$/.test(a.code) || /-COM-FOND-SAISIE$/.test(a.code));
  const commission = comFond.map((a) => a.organe).find((o) => o) ?? '';
  const rapport = liste.filter((a) => /-COM-FOND-(RAPPORT|REUNION)$/.test(a.code)).pop();
  // Après une CMP, le statut dit son issue : accord, échec, ou vote du texte commun en cours.
  const decCmp = derniers.filter((a) => a.code === 'CMP-DEC').pop();
  const echecCmp = !!decCmp && /d[ée]saccord|[ée]chec/i.test(decCmp.statut ?? '');
  const statut = etape !== 4 ? STATUTS[etape][0] : /^CMP-DEBATS/.test(dernier.code) ? 'Vote du texte de la CMP' : decCmp ? (echecCmp ? 'Échec de la CMP' : 'Accord en CMP') : STATUTS[4][0];
  dossiers.push({
    id: uid, titre: majuscule(d.titreDossier?.titre ?? 'Texte sans titre'), type: typeDe(procedure), theme: 'Législation',
    commission, etape, statut, tone: STATUTS[etape][1], dates,
    articles: 0, prochainVote: '', resume: '', objectifs: [], mesures: [], positions: {},
    derniereEtape: { libelle: dernier.code === 'CMP-DEC' ? `Commission mixte paritaire : ${echecCmp ? 'pas d’accord' : 'accord'}` : /^CMP/.test(dernier.code) ? 'Commission mixte paritaire : ' + (dernier.libelle || 'réunion').toLowerCase() : majuscule(dernier.libelle || STATUTS[etape][0]), date: dernier.date },
    evenements: liste.filter((a) => a.date >= addDays(TODAY, -7) && a.date <= TODAY && /DGVT|MOTION|DEC$/.test(a.code)).map((a) => ({ code: a.code, libelle: a.libelle, date: a.date, statut: a.statut })),
    commissionResultat: { date: rapport ? court(rapport.date) : '', resultat: etape > 1 ? 'Examen terminé' : etape === 1 ? 'En cours' : 'Pas encore examiné', deposes: 0 },
    derniereActivite: dernier.date,
    seanceProgrammee: liste.filter((x) => x.date > TODAY && (etapeDe(x.code) === 2 || /^CMP-DEBATS-AN/.test(x.code))).map((x) => x.date).sort()[0] ?? '',
    source: `https://www.assemblee-nationale.fr/dyn/17/dossiers/${uid}`,
    // Texte déposé (pour le décryptage) et chronologie complète des actes.
    texteInitial: liste.find((a) => /DEPOT$/.test(a.code) && a.texte)?.texte ?? '',
    chronologie: liste.filter((a) => a.date && !/NOMIN|-ETI$|ACIN|RTRINI/.test(a.code)).sort((a, b) => (a.date < b.date ? -1 : 1))
      .filter((a, i, l) => i === 0 || l[i - 1].date !== a.date || l[i - 1].code !== a.code)
      .map((a) => ({ date: a.date, code: a.code, libelle: a.libelle, statut: a.statut || undefined })).slice(-35),
    // Origine du texte : Gouvernement (projet) ou député(s) auteur(s) (proposition).
    origine: { gouvernement: /^projet/i.test(d.titreDossier?.titre ?? '') || /projet de loi/i.test(procedure), auteurs: arr(d.initiateur?.acteurs?.acteur).map((a) => txt(a.acteurRef)).filter((x) => deputes.some((d) => d.id === x)).slice(0, 5) },
    procedureAcceleree: liste.some((a) => /PROCACC/.test(a.code)),
  });
}
dossiers.sort((a, b) => (a.derniereActivite < b.derniereActivite ? 1 : -1));
const textes = dossiers.slice(0, 150);
for (const t of textes) if (t.commission && !organesSortie[t.commission]) { const o = organes.get(t.commission); if (o?.libelle) organesSortie[t.commission] = { nom: o.libelle, couleur: '#5D6D7E', type: TYPE_ORGANE[o.codeType] ?? 'autre' }; else t.commission = ''; }
const idsTextes = new Set(textes.map((t) => t.id));
const documents = {};
for (const doc of stock.document) {
  const uid = txt(doc.uid); const dos = txt(doc.dossierRef);
  if (uid && idsTextes.has(dos)) documents[uid] = dos;
}

/* ---------- Agenda ---------- */
const agenda = [];
for (const r of reunionsBrutes) {
  const debut = r.timeStampDebut ? new Date(r.timeStampDebut) : null;
  if (!debut || isNaN(debut)) continue;
  const date = isoParis(debut);
  if (date < addDays(TODAY, -14) || date > addDays(TODAY, 45)) continue;
  // Réunions annulées ou reportées : conservées et signalées (et retirées des agendas abonnés).
  const etatBrut = String(r.cycleDeVie?.etat ?? '');
  const etat = /annul|supprim/i.test(etatBrut) ? 'annulee' : /report/i.test(etatBrut) ? 'reportee' : /ventuel/i.test(etatBrut) ? 'eventuelle' : 'confirmee';
  const orgUid = txt(r.organeReuniRef);
  const estSeance = orgUid && organes.get(orgUid)?.codeType === 'ASSEMBLEE' || /seance/i.test(r['@xsi:type'] ?? '') || orgUid === txt(assemblee?.uid);
  const organe = estSeance ? 'seance' : orgUid;
  if (!estSeance && !organesSortie[organe]) {
    const o = organes.get(orgUid);
    organesSortie[organe] = o?.codeType === 'CMP'
      ? { nom: o.libelle ?? 'Commission mixte paritaire', court: 'CMP', couleur: '#14213D', type: 'cmp' }
      : { nom: o?.libelle ?? 'Autre réunion', couleur: '#5D6D7E', type: TYPE_ORGANE[o?.codeType] ?? (/enqu[êe]te/i.test(o?.libelle ?? '') ? 'enquete' : /amiti[ée]/i.test(o?.libelle ?? '') ? 'amitie' : 'autre') };
  }
  const points = arr(r.ODJ?.pointsODJ?.pointODJ);
  const resume = arr(r.ODJ?.resumeODJ?.item).map(txt).filter(Boolean);
  const candidat = [...resume, ...points.map((p) => p.objet)].map((x) => propre(txt(x) || '')).find((x) => x.length > 12);
  const objet = couper(candidat ?? (estSeance ? 'Séance publique' : 'Réunion'), 140);
  const refs = points.flatMap((p) => arr(p.dossiersLegislatifsRefs?.dossierRef).map(txt));
  agenda.push({
    id: agenda.length, uid: txt(r.uid), date, heure: heureParis(debut), organe, objet: majuscule(objet),
    texte: refs.find((x) => idsTextes.has(x)), deputes: [], etat, etatOfficiel: etatBrut || undefined,
    textes: [...new Set(refs.filter((x) => idsTextes.has(x)))], _refs: refs,
    // Ordre du jour complet de la séance publique (plusieurs textes peuvent s'y succéder).
    // Journée réservée à un groupe (« niche ») : repérée dans la réunion officielle si elle le mentionne.
    reserveA: estSeance ? (JSON.stringify(r).match(/(?:journ[ée]e|ordre du jour) r[ée]serv[ée]e? (?:au|du) groupe ([^"\\]{2,60}?)(?:\s*\(|"|\\)/i)?.[1]?.trim() || undefined) : undefined,
    points: estSeance ? [...new Set([...resume, ...points.map((p) => txt(p.objet))].map((x) => majuscule(couper(propre(x || ''), 160))).filter((x) => x.length > 3))].slice(0, 8) : undefined, video: r.captationVideo === true || r.captationVideo === 'true',
  });
}
agenda.sort((a, b) => (a.date + a.heure.padStart(5, '0') < b.date + b.heure.padStart(5, '0') ? -1 : 1));
agenda.forEach((e, i) => (e.id = i));
// Journée réservée (« niche ») déduite : tous les textes du jour sont des propositions de loi et
// la plupart sont portés (auteur ou rapporteur) par des députés d'un même groupe.
{
  const groupeDe = new Map(deputes.map((d) => [d.id, d.groupe]));
  const parJour = new Map();
  for (const e of agenda) if (e.organe === 'seance' && e.etat !== 'annulee') { const l = parJour.get(e.date) ?? []; l.push(e); parJour.set(e.date, l); }
  for (const [jour, seances] of parJour) {
    if (seances.some((e) => e.reserveA)) { const g = seances.find((e) => e.reserveA).reserveA; for (const e of seances) e.reserveA ??= g; continue; }
    // Les journées réservées ont lieu le jeudi : les autres jours ne sont pas déduits.
    if (new Date(jour + 'T12:00:00Z').getUTCDay() !== 4) continue;
    const refs = [...new Set(seances.flatMap((e) => e._refs ?? []))].filter((r) => porteurs.has(r));
    if (refs.length < 2 || refs.some((r) => porteurs.get(r).projet)) continue;
    const votes = new Map();
    for (const r of refs) for (const g of new Set(porteurs.get(r).ids.map((id) => groupeDe.get(id)).filter(Boolean))) votes.set(g, (votes.get(g) ?? 0) + 1);
    const [g, n] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [];
    if (!g || n < 2 || n / refs.length < 0.6) continue;
    const nom = groupes.find((x) => x.id === g)?.nom; if (!nom) continue;
    for (const e of seances) { e.reserveA = nom; e.reserveDeduite = true; e.textesJour = refs.map((r) => ({ id: r, titre: titres.get(r) ?? "" })); }
  }
}
// Catégories pour les filtres de l'agenda.
for (const e of agenda) {
  const tout = [e.objet, ...(e.points ?? [])].join(' ');
  const g = [];
  if (e.organe === 'seance') {
    g.push('seance');
    if (/questions au gouvernement/i.test(tout)) g.push('qag');
    if (/vote solennel|explications de vote et vote par scrutin public|vote par scrutin public sur l.ensemble/i.test(tout)) g.push('vote-solennel');
    // Procédure en tête de chaque point, sans le titre des textes (« motion de censure constructive »
    // dans le titre d'une proposition de loi n'est pas une motion de censure).
    const tetes = [e.objet, ...(e.points ?? [])].map((p) => p.split(/\s(?:de la|du|des|d’une|d'une)\s(?:proposition|projet)/i)[0]).join(' ');
    if (/motions? de censure/i.test(tetes)) g.push('censure');
    if (/déclaration du gouvernement|article 50-1/i.test(tetes)) g.push('declaration');
  } else if (organesSortie[e.organe]?.court === 'CMP') g.push('cmp');
  else if (comper.some((o) => txt(o.uid) === e.organe)) g.push('commission');
  else g.push('autre');
  e.genres = g;
}
// Vidéos officielles : rattachement des replays aux réunions.
const { videos, disponible: videosDisponibles } = lireVideos(RAW);
rattacher(agenda, organesSortie, videos);
for (const e of agenda) {
  if (e.videoUrl || e.etat === 'annulee') continue;
  // Captation prévue mais vidéo pas encore en ligne : on le dit, sans lien actif.
  if (e.video && e.date <= TODAY && e.date >= addDays(TODAY, -3)) e.videoStatut = 'attente';
}

/* ---------- Scrutins ---------- */
// Rattachement par le titre quand le lien officiel scrutin → dossier n'est pas encore publié.
const normT = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const titresTextes = textes.map((t) => [t.id, normT(t.titre).replace(/^(projet|proposition) de loi (organique )?/, '')]).filter(([, t]) => t.length > 20);
const texteParTitre = (objet) => { const o = normT(objet); let best = ''; let len = 0; for (const [id, t] of titresTextes) if (t.length > len && o.includes(t)) { best = id; len = t.length; } return best; };
const POS = { pour: 'Pour', contre: 'Contre', abstention: 'Partagé' };
const scrutins = stock.scrutin
  .filter((s) => s.dateScrutin)
  .sort((a, b) => (a.dateScrutin < b.dateScrutin ? 1 : a.dateScrutin > b.dateScrutin ? -1 : Number(b.numero) - Number(a.numero)))
  .slice(0, 80)
  .map((s) => {
    const dec = s.syntheseVote?.decompte ?? {};
    const groupesVote = {};
    for (const g of arr(s.ventilationVotes?.organe?.groupes?.groupe)) {
      const p = g.vote?.positionMajoritaire;
      if (p && POS[p]) groupesVote[txt(g.organeRef)] = POS[p];
    }
    const ref = voteVersDossier.get(txt(s.uid)) ?? (txt(s.objet?.dossierLegislatif?.dossierRef ?? s.objet?.dossierRef) || texteParTitre(s.titre ?? s.objet?.libelle ?? ''));
    return {
      id: txt(s.uid), numero: Number(s.numero), texte: idsTextes.has(ref) ? ref : '', date: (s.dateScrutin ?? '').slice(0, 10),
      objet: majuscule(couper(String(s.titre ?? s.objet?.libelle ?? 'Scrutin public').replace(/\s+/g, ' '), 180)),
      resultat: s.sort?.code === 'adopté' ? 'Adopté' : 'Rejeté',
      type: s.typeVote?.codeTypeVote === 'MOC' ? 'Motion de censure' : s.typeVote?.codeTypeVote === 'SPS' ? 'Scrutin solennel' : 'Scrutin public',
      decompte: [Number(dec.pour ?? 0), Number(dec.contre ?? 0), Number(dec.abstentions ?? dec.abstention ?? 0)],
      groupes: groupesVote,
    };
  });

// Votes nominatifs de chaque député, alignés sur la liste des scrutins :
// P = pour, C = contre, A = abstention, N = non-votant, - = n'a pas pris part au vote.
{
  const parId = new Map(deputes.map((d) => [d.id, Array(scrutins.length).fill('-')]));
  const brutParId = new Map(stock.scrutin.map((s) => [txt(s.uid), s]));
  scrutins.forEach((sc, i) => {
    const brut = brutParId.get(sc.id);
    for (const g of arr(brut?.ventilationVotes?.organe?.groupes?.groupe)) {
      const nom = g.vote?.decompteNominatif ?? {};
      for (const [cle, lettre] of [['pours', 'P'], ['contres', 'C'], ['abstentions', 'A'], ['nonVotants', 'N']]) {
        for (const v of arr(nom[cle]?.votant)) { const l = parId.get(txt(v.acteurRef)); if (l) l[i] = lettre; }
      }
    }
  });
  for (const d of deputes) d.votes = parId.get(d.id).join('');
}

// Positions des groupes sur chaque texte : celles du scrutin le plus récent qui le concerne.
for (const t of textes) {
  const s = scrutins.find((x) => x.texte === t.id);
  if (s) t.positions = Object.fromEntries(Object.entries(s.groupes).map(([g, p]) => [g, [p, `Lors du scrutin du ${court(s.date)} : ${s.objet.toLowerCase().slice(0, 90)}`]]));
  const prochaine = agenda.find((e) => e.texte === t.id && e.date >= TODAY);
  if (prochaine) t.prochainVote = `${prochaine.organe === 'seance' ? 'Séance' : 'Réunion'} le ${court(prochaine.date)}`;
  else if (t.seanceProgrammee) t.prochainVote = `Séance le ${court(t.seanceProgrammee)}`;
  delete t.seanceProgrammee;
}

/* ---------- Fil : flashs générés à partir des faits (aucun commentaire éditorial) ---------- */
// Le fil principal ne contient que la séance publique (débats, votes, 49.3, motions de censure) ;
// les réunions de commission vont dans un fil séparé.
const fil = [];
const filCommissions = [];
for (const s of scrutins.filter((x) => x.date >= addDays(TODAY, -3)).slice(0, 25)) {
  const censure = s.type === 'Motion de censure';
  fil.push({ id: 'v' + s.id, date: s.date, heure: '', type: 'vote', important: censure || s.type === 'Scrutin solennel',
    titre: `${censure ? 'Motion de censure ' + (s.resultat === 'Adopté' ? 'adoptée' : 'rejetée') : s.resultat} (${s.decompte[0]} pour, ${s.decompte[1]} contre) : ${s.objet}`,
    lien: s.texte ? `/texte/${s.texte}` : '/direct', texte: s.texte || undefined });
}
const minutes = (h) => { const [x, y] = h.split('h'); return Number(x) * 60 + Number(y || 0); };
const nowMin = minutes(heureParis(NOW));
const commence = (e) => e.date < TODAY || (e.date === TODAY && minutes(e.heure) <= nowMin);
// Le fil ne propose un replay que si la vidéo officielle a été trouvée sur le portail.
const videoDe = (e) => (e.videoUrl ? 'rep' : undefined);
for (const e of agenda.filter((x) => x.date >= addDays(TODAY, -2) && commence(x) && x.etat !== 'annulee')) {
  if (e.organe === 'seance') {
    fil.push({ id: 'r' + e.uid, date: e.date, heure: e.heure, type: 'seance', titre: e.objet, lien: `/reunion/${e.uid}`, texte: e.texte, video: videoDe(e), videoUrl: e.videoUrl, reunion: e.uid });
  } else if (comper.some((o) => txt(o.uid) === e.organe) || e.texte) {
    filCommissions.push({ id: 'r' + e.uid, date: e.date, heure: e.heure, type: 'commission', titre: e.objet, lien: `/reunion/${e.uid}`, texte: e.texte, organe: e.organe, video: videoDe(e), videoUrl: e.videoUrl, reunion: e.uid });
  }
}
// 49.3, motions et décisions : tirés des actes des dossiers législatifs.
for (const t of textes) for (const ev of t.evenements ?? []) {
  const lib = ev.libelle || ev.code;
  const engage = /DGVT/.test(ev.code) || /responsabilit|49/i.test(lib);
  fil.push({ id: 'e' + t.id + ev.code + ev.date, date: ev.date, heure: '', type: 'seance', important: true,
    titre: engage ? `49.3 : le Gouvernement engage sa responsabilité sur le texte : ${t.titre}`
      : /MOTION/.test(ev.code) && /censure/i.test(lib) ? `Motion de censure ${ev.statut ? ev.statut.toLowerCase() : 'déposée'} : ${t.titre}`
      : `${majuscule(lib)}${ev.statut ? ' (' + ev.statut.toLowerCase() + ')' : ''} : ${t.titre}`,
    lien: `/texte/${t.id}`, texte: t.id });
}
for (const t of textes.filter((x) => x.etape === 0 && x.derniereActivite >= addDays(TODAY, -3))) {
  fil.push({ id: 'd' + t.id, date: t.derniereActivite, heure: '', type: 'agenda', titre: `Nouveau texte déposé : ${t.titre}`, lien: `/texte/${t.id}`, texte: t.id });
}
const parDate = (a, b) => (a.date + (a.heure || '0h00').padStart(5, '0') < b.date + (b.heure || '0h00').padStart(5, '0') ? 1 : -1);
// Un même événement peut figurer dans plusieurs actes du dossier : on n'en garde qu'un.
{ const vus = new Set(); for (let i = fil.length - 1; i >= 0; i--) { const k = fil[i].date + '|' + fil[i].titre; if (vus.has(k)) fil.splice(i, 1); else vus.add(k); } }
fil.sort(parDate);
filCommissions.sort(parDate);
for (const t of textes) delete t.evenements;

/* ---------- Écriture ---------- */
const maintenant = heureParis(NOW);
const OUTDIR = path.dirname(OUT);
fs.mkdirSync(OUTDIR, { recursive: true });
/* ---------- Scrutins publiés en direct (page des scrutins de l'Assemblée) ---------- */
// L'open data des scrutins n'est publié qu'avec retard ; la page officielle les affiche dans la minute.
const scrutinsDirect = [];
{
  const f = path.join(RAW, 'scrutins-direct.html');
  const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  if (fs.existsSync(f)) {
    const html = fs.readFileSync(f, 'utf8');
    const vus = new Set();
    for (const bloc of html.split(/data-id="VTANR5L17V/).slice(1)) {
      const numero = Number(bloc.match(/^(\d+)/)?.[1]); if (!numero || vus.has(numero)) continue; vus.add(numero);
      const t = decoder(bloc.slice(0, 6000).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
      const m = t.match(/n°\s*\d+ sur (.+?) (?:(?:Première|Deuxième|Troisième|Quatrième|Unique) )?s[ée]ance du \S+ (\d{1,2})(?:er)? (\S+) (\d{4})/i);
      const mois = m ? MOIS_LONG.indexOf(m[3].toLowerCase()) : -1;
      if (!m || mois < 0) continue;
      const nb = (re) => Number(t.match(re)?.[1] ?? 0);
      scrutinsDirect.push({ numero, objet: majuscule(m[1].trim()), date: `${m[4]}-${String(mois + 1).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`,
        resultat: /n.a pas adopt/i.test(t) ? 'Rejeté' : /a adopt/i.test(t) ? 'Adopté' : '', pour: nb(/Pour l.adoption\s*:\s*(\d+)/i), contre: nb(/Contre\s*:\s*(\d+)/i), abstention: nb(/Abstentions?\s*:\s*(\d+)/i) });
    }
  }
}

/* ---------- Journées de séance : textes inscrits et résultat de chacun ---------- */
// Résultat officiel quand il est publié (décision de la lecture, motion de rejet, scrutin sur l'ensemble) ;
// pour un jour passé sans décision : examen interrompu, reporté ou non examiné faute de temps.
const journees = [];
{
  const LECTURES = { AN1: 'première lecture', AN2: 'deuxième lecture', AN3: 'troisième lecture', ANNLEC: 'nouvelle lecture', ANLDEF: 'lecture définitive', CMP: 'texte de la CMP', ANLUNI: 'lecture unique' };
  const ensembles = [
    ...stock.scrutin.map((x) => ({ numero: Number(x.numero), date: String(x.dateScrutin ?? '').slice(0, 10), objet: String(x.titre ?? x.objet?.libelle ?? ''), resultat: x.sort?.code === 'adopté' ? 'Adopté' : 'Rejeté', pour: Number(x.syntheseVote?.decompte?.pour ?? 0), contre: Number(x.syntheseVote?.decompte?.contre ?? 0), abstention: Number(x.syntheseVote?.decompte?.abstentions ?? 0) })),
    ...scrutinsDirect,
  ].filter((x) => /^l.ensemble/i.test(x.objet.trim()));
  const seancesParJour = new Map();
  for (const e of agenda) if (e.organe === 'seance' && e.etat !== 'annulee' && e.date >= addDays(TODAY, -10) && e.date <= addDays(TODAY, 14)) { const l = seancesParJour.get(e.date) ?? []; l.push(e); seancesParJour.set(e.date, l); }
  for (const [jour, seances] of [...seancesParJour].sort()) {
    seances.sort((a, b) => a.heure.padStart(5, '0').localeCompare(b.heure.padStart(5, '0')));
    const refs = [...new Set(seances.flatMap((e) => e._refs ?? []))].filter((r) => titres.has(r));
    const textesJ = refs.map((id) => {
      const titre = titres.get(id); const liste = actesParDossier.get(id) ?? [];
      const proc = porteurs.get(id);
      const duJour = liste.filter((a) => a.date === jour);
      const lectureDe = (code) => { const k = Object.keys(LECTURES).find((x) => code.startsWith(x + '-')) ?? (code.startsWith('CMP') ? 'CMP' : ''); return LECTURES[k] ?? ''; };
      const seanceAct = duJour.find((a) => /^AN.*-DEBATS-SEANCE$|^CMP-DEBATS-AN/.test(a.code));
      const lecture = lectureDe((seanceAct ?? duJour[0] ?? liste.filter((a) => /^AN|^CMP/.test(a.code)).pop() ?? { code: '' }).code);
      const origineSenat = liste.some((a) => /^SN1/.test(a.code)) && (liste.find((a) => /^(AN|SN)1/.test(a.code))?.code ?? '').startsWith('SN');
      const base = { id, titre, projet: !!proc?.projet, lecture, origineSenat };
      if (jour > TODAY) return base;
      const dec = duJour.find((a) => /^AN.*-DEBATS-DEC$|^CMP-DEBATS-AN-DEC$/.test(a.code));
      const motion = duJour.find((a) => /MOTION/.test(a.code) && /adopt/i.test(a.statut));
      const tc = normT(titre);
      const sc = tc.length > 15 ? ensembles.find((x) => x.date === jour && normT(x.objet).includes(tc)) : undefined;
      const vote = sc ? { scrutin: sc.numero, decompte: [sc.pour, sc.contre, sc.abstention] } : {};
      const definitif = (st) => /d[ée]finitiv|sans modification|conforme/i.test(st) || lecture === 'lecture définitive' || liste.some((a) => a.date >= jour && /^PROM|^CC-/.test(a.code));
      if (motion) return { ...base, resultat: { statut: 'rejete', date: jour, detail: 'motion-rejet', libelle: motion.libelle || 'Motion de rejet préalable adoptée' } };
      if (dec && /rejet/i.test(dec.statut)) return { ...base, resultat: { statut: 'rejete', date: jour, detail: 'vote', ...vote } };
      if (dec && /adopt/i.test(dec.statut)) return { ...base, resultat: { statut: 'adopte', date: jour, detail: /consid[ée]r/i.test(dec.statut) ? '49-3' : 'vote', definitif: definitif(dec.statut), ...vote } };
      if (sc) return { ...base, resultat: { statut: sc.resultat === 'Adopté' ? 'adopte' : 'rejete', date: jour, detail: 'scrutin', definitif: sc.resultat === 'Adopté' && definitif(''), ...vote } };
      const retrait = duJour.find((a) => /RTRINI/i.test(a.code) || /retrait de l.initiative|retir[ée]e? de l.ordre du jour/i.test(a.libelle ?? ''));
      if (retrait) return { ...base, resultat: { statut: 'retire', date: jour, detail: 'officiel' } };
      const dgvt = duJour.find((a) => /DGVT/.test(a.code));
      if (dgvt) return { ...base, resultat: { statut: 'interrompu', date: jour, detail: '49-3' } };
      // Les actes officiels sont publiés avec un jour de décalage environ : pas de conclusion avant.
      if (jour >= addDays(TODAY, -1)) return base;
      const report = agenda.find((e) => e.organe === 'seance' && e.date > jour && e.etat !== 'annulee' && (e._refs ?? []).includes(id));
      if (seanceAct) return { ...base, _debattu: true, resultat: { statut: report ? 'reporte' : 'interrompu', date: jour, suite: report?.date } };
      if (report) return { ...base, resultat: { statut: 'reporte', date: jour, suite: report.date } };
      return { ...base, resultat: { statut: 'nonExamine', date: jour } };
    });
    // Débattu sans décision, alors qu'un texte inscrit après lui a aussi été débattu le même jour :
    // la séance est passée à la suite avant la fin de l'examen, le texte a donc été retiré
    // (en journée réservée, par le groupe). Déduction signalée comme telle.
    textesJ.forEach((t, i) => {
      if (t._debattu && textesJ.slice(i + 1).some((x) => x._debattu || (x.resultat && ['adopte', 'rejete'].includes(x.resultat.statut) && x.resultat.date === jour))) {
        t.resultat = { statut: 'retire', date: jour, detail: 'deduit', suite: t.resultat?.suite };
      }
    });
    for (const t of textesJ) delete t._debattu;
    const r = seances.find((e) => e.reserveA);
    journees.push({ date: jour, reserveA: r?.reserveA, reserveDeduite: r?.reserveDeduite, seances: seances.map((e) => ({ uid: e.uid, heure: e.heure })), textes: textesJ });
  }
}

for (const e of agenda) delete e._refs;

const historique = construireHistorique(stock.scrutin, { deputes, voteVersDossier, titres, outDir: OUTDIR });
// Détail des scrutins publiés en direct (votes de chaque groupe et de chaque député), au même
// format que les scrutins de l'open data, tant que ceux-ci ne sont pas encore publiés.
{
  const dir = path.join(RAW, 'scrutins-direct');
  const MAJ = { Pour: 'pours', Contre: 'contres', Abstention: 'abstentions', 'Non votant': 'nonVotantsListe', 'Non votants': 'nonVotantsListe' };
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => /^\d+\.html$/.test(x))) {
    const numero = Number(f.replace('.html', ''));
    const cible = path.join(OUTDIR, 'scrutins', `${numero}.json`);
    if (fs.existsSync(cible)) continue;
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const resume = scrutinsDirect.find((x) => x.numero === numero);
    if (!resume) continue;
    const groupes = [];
    for (const bloc of html.split(/<ul id="groupe/).slice(1)) {
      const g = bloc.match(/data-organe-id="(PO\d+)"/)?.[1]; if (!g) continue;
      const v = { groupe: g, membres: Number(bloc.match(/\((\d+) membres?\)/)?.[1] ?? 0), pours: [], contres: [], abstentions: [], nonVotantsListe: [] };
      for (const part of bloc.split(/<span class="h6[^"]*">/).slice(1)) {
        const cle = MAJ[part.slice(0, part.indexOf('<')).trim()]; if (!cle) continue;
        v[cle] = [...part.matchAll(/data-acteur-id="(PA\d+)/g)].map((m) => m[1]);
      }
      const pour = v.pours.length, contre = v.contres.length, abstention = v.abstentions.length;
      const position = pour >= contre && pour >= abstention && pour ? 'pour' : contre >= abstention && contre ? 'contre' : abstention ? 'abstention' : '';
      groupes.push({ ...v, position, pour, contre, abstention, nonVotants: v.nonVotantsListe.length });
    }
    if (!groupes.length) continue;
    const o = resume.objet.toLowerCase();
    const nb = (re) => Number(decoder(html.replace(/<[^>]+>/g, ' ')).match(re)?.[1] ?? 0);
    fs.mkdirSync(path.dirname(cible), { recursive: true });
    fs.writeFileSync(cible, JSON.stringify({
      id: `VTANR5L17V${numero}`, numero, date: resume.date, objet: resume.objet, type: 'Scrutin public', resultat: resume.resultat,
      categorie: /^l.ensemble/.test(o) ? 'ensemble' : /^l.amendement|^le sous-amendement/.test(o) ? 'amendement' : /^l.article/.test(o) ? 'article' : /motion de censure/.test(o) ? 'censure' : /motion/.test(o) ? 'motion' : 'autre',
      dossier: '', titreDossier: '', demandeur: '', votants: nb(/Nombre de votants\s*:\s*(\d+)/), exprimes: nb(/suffrages exprim[ée]s\s*:\s*(\d+)/), requis: nb(/Majorit[ée] absolue[^:]*:\s*(\d+)/),
      pour: resume.pour, contre: resume.contre, abstention: resume.abstention, url: `https://www.assemblee-nationale.fr/dyn/17/scrutins/${numero}`, groupes, provisoire: true,
    }));
  }
}

const calendriers = ecrireCalendriers(agenda, organesSortie, OUTDIR);
const sortie = {
  aujourdhui: TODAY, maintenant, demo: false, genereLe: NOW.toISOString(),
  historique, calendriers, videosDisponibles,
  groupes, deputes, textes, agenda, scrutins, scrutinsDirect: scrutinsDirect.filter((x) => x.date >= addDays(TODAY, -3)), journees, fil: fil.slice(0, 60), filCommissions: filCommissions.slice(0, 60), documents, decryptages: [], organes: organesSortie,
  sources: Object.fromEntries([['fil', 'agenda et scrutins'], ['agenda', 'agenda des réunions'], ['textes', 'dossiers législatifs'], ['votes', 'scrutins publics'], ['deputes', 'députés et organes']].map(([k, jeu]) => [k, { jeu, actualise: maintenant }])),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(sortie));
const bilan = { groupes: groupes.length, deputes: deputes.length, textes: textes.length, agenda: agenda.length, scrutins: scrutins.length, fil: sortie.fil.length, filCommissions: sortie.filCommissions.length, documents: Object.keys(documents).length, taille_ko: Math.round(fs.statSync(OUT).size / 1024) };
console.log('Fichier écrit :', OUT, bilan);
// Garde-fous : si les volumes sont anormaux, on échoue pour ne pas publier un fichier vide.
if (deputes.length < 400 && !process.env.HEMICYCLE_TEST) { console.error('Trop peu de députés : format des données à vérifier.'); process.exit(2); }

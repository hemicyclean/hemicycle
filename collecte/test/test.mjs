// Test de la collecte sur un petit jeu de données au format de l'open data de l'Assemblée.
// Utilisation : node collecte/test/test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hemi-'));
const w = (rel, obj) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(obj)); };

// Organes (format « un fichier par organe »)
w('amo/json/organe/PO1.json', { organe: { uid: 'PO1', codeType: 'ASSEMBLEE', libelle: 'Assemblée nationale', viMoDe: { dateFin: null } } });
w('amo/json/organe/PO2.json', { organe: { uid: 'PO2', codeType: 'GP', libelle: 'Groupe Exemple', libelleAbrev: 'EX', couleurAssociee: '#123456', viMoDe: { dateFin: null } } });
w('amo/json/organe/PO3.json', { organe: { uid: 'PO3', codeType: 'COMPER', libelle: 'Commission des lois constitutionnelles', viMoDe: { dateFin: null } } });
// Acteur avec mandats (dont un seul objet au lieu d'une liste, comme souvent dans l'open data)
w('amo/json/acteur/PA1.json', { acteur: { uid: { '#text': 'PA1' }, etatCivil: { ident: { civ: 'Mme', prenom: 'Anne', nom: 'Exemple' } }, adresses: { adresse: [{ '@xsi:type': 'AdresseMail_Type', typeLibelle: 'Mèl', valElec: 'anne.exemple@assemblee-nationale.fr' }, { '@xsi:type': 'AdresseSiteWeb_Type', typeLibelle: 'Twitter', valElec: '@anneexemple' }] }, mandats: { mandat: [
  { typeOrgane: 'ASSEMBLEE', dateFin: null, organes: { organeRef: 'PO1' }, election: { lieu: { departement: 'Gironde', numCirco: '3' } }, collaborateurs: { collaborateur: { prenom: 'Paul', nom: 'Aide' } } },
  { typeOrgane: 'GP', dateFin: null, organes: { organeRef: 'PO2' } },
  { typeOrgane: 'COMPER', dateFin: null, organes: { organeRef: 'PO3' } },
] } } });
// Dossier législatif en séance (format « export » avec une liste)
w('dossiers/json/export.json', { export: { dossiersLegislatifs: { dossier: [{ dossierParlementaire: { uid: 'DLR1', titreDossier: { titre: 'encadrement des loyers' }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' },
  actesLegislatifs: { acteLegislatif: { codeActe: 'AN1', dateActe: '2026-10-14T00:00:00+02:00', actesLegislatifs: { acteLegislatif: [
    { codeActe: 'AN1-DEPOT', dateActe: '2026-10-14T00:00:00+02:00' },
    { codeActe: 'AN1-COM', dateActe: '2026-11-20T00:00:00+01:00', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-COM-FOND-SAISIE', organeRef: 'PO3', dateActe: '2026-11-20T00:00:00+01:00' }, { codeActe: 'AN1-COM-FOND-RAPPORT', dateActe: '2026-11-26T00:00:00+01:00' }] } },
    { codeActe: 'AN1-DEBATS', dateActe: '2026-12-08T00:00:00+01:00', actesLegislatifs: { acteLegislatif: { codeActe: 'AN1-DEBATS-SEANCE', dateActe: '2026-12-08T00:00:00+01:00', voteRefs: { voteRef: 'VTA1' } } } },
  ] } } } } }, { dossierParlementaire: { uid: 'DLR2', titreDossier: { titre: 'texte programmé' }, procedureParlementaire: { libelle: 'Projet de loi ordinaire' },
  actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-12-01T00:00:00+01:00' }, { codeActe: 'AN1-DEBATS-SEANCE', dateActe: '2027-01-12T00:00:00+01:00' }] } } }] } } });
w('dossiers/json/document/DOC1.json', { document: { uid: 'DOC1', dossierRef: 'DLR1' } });
// Réunions
w('agenda/json/reunion/RU1.json', { reunion: { uid: 'RU1', '@xsi:type': 'seance_type', timeStampDebut: '2026-12-09T21:30:00.000+01:00', organeReuniRef: 'PO1', cycleDeVie: { etat: 'Confirmé' }, captationVideo: 'true',
  ODJ: { resumeODJ: { item: 'suite de la discussion sur les loyers' }, pointsODJ: { pointODJ: { objet: 'Loyers', dossiersLegislatifsRefs: { dossierRef: 'DLR1' } } } } } });
w('agenda/json/reunion/RU2.json', { reunion: { uid: 'RU2', timeStampDebut: '2026-12-10T09:30:00.000+01:00', organeReuniRef: 'PO3', cycleDeVie: { etat: 'Annulé' } } });
// Journée réservée non mentionnée : deux propositions de loi portées par le même groupe le même jour.
w('dossiers/json/niche.json', { export: { dossiersLegislatifs: { dossier: [3, 4].map((n) => ({ dossierParlementaire: { uid: `DLR${n}`, titreDossier: { titre: `texte de niche ${n}` }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' }, initiateur: { acteurs: { acteur: { acteurRef: 'PA1' } } },
  actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-11-01T00:00:00+01:00' }] } } })) } } });
w('agenda/json/reunion/RU3.json', { reunion: { uid: 'RU3', '@xsi:type': 'seance_type', timeStampDebut: '2026-12-10T09:00:00.000+01:00', organeReuniRef: 'PO1', cycleDeVie: { etat: 'Confirmé' },
  ODJ: { pointsODJ: { pointODJ: [{ objet: 'Discussion de la proposition de loi 3', dossiersLegislatifsRefs: { dossierRef: 'DLR3' } }, { objet: 'Discussion de la proposition de loi 4', dossiersLegislatifsRefs: { dossierRef: 'DLR4' } }] } } } });
// Journée passée : un texte adopté, un texte jamais appelé.
w('dossiers/json/jour.json', { export: { dossiersLegislatifs: { dossier: [
  { dossierParlementaire: { uid: 'DLR5', titreDossier: { titre: 'texte adopté ce jour-là' }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' }, actesLegislatifs: { acteLegislatif: { codeActe: 'AN1', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-11-01T00:00:00+01:00' }, { codeActe: 'AN1-DEBATS', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEBATS-SEANCE', dateActe: '2026-12-03T00:00:00+01:00' }, { codeActe: 'AN1-DEBATS-DEC', dateActe: '2026-12-03T00:00:00+01:00', statutConclusion: { libelle: 'adoptée' } }] } }] } } } } },
  { dossierParlementaire: { uid: 'DLR7', titreDossier: { titre: 'texte retiré par son groupe' }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' }, actesLegislatifs: { acteLegislatif: { codeActe: 'AN1', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-11-01T00:00:00+01:00' }, { codeActe: 'AN1-DEBATS', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEBATS-SEANCE', dateActe: '2026-12-03T00:00:00+01:00' }] } }] } } } } },
  { dossierParlementaire: { uid: 'DLR6', titreDossier: { titre: 'texte jamais appelé' }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' }, actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-11-01T00:00:00+01:00' }] } } },
] } } });
w('agenda/json/reunion/RU4.json', { reunion: { uid: 'RU4', '@xsi:type': 'seance_type', timeStampDebut: '2026-12-03T09:00:00.000+01:00', organeReuniRef: 'PO1', cycleDeVie: { etat: 'Confirmé' },
  ODJ: { pointsODJ: { pointODJ: [{ objet: 'Discussion 7', dossiersLegislatifsRefs: { dossierRef: 'DLR7' } }, { objet: 'Discussion 5', dossiersLegislatifsRefs: { dossierRef: 'DLR5' } }, { objet: 'Discussion 6', dossiersLegislatifsRefs: { dossierRef: 'DLR6' } }] } } } });
fs.writeFileSync(path.join(dir, 'scrutins-direct.html'), `<div data-id="VTANR5L17V10396 / Bloc de style 'scrutin'"><p>Scrutin public n°10396 sur l&#039;ensemble de la proposition de loi relative à l&#039;encadrement des loyers (première lecture).</p><p>Première séance du mercredi 9 décembre 2026</p><p>Pour l'adoption : 56</p><p>Contre : 40</p><p>Abstention : 3</p><p>L&#039;Assemblée nationale a adopté</p></div>`);
fs.mkdirSync(path.join(dir, 'scrutins-direct'), { recursive: true });
fs.writeFileSync(path.join(dir, 'scrutins-direct', '10396.html'), `<p>Nombre de votants : 99</p><ul id="groupeEX" class="x"><li data-organe-id="PO2"><span>(3 membres)</span><ul><li><div><span class="h6 _colored-grey">Pour</span> <span>: 2</span></div><ul><li data-acteur-id="PA1 - PM1">A</li><li data-acteur-id="PA9 - PM9">B</li></ul></li><li><div><span class="h6 _colored-grey">Abstention</span> <span>: 1</span></div><ul><li data-acteur-id="PA8 - PM8">C</li></ul></li></ul></li></ul>`);
// Scrutin
w('scrutins/json/VTA1.json', { scrutin: { uid: 'VTA1', numero: '12', dateScrutin: '2026-12-09', titre: "l'amendement n° 452 à l'article 3", sort: { code: 'adopté' }, objet: { libelle: 'amendement' },
  syntheseVote: { decompte: { pour: '148', contre: '121', abstentions: '9' } }, ventilationVotes: { organe: { groupes: { groupe: { organeRef: 'PO2', vote: { positionMajoritaire: 'pour', decompteNominatif: { pours: { votant: { acteurRef: 'PA1' } }, contres: null } } } } } } } });

const out = process.env.TEST_OUT ?? path.join(dir, 'out.json');
execFileSync(process.execPath, [path.join(import.meta.dirname, '..', 'build.mjs'), dir, out], { env: { ...process.env, HEMICYCLE_TEST: '1', HEMICYCLE_NOW: '2026-12-09T14:27:00Z' }, stdio: 'inherit' });
const d = JSON.parse(fs.readFileSync(out, 'utf8'));

assert.equal(d.aujourdhui, '2026-12-09');
assert.equal(d.maintenant, '15h27');
assert.deepEqual(d.groupes.map((g) => [g.id, g.couleur]), [['PO2', '#123456']]);
assert.equal(d.deputes.length, 1);
assert.equal(d.deputes[0].nom, 'Anne Exemple');
assert.equal(d.deputes[0].circonscription, 'Gironde, 3e circ.');
assert.deepEqual(d.deputes[0].collaborateurs, ['Paul Aide']);
assert.equal(d.deputes[0].groupe, 'PO2');
const j3 = d.journees.find((j) => j.date === '2026-12-03');
assert.deepEqual(j3.textes.map((t) => [t.id, t.resultat?.statut]), [['DLR7', 'retire'], ['DLR5', 'adopte'], ['DLR6', 'nonExamine']], 'résultat des textes d\'une journée passée');
assert.equal(j3.textes[0].resultat.detail, 'deduit', 'retrait déduit : débattu sans décision puis texte suivant examiné');
assert.equal(j3.textes[0].lecture, 'première lecture');
assert.deepEqual(d.scrutinsDirect.map((x) => [x.numero, x.date, x.resultat, x.pour, x.contre, x.abstention]), [[10396, '2026-12-09', 'Adopté', 56, 40, 3]]);
const j9 = d.journees.find((j) => j.date === '2026-12-09');
assert.equal(j9.textes.find((t) => t.id === 'DLR1').resultat.scrutin, 10396, 'scrutin sur l\'ensemble publié en direct');
assert.equal(d.organes.PO3.type, 'permanente');
const det = JSON.parse(fs.readFileSync(path.join(path.dirname(out), 'scrutins', '10396.json'), 'utf8'));
assert.deepEqual([det.categorie, det.votants, det.groupes[0].groupe, det.groupes[0].position, det.groupes[0].pours, det.groupes[0].abstention], ['ensemble', 99, 'PO2', 'pour', ['PA1', 'PA9'], 1], 'votes par groupe d\'un scrutin du jour');
const niche = d.agenda.find((e) => e.uid === 'RU3');
assert.equal(niche.reserveA, 'Groupe Exemple', 'journée réservée déduite des auteurs des textes');
assert.deepEqual(niche.textesJour.map((x) => x.id).sort(), ['DLR3', 'DLR4']);
assert.equal(d.agenda.find((e) => e.uid === 'RU1').reserveA, undefined, 'séance ordinaire non marquée');
d.textes = d.textes.filter((x) => x.id === 'DLR1' || x.id === 'DLR2');
d.scrutins = d.scrutins.filter((x) => x.id === 'VTA1');
assert.equal(d.textes.length, 2);
const t2 = d.textes.find((x) => x.id === 'DLR2');
assert.equal(t2.etape, 0, 'une séance programmée dans le futur ne fait pas avancer le texte');
d.textes = d.textes.filter((x) => x.id === 'DLR1');
assert.equal(d.textes[0].titre, 'Encadrement des loyers');
assert.equal(d.textes[0].type, 'Proposition de loi');
assert.equal(d.textes[0].etape, 2);
assert.equal(d.textes[0].statut, 'En séance');
assert.equal(d.textes[0].commission, 'PO3');
assert.deepEqual(d.textes[0].dates, ['14 oct.', '20 nov.', '8 déc.']);
assert.deepEqual(d.textes[0].positions.PO2[0], 'Pour');
d.agenda = d.agenda.filter((e) => e.uid !== 'RU3' && e.uid !== 'RU4');
assert.equal(d.agenda.length, 2, 'la réunion annulée est conservée');
assert.equal(d.agenda.filter((e) => e.etat === 'annulee').length, 1, 'et signalée comme annulée');
assert.ok(d.agenda.find((e) => e.etat !== 'annulee').genres.includes('seance'), 'catégorie séance');
{
  const dir = path.dirname(out);
  const h = JSON.parse(fs.readFileSync(path.join(dir, 'scrutins.json'), 'utf8'));
  assert.equal(h.nombre, 1, 'historique complet des scrutins');
  const v = JSON.parse(fs.readFileSync(path.join(dir, 'votes', 'PA1.json'), 'utf8'));
  assert.equal(v.votes, 'P', 'votes nominatifs de l’historique');
  const gs = fs.readdirSync(path.join(dir, 'groupes'));
  assert.ok(gs.length >= 1, 'positions des groupes publiées');
  const g = JSON.parse(fs.readFileSync(path.join(dir, 'groupes', gs[0]), 'utf8'));
  assert.equal(g.positions.length, 1); assert.equal(g.decomptes.length, 1);
  const ics = fs.readFileSync(path.join(dir, 'ics', 'seance.ics'), 'utf8');
  assert.match(ics, /BEGIN:VEVENT/); assert.match(ics, /TZID=Europe\/Paris/);
  assert.match(fs.readFileSync(path.join(dir, 'ics', 'tout.ics'), 'utf8'), /STATUS:CANCELLED/, 'annulation transmise aux agendas abonnés');
}
// Vidéos : lecture d'une liste du portail et rattachement à la réunion.
{
  const { lireListe, rattacher } = await import('../videos.mjs');
  const html = '<a class="vr" onmouseout="x" aria-label="Vidéo : 1&egrave;re s&eacute;ance : Questions au Gouvernement du 3 mars 2026" data-title="<span class=\'date\'>3</span>" href="video.123_abc.1ere-seance-3-mars-2026">';
  const v = lireListe(html, 'seance');
  assert.equal(v.length, 1); assert.equal(v[0].date, '2026-03-03'); assert.equal(v[0].titre, '1ère séance : Questions au Gouvernement');
  const ag = [{ date: '2026-03-03', heure: '15h00', organe: 'seance', objet: 'QAG', etat: 'confirmee' }];
  rattacher(ag, {}, v);
  assert.equal(ag[0].videoUrl, 'https://videos.assemblee-nationale.fr/video.123_abc.1ere-seance-3-mars-2026');
}
assert.equal(d.agenda[0].organe, 'seance');
assert.equal(d.agenda[0].heure, '21h30');
assert.equal(d.agenda[0].texte, 'DLR1');
assert.equal(d.agenda[0].video, true);
assert.equal(d.agenda[0].objet, 'Suite de la discussion sur les loyers');
assert.deepEqual(d.scrutins[0].decompte, [148, 121, 9]);
assert.equal(d.scrutins[0].resultat, 'Adopté');
assert.equal(d.scrutins[0].texte, 'DLR1', 'le scrutin est rattaché au texte par voteRefs');
assert.ok(d.fil.some((f) => f.type === 'vote'));
assert.ok(Array.isArray(d.filCommissions));
assert.equal(d.organes.PO3.couleur, '#1B4F72', 'couleur fixe de la commission des lois');
assert.equal(d.organes.PO3.court, 'Lois');
assert.equal(d.documents.DOC1, 'DLR1', 'document relié à son dossier');
assert.ok(d.textes.find((x) => x.id === 'DLR1').derniereEtape.date === '2026-12-08');
assert.ok(!d.fil.some((f) => f.type === 'seance' && f.date === '2026-12-09'), 'une séance pas encore commencée n’est pas un flash');
assert.equal(d.deputes[0].votes, 'P', 'vote nominatif aligné sur les scrutins');
assert.equal(d.deputes[0].contacts.mail, 'anne.exemple@assemblee-nationale.fr');
assert.equal(d.deputes[0].contacts.x, 'anneexemple');
console.log('Tous les tests de la collecte passent.');

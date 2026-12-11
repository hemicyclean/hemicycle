// Tests de l'index de recherche et des archives : node collecte/test/test-index.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { issueDossier, indexScrutins, indexQuestions, indexDossiers, categorieScrutin, lireActeurs } from '../index.mjs';
import { extraire } from '../collaborateurs.mjs';

// Issue d'un dossier
assert.equal(issueDossier([{ code: 'AN1-DEPOT', date: '2023-01-23', statut: '' }, { code: 'PROM-PUB', date: '2023-04-15', titreLoi: 'LOI n° 2023-270 du 14 avril 2023 de financement rectificative de la sécurité sociale pour 2023', loi: '', url: 'https://www.legifrance.gouv.fr/x' }]).loi, 'Loi n° 2023-270');
assert.equal(issueDossier([{ code: 'AN1-DEPOT', date: '2023-01-01', statut: '' }, { code: 'AN1-DEBATS-DEC', date: '2023-02-01', statut: 'rejeté' }]).etat, 'rejete-an');
assert.equal(issueDossier([{ code: 'AN1-DEPOT', date: '2023-01-01', statut: '' }, { code: 'AN1-COM-FOND-SAISIE', date: '2023-01-02', statut: '' }]).etat, 'depose', 'simple renvoi en commission : pas examiné');
assert.equal(issueDossier([{ code: 'AN1-DEPOT', date: '2023-01-01', statut: '' }, { code: 'AN1-COM-FOND-RAPPORT', date: '2023-01-09', statut: '' }]).etat, 'commission');
assert.equal(issueDossier([{ code: 'AN1-DEPOT', date: '2023-01-01', statut: '' }]).etat, 'depose');
assert.equal(issueDossier([{ code: 'AN1-DEBATS-DEC', date: '2023-02-01', statut: 'adopté' }, { code: 'SN1-DEBATS-DEC', date: '2023-03-01', statut: 'adopté' }]).etat, 'adopte-senat');
assert.equal(categorieScrutin("l'ensemble du projet de loi relatif à l'immigration", 'Scrutin solennel'), 'ensemble');
assert.equal(categorieScrutin("l'amendement n° 12 de M. X à l'article 3", ''), 'amendement');

// Scrutins avec votes nominatifs et dossiers
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'idx-'));
const ecr = (f, o) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), JSON.stringify(o)); };
ecr('d16/json/dossierParlementaire/DLR1.json', { dossierParlementaire: { uid: 'DLR1', titreDossier: { titre: 'Projet de loi pour contrôler l’immigration' }, procedureParlementaire: { libelle: 'Projet de loi ordinaire' }, initiateur: { acteurs: { acteur: { acteurRef: 'PA1' } } }, actesLegislatifs: { acteLegislatif: { codeActe: 'AN1', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2023-11-01T00:00:00' }, { codeActe: 'AN1-DEBATS-DEC', dateActe: '2023-12-19T00:00:00', statutConclusion: { libelle: 'adopté' }, voteRefs: { voteRef: 'VTANR5L16V3000' } }] } } } } });
ecr('s16/json/VTANR5L16V3000.json', { scrutin: { uid: 'VTANR5L16V3000', numero: '3000', dateScrutin: '2023-12-19', typeVote: { codeTypeVote: 'SPS' }, sort: { code: 'adopté' }, objet: { libelle: "l'ensemble du projet de loi pour contrôler l'immigration" }, syntheseVote: { decompte: { pour: '2', contre: '1', abstentions: '0' } }, ventilationVotes: { organe: { groupes: { groupe: [
  { organeRef: 'PO1', nombreMembresGroupe: '3', vote: { positionMajoritaire: 'pour', decompteVoix: { pour: '2', contre: '0', abstentions: '0' }, decompteNominatif: { pours: { votant: [{ acteurRef: 'PA1', parDelegation: 'false' }, { acteurRef: 'PA2', parDelegation: 'true' }] } } } },
  { organeRef: 'PO2', nombreMembresGroupe: '1', vote: { positionMajoritaire: 'contre', decompteVoix: { pour: '0', contre: '1', abstentions: '0' }, decompteNominatif: { contres: { votant: { acteurRef: 'PA3', parDelegation: 'false' } } } } },
] } } } } });
const dos = indexDossiers([[16, path.join(tmp, 'd16')]]);
assert.equal(dos.lignes.length, 1);
assert.equal(dos.lignes[0][5], 'adopte-an');
assert.equal(dos.lignes[0][8], 'immigration');
assert.equal(dos.lignes[0][12], '2023-12-19', 'date du premier passage en séance');
const s = indexScrutins(16, path.join(tmp, 's16'), dos.voteVersDossier);
assert.equal(s.lignes[0][9], 'DLR1');
assert.equal(s.lignes[0][12], 'ensemble');
assert.deepEqual(s.lignes[0][13][1], ['PO2', 'C', 0, 1, 0, 1]);
assert.deepEqual(s.details.get(3000).PO1.P, ['1', '2']);
assert.equal(s.parDepute.get('PA2').get(0), 'p');
assert.equal(s.parDepute.get('PA3').get(0), 'C');

// Questions
ecr('q16/json/Q1.json', { question: { uid: 'QANR5L16QE1', identifiant: { numero: '1' }, auteur: { identite: { acteurRef: 'PA1' } }, indexationAN: { rubrique: 'santé', analyses: { analyse: 'Déserts médicaux' } }, textesQuestion: { texteQuestion: { infoJO: { dateJO: '2022-08-02' } } } } });
const q = indexQuestions(16, path.join(tmp, 'q16'));
assert.deepEqual(q.lignes[0].slice(0, 7), ['QANR5L16QE1', 1, 'PA1', '2022-08-02', 'santé', 'Déserts médicaux', '']);

// Format d'export en un seul fichier (XIVe législature)
ecr('s14/Scrutins_XIV.json', { scrutins: { scrutin: [{ uid: 'VTANR5L14V1', numero: '1', dateScrutin: '2012-07-05', typeVote: { codeTypeVote: 'SPO' }, sort: { code: 'rejeté' }, objet: { libelle: "l'amendement n° 3" }, syntheseVote: { decompte: { pour: '1', contre: '2', abstentions: '0' } } }, { uid: 'VTANR5L14V2', numero: '2', dateScrutin: '2012-07-06', sort: { code: 'adopté' }, objet: { libelle: "l'ensemble du projet de loi" }, syntheseVote: { decompte: {} } }] } });
assert.equal(indexScrutins(14, path.join(tmp, 's14'), new Map()).nombre, 2);
ecr('d14/Dossiers_XIV.json', { export: { dossiersLegislatifs: { dossier: [{ dossierParlementaire: { uid: 'DLR14', titreDossier: { titre: 'Loi XIV' }, procedureParlementaire: { libelle: 'Projet de loi ordinaire' }, actesLegislatifs: { acteLegislatif: { codeActe: 'PROM-PUB', dateActe: '2013-01-01', titreLoi: 'LOI n° 2013-1 du 1er janvier 2013' } } } }] } } });
assert.equal(indexDossiers([[14, path.join(tmp, 'd14')]]).lignes[0][7], 'Loi n° 2013-1');

// Collaborateurs
assert.deepEqual(extraire('<span class="h5">Collaborateurs</span><ul class="pipe-list"><li>\n<span>Albéric Ferrand</span></li><li><span>Adrien Thi&eacute;baut</span></li></ul>'), ['Albéric Ferrand', 'Adrien Thiébaut']);
// Sièges dans l'hémicycle, par législature
ecr('amo/acteur/PA9.json', { acteur: { uid: { '#text': 'PA9' }, etatCivil: { ident: { prenom: 'Ada', nom: 'Martin' } }, mandats: { mandat: [
  { typeOrgane: 'ASSEMBLEE', legislature: '16', mandature: { placeHemicycle: '120' } }, { typeOrgane: 'ASSEMBLEE', legislature: '17', mandature: { placeHemicycle: '045' } }, { typeOrgane: 'GP', legislature: '17' }] } } });
const la = lireActeurs(path.join(tmp, 'amo'));
assert.equal(la.acteurs.PA9, 'Ada Martin');
assert.deepEqual(la.places, { 16: { PA9: 120 }, 17: { PA9: 45 } });
console.log('Tests de l’index : OK');

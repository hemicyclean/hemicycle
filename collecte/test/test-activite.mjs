// Test du statut des amendements : sort officiel, irrecevabilité, texte inscrit mais jamais atteint.
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { construireActivite } from '../activite.mjs';
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'activite-')); const d = path.join(base, 'raw');
const w = (f, o) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), JSON.stringify(o)); };
const am = (n, etat, sort, doc = '100') => ({ amendement: { uid: `AMANR5L17PO838901B${doc}P0D1N00000${n}`, identification: { numeroLong: String(n) }, texteLegislatifRef: `PIONANR5L17B${doc}`, signataires: { auteur: { acteurRef: 'PA1' }, cosignataires: { acteurRef: ['PA2'] } }, cycleDeVie: { dateDepot: '2026-11-20', etatDesTraitements: { etat: { libelle: etat }, sousEtat: {} }, sort: sort ?? { '@xsi:nil': 'true' } }, pointeurFragmentTexte: { division: { articleDesignationCourte: 'ART. 1' } }, corps: { contenuAuteur: { exposeSommaire: '<p>Test.</p>' } } } });
w('amendements/json/DLR5L17N1/PIONANR5L17B100/1.json', am(1, 'Discuté', 'Adopté'));
w('amendements/json/DLR5L17N1/PIONANR5L17B100/2.json', am(2, 'A discuter'));
w('amendements/json/DLR5L17N1/PIONANR5L17B100/3.json', am(3, 'Irrecevable 40'));
w('dossiers/d.json', { dossierParlementaire: { uid: 'DLR5L17N1', titreDossier: { titre: 'mettre fin aux tests' }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' }, actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-11-01T00:00:00', texteAssocie: 'PIONANR5L17B100' }] } }] } } });
w('amendements/json/DLR5L17N2/PIONANR5L17B200/4.json', am(4, 'En traitement', null, '200'));
w('dossiers/d2.json', { dossierParlementaire: { uid: 'DLR5L17N2', titreDossier: { titre: 'texte rejeté' }, procedureParlementaire: { libelle: 'Proposition de loi ordinaire' }, actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEPOT', dateActe: '2026-11-01T00:00:00', texteAssocie: 'PIONANR5L17B200' }, { codeActe: 'AN1-DEBATS', actesLegislatifs: { acteLegislatif: [{ codeActe: 'AN1-DEBATS-SEANCE', dateActe: '2026-11-25T00:00:00' }, { codeActe: 'AN1-DEBATS-DEC', dateActe: '2026-11-25T00:00:00', statutConclusion: { libelle: 'rejetée' } }] } }] } }] } } });
w('agenda/r.json', { reunion: { uid: 'RU1', timeStampDebut: '2026-11-27T09:00:00', organeReuniRef: 'PO838901', odj: { x: 'DLR5L17N1' } } });
const auteur = (id, qualite) => ({ acteur: { acteurRef: id, qualite } });
w('dossiers/ppr.json', { document: { uid: 'PNREANR5L17B0006', dossierRef: 'DLR5L17N3', titres: { titrePrincipalCourt: 'condamner l’oppression' }, classification: { famille: { depot: { code: 'INITDEP' } }, type: { code: 'PNRE' }, sousType: { libelle: 'en application de Article 34-1 de la Constitution' } }, cycleDeVie: { chrono: { dateDepot: '2024-07-22T00:00:00' } }, notice: { numNotice: '6' }, auteurs: { auteur: auteur('PA1', 'auteur') }, coSignataires: { coSignataire: { acteur: { acteurRef: 'PA2' }, dateRetraitCosignature: null } } } });
w('dossiers/rapp.json', { document: { uid: 'RAPPANR5L17B0468', dossierRef: 'DLR5L17N4', titres: { titrePrincipalCourt: 'rapport sur le projet de loi de finances pour 2025' }, classification: { type: { code: 'RAPP' } }, cycleDeVie: { chrono: { dateDepot: '2024-10-19T00:00:00' } }, notice: { numNotice: '468', formule: 'sur le projet de loi de finances pour 2025' }, auteurs: { auteur: [auteur('PA1', 'rapporteur général')] },
  divisions: { division: [
    { uid: 'RAPPANR5L17B0468-tI', denominationStructurelle: 'Tome I', titres: { titrePrincipalCourt: 'Exposé général' }, auteurs: { auteur: [auteur('PA1', 'rapporteur général')] } },
    { uid: 'RAPPANR5L17B0468-tIII', denominationStructurelle: 'Tome III', titres: { titrePrincipalCourt: 'Missions' }, auteurs: { auteur: [auteur('PA1', 'rapporteur général')] }, divisions: { division: [
      { uid: 'RAPPANR5L17B0468-tIII-a12', denominationStructurelle: 'Annexe 12', titres: { titrePrincipalCourt: 'Défense' }, auteurs: { auteur: [auteur('PA1', 'rapporteur général'), auteur('PA2', 'rapporteur spécial')] } }] } }] } } });
construireActivite({ raw: d, out: path.join(base, 'out'), deputes: ['PA1', 'PA2'] });
const a = JSON.parse(fs.readFileSync(path.join(base, 'out/amendements/PA1.json'), 'utf8'));
const etat = (n) => a.auteur.find((l) => l[1] === String(n))[7];
assert.equal(etat(1), 'adopte'); assert.equal(etat(3), 'irrecevable');
assert.equal(etat(2), 'nonExamine', 'jamais « à examiner » par défaut : texte inscrit le 27/11 mais jamais discuté');
assert.equal(etat(4), 'nonExamine', 'texte rejeté : amendements restants non examinés');
assert.equal(a.auteur.find((l) => l[1] === '4')[8], 'texte-rejete');
assert.equal(a.titres.DLR5L17N1, 'Mettre fin aux tests', 'texte de rattachement identifié');
assert.equal(JSON.parse(fs.readFileSync(path.join(base, 'out/amendements/PA2.json'), 'utf8')).cosigne.length, 4, 'cosignatures complètes');
const doc1 = JSON.parse(fs.readFileSync(path.join(base, 'out/documents/PA1.json'), 'utf8')).documents;
const doc2 = JSON.parse(fs.readFileSync(path.join(base, 'out/documents/PA2.json'), 'utf8')).documents;
assert.deepEqual(doc1.map((x) => [x.type, x.role, x.nature]).sort(), [['ppr', 'auteur', 'article 34-1'], ['rapport', 'rapporteur général', '']], 'PPR et rapport général, une seule fois');
assert.equal(doc1.find((x) => x.type === 'rapport').budget, true, 'rapport budgétaire repéré');
const spec = doc2.find((x) => x.type === 'rapport');
assert.equal(spec.role, 'rapporteur spécial'); assert.equal(spec.partie, 'Tome III : Missions · Annexe 12 : Défense'); assert.equal(spec.uid, 'RAPPANR5L17B0468-tIII-a12');
assert.equal(doc2.find((x) => x.type === 'ppr').role, 'cosignataire');
console.log('Tests des amendements et documents : OK');

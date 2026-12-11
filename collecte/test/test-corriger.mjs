// Tests de la vérification des statuts : node collecte/test/test-corriger.mjs
import assert from 'node:assert/strict';
import { conclureJournee, corrigerAmendement, majJournal, evenement, sortReel } from '../corriger.mjs';

assert.equal(sortReel('Aucun'), null);
assert.equal(sortReel('Adopté'), 'Adopté');

// Journal : sorts réels seulement, conservés d'un passage à l'autre.
const j1 = majJournal(null, [{ uid: 'EX1', organeRef: 'PO838901', statut: 'En cours', texte: { uid: 'DOC1', bibard: '1', libelle: 'Forêt' } }, { uid: 'EXC', organeRef: 'PO1', texte: {} }],
  { EX1: { places: [{ amendements: [{ uid: 'A1', sort: 'Adopté' }, { uid: 'A2', sort: 'Aucun' }] }] } }, '2026-12-10');
assert.deepEqual(j1.examens.EX1.sorts, { A1: 'Adopté' });
assert.equal(j1.examens.EX1.total, 2);
assert.equal(j1.examens.EXC, undefined, 'commissions ignorées');
const j2 = majJournal(j1, [], {}, '2026-12-11');
assert.deepEqual(j2.examens.EX1.sorts, { A1: 'Adopté' }, 'conservé quand eLiasse ne le liste plus');

// Niche terminée : un texte retiré (amendements restants, texte suivant voté), deux non atteints.
const niche = { date: '2026-12-10', reserveA: 'Les Démocrates', textes: [
  { id: 'T1', titre: 'Un', resultat: { statut: 'adopte', date: '2026-12-10' } },
  { id: 'T2', titre: 'Forêt' },
  { id: 'T3', titre: 'Trois', resultat: { statut: 'adopte', date: '2026-12-10' } },
  { id: 'T4', titre: 'Quatre' },
  { id: 'T5', titre: 'Cinq' },
] };
const ex = { T2: { total: 139, sorts: {} }, T3: { total: 3, sorts: { a: 'Adopté', b: 'Rejeté', c: 'Tombé' } }, T5: { total: 2, sorts: {} } };
const futurs = new Map([['T4', { date: '2026-12-17', heure: '9h00' }]]);
const c = conclureJournee(niche, (id) => ex[id], '2026-12-11', futurs);
assert.deepEqual(c.textes.map((t) => t.resultat?.statut), ['adopte', 'retire', 'adopte', 'reporte', 'nonExamine']);
assert.equal(c.textes[1].resultat.restants, 139);
assert.equal(c.textes[4].resultat.fin, 'niche');
assert.equal(c.textes[2].amendements.sorts['Tombé'], 1);
assert.equal(conclureJournee(niche, (id) => ex[id], '2026-12-10', futurs), niche, 'le jour même : rien n’est conclu ici');
assert.deepEqual(conclureJournee({ ...niche, textes: [{ id: 'T9', titre: 'x' }] }, () => undefined, '2026-12-11', new Map()).textes[0].resultat, undefined, 'sans aucun signal, rien n’est conclu');

// Amendements
const ctx = { sortDe: (uid) => (uid === 'S1' ? { sort: 'Tombé', date: '2026-12-10' } : undefined), journeeDe: (d, dos) => c.textes.find((t) => t.id === dos), futurs, aujourdhui: '2026-12-11' };
const am = (o) => ({ organeId: 'PO838901', etat: 'aExaminer', raison: 'reinscrit', dateEtat: '2026-12-10', ...o });
assert.deepEqual(corrigerAmendement(am({ uid: 'S1', dossier: 'T3' }), ctx), { etat: 'tombe', raison: 'tombe', dateEtat: '2026-12-10', detail: 'Sort publié en séance (eLiasse)' });
assert.equal(corrigerAmendement(am({ uid: 'X', dossier: 'T5' }), ctx).raison, 'niche-terminee', 'niche terminée, texte non atteint');
assert.equal(corrigerAmendement(am({ uid: 'X', dossier: 'T2' }), ctx).raison, 'texte-retire');
assert.deepEqual(corrigerAmendement(am({ uid: 'X', dossier: 'T4' }), ctx), { etat: 'aExaminer', raison: 'reinscrit', dateEtat: '2026-12-17', heure: '9h00' });
assert.equal(corrigerAmendement(am({ uid: 'X', dossier: 'INCONNU' }), ctx).raison, 'en-attente', 'sans information : en attente, jamais « à défendre »');
assert.equal(corrigerAmendement(am({ uid: 'X', dossier: 'T5', dateEtat: '2026-12-11' }), ctx), null, 'séance du jour : inchangé');
assert.equal(corrigerAmendement(am({ uid: 'S1', etat: 'adopte' }), ctx), null, 'sort officiel déjà publié : inchangé');

// Événement
const ev = evenement(c, [{ points: ['Proposition de loi…'] }]);
assert.equal(ev.type, 'niche'); assert.equal(ev.titre, 'Niche parlementaire · Les Démocrates');
const cens = evenement({ date: '2026-12-11', textes: [{ id: 'P', titre: 'Projet de loi de financement de la sécurité sociale pour 2027' }] }, [{ objet: 'x', points: ['Discussion de deux motions de censure (art. 49, al. 3 de la Constitution ; nlle lect. PLFSS pour 2027)', 'Vote sur la motion de censure déposée par Mme A et 115 députés', 'Vote sur la motion de censure déposée par M. B et 59 députés'] }]);
assert.equal(cens.titre, 'Deux motions de censure');
assert.equal(cens.phrase, 'Après le recours au 49.3 sur le budget de la Sécurité sociale, les députés examinent deux motions de censure.');
console.log('Tests de la vérification des statuts : OK');

// Exposé des motifs
const { extraireExpose } = await import('../exposes.mjs');
const html = '<p>EXPOSÉ DES MOTIFS</p><p>Mesdames, Messieurs,</p><p>La simplification de l&#8217;action publique est une exigence démocratique autant qu&rsquo;un impératif d’efficacité.</p><p>Elle est d’abord une exigence démocratique, parce que la complexité des règles crée des inégalités.</p>';
assert.equal(extraireExpose(html), 'La simplification de l’action publique est une exigence démocratique autant qu’un impératif d’efficacité.\n\nElle est d’abord une exigence démocratique, parce que la complexité des règles crée des inégalités.');
assert.equal(extraireExpose('<p>rien</p>'), '');
console.log('Tests de l’exposé des motifs : OK');

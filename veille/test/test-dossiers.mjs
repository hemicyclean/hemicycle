// Logique éditoriale des actualités (app/src/data/dossiersActu.ts) sur un cas réel :
// PLFSS 2027, deux recours successifs au 49.3 et leurs motions de censure (décembre 2026).
import assert from 'node:assert/strict';
import { construireDossiers, titreInfo } from '../../app/src/data/dossiersActu.ts';
import { lireAnnonces } from '../../app/src/data/annonces.ts';
import { lireActualiteMotions } from '../../app/src/data/engagements.ts';
import { readFileSync } from 'node:fs';
const FIX = (f) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8');

const PLFSS = { id: 'DLR5L17N54951', titre: 'Projet de loi de financement de la sécurité sociale pour 2027', type: 'Projet de loi', source: 'https://www.assemblee-nationale.fr/dyn/17/dossiers/DLR5L17N54951', derniereActivite: '2026-12-11',
  chronologie: [{ date: '2026-10-01', code: 'AN1-DEPOT', libelle: 'Dépôt' }, { date: '2026-11-26', code: 'CMP-DEC', libelle: 'Décision de la CMP', statut: 'Désaccord' }, { date: '2026-11-20', code: 'ANNLEC-DEPOT', libelle: 'Dépôt' },
    { date: '2026-12-08', code: 'ANNLEC-DGVT', libelle: 'Dépôt d’une déclaration du gouvernement' }, { date: '2026-12-08', code: 'ANNLEC-MOTION', libelle: 'Motion de censure' }] };
const PLF = { id: 'DLR5L17N54629', titre: 'Projet de loi de finances pour 2027', type: 'Projet de loi', source: 'x', derniereActivite: '2026-12-11', chronologie: [{ date: '2026-12-09', code: 'ANNLEC-DEPOT', libelle: 'Dépôt' }] };
const data = {
  textes: [PLFSS, PLF], journees: [], fil: [], groupes: [{ id: 'PO1', nom: 'La France insoumise' }, { id: 'PO2', nom: 'Socialistes' }],
  deputes: [{ id: 'PA1', nom: 'Mathilde Panot', groupe: 'PO1' }, { id: 'PA2', nom: 'Boris Vallaud', groupe: 'PO2' }],
  agenda: [{ id: 1, organe: 'seance', date: '2026-12-11', heure: '9h00', etat: 'confirmee', objet: '', deputes: [], textes: ['DLR5L17N54951'], points: [
    "Discussion de deux motions de censure déposées en application de l'article 49, alinéa 3, de la Constitution (nouvelle lecture de l'article liminaire et de la…",
    'Vote sur la motion de censure déposée par Mme Panot, Mme Chatelain, M. Peu et 115 députés', 'Vote sur la motion de censure déposée par M. Vallaud et 59 députés'] }],
  scrutins: [
    { numero: 10419, date: '2026-12-11', objet: "La motion de censure déposée en application de l'article 49, alinéa 3, de la Constitution par Mme Mathilde Panot, Mme Cyrielle Chatelain, M. Stéphane Peu et 115 députés.", resultat: 'Rejeté', decompte: [125, 0, 0] },
    { numero: 10420, date: '2026-12-11', objet: "La motion de censure déposée en application de l'article 49, alinéa 3, de la Constitution par M. Boris Vallaud et 59 députés.", resultat: 'Rejeté', decompte: [172, 0, 0] }],
};
const L = (t) => ({ ligne_type: 'LIBRE', ligne_libelle_1: t });
const der = { racine: { jaune: { id: '15413', jaune_date_time: '2026-12-14T09:00:00.000+01:00', extract_date_time: '2026-12-11T17:38:45.000+01:00' }, contenu: { phase: [{ phase_type: 'IS', ligne: [
  { ligne_type: 'NEXTSEANCEL3', ligne_libelle_1: 'À 9 HEURES' }, L('Deux motions de censure'), L('(art. 49, al. 3, de la Constitution) (discussion commune et votes)'), L('(deuxième partie du PLFSS pour 2027) '), L('PLFSS pour 2027 (nouvelle lecture) (suite)'),
  L('Deux motions de censure'), L('(art. 49, al. 3, de la Constitution) (discussion commune et votes)'), L('(première partie du projet de loi de finances pour 2027)'), L('Projet de loi de finances pour 2027 (nouvelle lecture) (suite)')] }] } } };
const annonces = lireAnnonces(der);
assert.equal(annonces.length, 2);
assert.deepEqual(annonces.map((a) => [a.texte, a.nombre, a.article, a.publieLe, a.heure]), [['plfss', 2, '49-3', '2026-12-11', '9 h'], ['plf', 2, '49-3', '2026-12-11', '9 h']]);

// Le 11 décembre au soir : premières motions rejetées, nouveaux 49.3 annoncés.
let h = construireDossiers(data, [], annonces, '2026-12-11');
const ss = h.tous.find((d) => d.id === 'censure-DLR5L17N54951');
assert.equal(ss.recours.length, 2, 'deux recours distincts au 49.3 sur le PLFSS');
const [r1, r2] = ss.recours;
assert.equal(r1.issue, 'rejetees'); assert.equal(r1.engagement.date, '2026-12-08');
assert.deepEqual(r1.motions.map((m) => [m.scrutin.numero, m.scrutin.pour, m.groupes[0]]), [[10419, 125, 'La France insoumise'], [10420, 172, 'Socialistes']], 'chaque vote rattaché à sa motion');
assert.equal(r2.issue, 'depot-annonce'); assert.equal(r2.objet, 'la deuxième partie'); assert.deepEqual(r2.engagement, { date: '2026-12-11', source: 'annonce' });
assert.deepEqual(r2.motions.map((m) => [m.statut, m.depot, m.scrutin, m.examen.confirme]), [['annoncee', undefined, undefined, false], ['annoncee', undefined, undefined, false]], 'nouvelles motions : ni l’ancien dépôt ni les anciens votes');
assert.notEqual(r1.id, r2.id); assert.equal(r1.motions[0].statut, 'rejetee'); assert.equal(r1.motions[0].depot, undefined, 'pas de date de dépôt déduite d’un acte non nominatif');
assert.equal(ss.titre, 'Nouveau 49.3 : deux motions de censure annoncées');
assert.match(ss.resume, /deuxième partie du texte\. Examen annoncé lundi 14 décembre à 9 h, à confirmer par l’ordre du jour officiel\. Les deux motions précédentes ont été rejetées aujourd’hui\./);
assert.equal(ss.prochaine.libelle, 'Discussion et vote de deux motions de censure'); assert.match(ss.prochaine.detail, /pas encore inscrite/);
const plf = h.tous.find((d) => d.id === 'censure-DLR5L17N54629');
assert.equal(plf.titre, '49.3 : deux motions de censure annoncées'); assert.equal(plf.recours.length, 1);
assert.deepEqual(h.une.map((d) => d.id), ['situation-censure'], 'une seule actualité d’ensemble à la une');
const sit = h.une[0];
assert.equal(sit.titre, 'Deux nouveaux 49.3 sur les budgets 2027');
assert.equal(sit.resume, 'Quatre motions de censure annoncées, dépôt pas encore publié. Vote annoncé lundi 14 décembre à 9 h : 289 voix sont nécessaires pour renverser le Gouvernement.', 'jamais « à voter » sans dépôt officiel');
assert.deepEqual(sit.enfants.sort(), ['censure-DLR5L17N54629', 'censure-DLR5L17N54951']);
assert.ok(!h.enCours.some((d) => d.type === 'censure'), 'les sous-dossiers ne sont pas répétés ailleurs');

// Le 11 décembre au matin, avant les votes : la première séquence est à la une, votée aujourd'hui.
h = construireDossiers({ ...data, scrutins: [] }, [], [], '2026-12-11');
assert.equal(h.une[0].titre, '49.3 : deux motions de censure votées aujourd’hui'); assert.equal(h.une[0].etat, 'a-venir', 'rien n’est « en cours » tant que la séance n’examine pas les motions'); assert.equal(h.une[0].statut, 'Examen programmé · aujourd’hui à 9 h');
h = construireDossiers({ ...data, scrutins: [] }, [], [], '2026-12-11', [], true);
assert.equal(h.une[0].etat, 'en-cours'); assert.equal(h.une[0].statut, 'Motions en cours d’examen');

// Lundi 14 après les votes (scrutins lus en direct) : titre et résumé suivent le dernier fait confirmé.
const live = [{ numero: 10500, date: '2026-12-14', objet: 'La motion de censure déposée par Mme Mathilde Panot et 70 députés', pour: 130, resultat: 'Rejeté' }, { numero: 10501, date: '2026-12-14', objet: 'La motion de censure déposée par M. Boris Vallaud et 60 députés', pour: 160, resultat: 'Rejeté' }];
// L'ordre du jour officiel confirme ensuite l'examen : statut « examen programmé ».
const odj14 = { id: 2, organe: 'seance', date: '2026-12-14', heure: '9h00', etat: 'confirmee', objet: '', deputes: [], textes: ['DLR5L17N54951'], points: ["Discussion de deux motions de censure déposées en application de l'article 49, alinéa 3, de la Constitution (nouvelle lecture de la deuxième partie)", 'Vote sur la motion de censure déposée par Mme Panot et 70 députés', 'Vote sur la motion de censure déposée par M. Vallaud et 60 députés'] };
h = construireDossiers({ ...data, textes: [PLFSS], agenda: [...data.agenda, odj14] }, [], annonces.slice(0, 1), '2026-12-12');
const r2b = h.tous.find((d) => d.id === 'censure-DLR5L17N54951').recours[1];
assert.deepEqual(r2b.motions.map((m) => [m.statut, m.auteurs, m.examen.confirme]), [['examen-programme', 'Mme Panot', true], ['examen-programme', 'M. Vallaud', true]]);
const seul = { ...data, textes: [PLFSS], agenda: [...data.agenda, odj14] };
h = construireDossiers(seul, live, annonces.slice(0, 1), '2026-12-14');
const apres = h.tous[0];
assert.equal(apres.recours[1].issue, 'rejetees');
assert.equal(apres.titre, 'Motions de censure rejetées : le Gouvernement reste en place');
assert.match(apres.resume, /^Les deux motions ont recueilli 130 et 160 voix, loin des 289 nécessaires\. La deuxième partie du texte est donc considérée comme adoptée\./);
assert.deepEqual(apres.recours[0].motions.map((m) => m.scrutin.numero), [10419, 10420], 'les votes du 11 restent attachés au 1er recours');

// Soir du 11 décembre : les actualités officielles de l'Assemblée confirment les quatre dépôts.
const engs = [lireActualiteMotions(FIX('an-motions-plfss.html'), 'https://an/plfss'), lireActualiteMotions(FIX('an-motions-plf.html'), 'https://an/plf')];
h = construireDossiers(data, [], annonces, '2026-12-11', [], false, engs);
const ss2 = h.tous.find((d) => d.id === 'censure-DLR5L17N54951');
const [a1, a2] = ss2.recours;
assert.equal(a1.objet, 'l’article liminaire et la première partie', 'partie exacte du recours du 8 décembre');
assert.deepEqual(a1.motions.map((m) => [m.statut, m.depot, m.depotHeure, m.scrutin.pour]), [['rejetee', '2026-12-08', '16h45', 125], ['rejetee', '2026-12-08', '19h45', 172]]);
assert.equal(a2.objet, 'la deuxième partie et l’article liminaire (coordination)', 'partie exacte du nouveau recours');
assert.deepEqual(a2.engagement, { date: '2026-12-11', moment: 'matin', source: 'officiel' });
assert.equal(a2.lecture, 'nouvelle lecture');
assert.deepEqual(a2.motions.map((m) => [m.statut, m.auteurs, m.signataires, m.depot, m.depotHeure, m.document, m.scrutin]),
  [['examen-annonce', 'Cyrielle Chatelain, Mathilde Panot, Stéphane Peu', 118, '2026-12-11', '12h00', 'l17b3488-n27', undefined], ['examen-annonce', 'Boris Vallaud', 61, '2026-12-11', '16h40', 'l17b3488-n29', undefined]]);
assert.notEqual(a1.id, a2.id);
assert.equal(ss2.titre, 'Nouveau 49.3 : deux motions de censure déposées');
assert.equal(ss2.court, 'Budget de la Sécurité sociale 2027'); assert.equal(ss2.sigle, 'PLFSS');
const plf2 = h.tous.find((d) => d.id === 'censure-DLR5L17N54629');
assert.deepEqual(plf2.recours[0].motions.map((m) => [m.auteurs, m.depotHeure]), [['Cyrielle Chatelain, Mathilde Panot, Stéphane Peu', '16h32'], ['Boris Vallaud', '16h40']]);
assert.equal(plf2.recours[0].engagement.moment, 'après-midi');
const sit2 = h.une[0];
assert.equal(sit2.titre, 'Deux nouveaux 49.3 sur les budgets 2027');
assert.equal(sit2.resume, 'Quatre motions de censure déposées. Vote annoncé lundi 14 décembre à 9 h : 289 voix sont nécessaires pour renverser le Gouvernement.');
assert.deepEqual(sit2.questions.map((q) => q.q), ['Que s’est-il passé ?', 'Pourquoi ?', 'Qui défend quoi ?', 'Quelles conséquences ?', 'Et maintenant ?']);
assert.deepEqual(ss2.questions.map((q) => q.q), ['Que s’est-il passé ?', 'Pourquoi ?', 'Qui défend quoi ?', 'Quelles conséquences ?', 'Et maintenant ?']);
// Les anciennes motions (rejetées) ne comptent jamais parmi celles qui restent à voter.
const aVoter = h.tous.filter((d) => d.type === 'censure').flatMap((d) => d.recours.flatMap((r) => r.motions)).filter((m) => !['rejetee', 'adoptee', 'annoncee'].includes(m.statut));
assert.equal(aVoter.length, 4);

// Fil : titres courts, et pas de doublon avec « À la une ».
assert.equal(titreInfo('Décision de la CMP (accord) : Moderniser et rééquilibrer le fonctionnement du titre-restaurant'), 'Moderniser et rééquilibrer le fonctionnement du titre-restaurant : accord entre l’Assemblée et le Sénat');
const avecFil = { ...data, fil: [{ id: 'vVTANR5L17V10419', date: '2026-12-11', heure: '', type: 'vote', important: true, titre: 'Motion de censure rejetée (125 pour, 0 contre) : x', lien: '/direct' }] };
h = construireDossiers(avecFil, [], [], '2026-12-11');
assert.equal(h.infos.filter((i) => i.id === 'vVTANR5L17V10419').length, 0, 'le vote qui fait la une n’est pas répété');
h = construireDossiers(avecFil, [], annonces, '2026-12-11');
assert.equal(h.infos.filter((i) => i.id === 'vVTANR5L17V10419').length, 0, 'jamais en double dans le fil');
assert.equal(h.plusTot.length, 1, 'les motions rejetées aujourd’hui restent visibles, à part du nouveau recours');
assert.equal(h.plusTot[0].titre, 'Deux motions de censure rejetées');
assert.deepEqual(h.plusTot[0].motions.map((m) => m.scrutin.pour), [125, 172]);
assert.equal(titreInfo('Décision de la CMP (Désaccord) : Projet de loi de finances pour 2027'), 'Projet de loi de finances 2027 : désaccord entre l’Assemblée et le Sénat');
// Lundi : quatre motions votées le même jour, deux par texte, avec les mêmes premiers signataires.
// Sans lien officiel, le nombre de cosignataires départage Chatelain (115 / 113) ; Vallaud (60 / 60) reste non rattaché.
const odjPlf = { id: 3, organe: 'seance', date: '2026-12-14', heure: '9h00', etat: 'confirmee', objet: '', deputes: [], textes: ['DLR5L17N54629'], points: ["Discussion de deux motions de censure déposées en application de l'article 49, alinéa 3, de la Constitution (nouvelle lecture de la première partie)", 'Vote sur la motion de censure déposée par Mme Chatelain, Mme Panot, M. Peu et 113 députés', 'Vote sur la motion de censure déposée par M. Vallaud et 60 députés'] };
const odjSs = { ...odj14, points: ["Discussion de deux motions de censure déposées en application de l'article 49, alinéa 3, de la Constitution (nouvelle lecture de la deuxième partie)", 'Vote sur la motion de censure déposée par Mme Chatelain, Mme Panot, M. Peu et 115 députés', 'Vote sur la motion de censure déposée par M. Vallaud et 60 députés'] };
const lundi = [
  { numero: 10500, date: '2026-12-14', objet: "La motion de censure déposée en application de l'article 49, alinéa 3, de la Constitution par Mme Cyrielle Chatelain, Mme Mathilde Panot, M. Stéphane Peu et 115 députés.", pour: 130, resultat: 'Rejeté' },
  { numero: 10501, date: '2026-12-14', objet: "La motion de censure déposée en application de l'article 49, alinéa 3, de la Constitution par M. Boris Vallaud et 60 députés.", pour: 160, resultat: 'Rejeté' },
  { numero: 10502, date: '2026-12-14', objet: "La motion de censure déposée en application de l'article 49, alinéa 3, de la Constitution par Mme Cyrielle Chatelain, Mme Mathilde Panot, M. Stéphane Peu et 113 députés.", pour: 131, resultat: 'Rejeté' },
  { numero: 10503, date: '2026-12-14', objet: "La motion de censure déposée en application de l'article 49, alinéa 3, de la Constitution par M. Boris Vallaud et 60 députés.", pour: 161, resultat: 'Rejeté' }];
h = construireDossiers({ ...data, agenda: [...data.agenda, odjSs, odjPlf] }, lundi, [], '2026-12-14', [], false, engs);
const lss = h.tous.find((d) => d.id === 'censure-DLR5L17N54951').recours[1].motions;
const lplf = h.tous.find((d) => d.id === 'censure-DLR5L17N54629').recours[0].motions;
assert.deepEqual(lss.map((m) => m.scrutin?.numero), [10500, undefined], 'Chatelain départagée par le nombre de cosignataires, Vallaud non rattachée');
assert.deepEqual(lplf.map((m) => m.scrutin?.numero), [10502, undefined]);
assert.ok(h.tous.every((d) => d.recours.every((r) => new Set(r.motions.map((m) => m.scrutin?.numero).filter(Boolean)).size === r.motions.filter((m) => m.scrutin).length)));
// ===== Régressions signalées le 11 décembre au soir (ne doivent jamais revenir) =====
// Données ouvertes du soir : les actes du 2e 49.3 (11 déc.) sont publiés à côté de ceux du 8 déc.
const PLFSSsoir = { ...PLFSS, chronologie: [...PLFSS.chronologie, { date: '2026-12-11', code: 'ANNLEC-MOTION-VOTE', libelle: 'Décision sur une motion de censure', statut: 'Motion rejetée' }, { date: '2026-12-11', code: 'ANNLEC-DGVT', libelle: 'Dépôt d’une déclaration du gouvernement' }, { date: '2026-12-11', code: 'ANNLEC-MOTION', libelle: 'Motion de censure' }] };
const PLFsoir = { ...PLF, chronologie: [...PLF.chronologie, { date: '2026-12-11', code: 'ANNLEC-DGVT', libelle: 'Dépôt d’une déclaration du gouvernement' }, { date: '2026-12-11', code: 'ANNLEC-MOTION', libelle: 'Motion de censure' }] };
const soir = { ...data, textes: [PLFSSsoir, PLFsoir] };
for (const [nom, e] of [['avec actualités officielles', engs], ['sans actualités officielles', []]]) {
  h = construireDossiers(soir, [], annonces, '2026-12-11', [], false, e);
  const ps = h.tous.find((d) => d.id === 'censure-DLR5L17N54951');
  // Erreur n° 2 : le recours dont les motions ont été votées le 11 est celui du MARDI 8 décembre.
  assert.equal(ps.recours[0].engagement.date, '2026-12-08', `${nom} : 1er recours engagé le 8`);
  assert.equal(ps.recours[0].discussion.date, '2026-12-11');
  assert.equal(ps.recours[1].engagement.date, '2026-12-11', `${nom} : 2e recours engagé le 11`);
  assert.equal(ps.recours[1].discussion.date, '2026-12-14');
  assert.ok(ps.recours[1].motions.every((m) => !m.scrutin), `${nom} : aucun ancien vote sur le nouveau recours`);
  assert.match(h.plusTot[0].contexte, /^Après le recours au 49\.3 du mardi 8 décembre/, nom);
  // Erreur n° 1 : les DEUX nouveaux recours sont à la une, dans une seule actualité.
  assert.equal(h.une[0].id, 'situation-censure', nom);
  assert.deepEqual([...h.une[0].enfants].sort(), ['censure-DLR5L17N54629', 'censure-DLR5L17N54951'], nom);
  // Invariant constitutionnel : toute motion est votée au moins 48 heures après l'engagement.
  for (const d of h.tous) for (const r of d.recours) if (r.engagement && r.discussion) assert.ok(r.discussion.date >= r.engagement.date && (Date.parse(r.discussion.date) - Date.parse(r.engagement.date)) / 864e5 >= 2, `${nom} : 48 heures`);
}
assert.equal(h.tous.find((d) => d.id === 'censure-DLR5L17N54951').recours[1].engagement.source, 'acte');
// Erreur n° 3 : le seuil dépend des députés en exercice (574 → 288), jamais une valeur fixe.
const deputes574 = Array.from({ length: 574 }, (_, k) => ({ id: `PA${k}`, nom: `Député ${k}`, groupe: 'PO1' }));
h = construireDossiers({ ...soir, deputes: [...data.deputes, ...deputes574.slice(2)] }, [], annonces, '2026-12-11', [], false, engs);
assert.match(h.une[0].resume, /288 voix sont nécessaires/);
assert.ok(!JSON.stringify(h.tous).includes('289'), 'aucun 289 quand 574 députés sont en exercice');
const deputes577 = Array.from({ length: 577 }, (_, k) => ({ id: `PA${k}`, nom: `Député ${k}`, groupe: 'PO1' }));
h = construireDossiers({ ...soir, deputes: deputes577 }, [], annonces, '2026-12-11', [], false, engs);
assert.match(h.une[0].resume, /289 voix sont nécessaires/);
// Dérouleur mis à jour à 20 h 21 : « (article liminaire et première partie du projet de loi de finances pour 2027) ».
// Plus précis que l'actualité (« la première partie ») et compatible avec elle : il l'emporte, avec sa source.
const der2021 = JSON.parse(JSON.stringify(der));
for (const l of der2021.racine.contenu.phase[0].ligne) if (/première partie du projet de loi de finances/.test(l.ligne_libelle_1)) l.ligne_libelle_1 = '(article liminaire et première partie du projet de loi de finances pour 2027)';
der2021.racine.jaune.extract_date_time = '2026-12-11T20:21:11.000+01:00';
h = construireDossiers(soir, [], lireAnnonces(der2021), '2026-12-11', [], false, engs);
const plfSoir = h.tous.find((d) => d.id === 'censure-DLR5L17N54629').recours[0];
assert.equal(plfSoir.objet, 'l’article liminaire et la première partie');
assert.match(plfSoir.sourceObjet, /dérouleur de la séance, mis à jour le 11\/12 à 20 h 21/);
assert.equal(h.tous.find((d) => d.id === 'censure-DLR5L17N54951').recours[1].objet, 'la deuxième partie et l’article liminaire (coordination)', 'PLFSS : l’actualité, plus complète, est gardée');
assert.equal(plfSoir.id, '493-DLR5L17N54629-ANNLEC-2026-12-11-2026-12-14', 'identifiant stable, indépendant du libellé');
// Deux descriptions incompatibles : on garde la première et l'écart est signalé, jamais tranché au hasard.
import { plusPrecise } from '../../app/src/data/dossiersActu.ts';
assert.deepEqual(plusPrecise('la première partie', 'la seconde partie'), { objet: 'la première partie', ecart: true });
assert.deepEqual(plusPrecise('la première partie', 'l’article liminaire et la première partie'), { objet: 'l’article liminaire et la première partie', ecart: false });
console.log('dossiers d’actualité : tous les tests passent');

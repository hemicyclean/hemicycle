import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detecter, verifier } from '../worker.mjs';
const FIX = (f) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8');

const derouleur = { racine: { jaune: { id: 'J1', jaune_date_time: '2026-12-14T09:00:00' }, contenu: { phase: [
  { phase_type: 'ODJ', phase_libelle: 'Projet de loi de finances pour 2027 (nouvelle lecture)', ligne: [{ ligne_libelle_1: 'Engagement de la responsabilité du Gouvernement (art. 49, al. 3, de la Constitution)' }] },
  { phase_type: 'IS', ligne: [
    { ligne_type: 'NEXTSEANCEL1', ligne_libelle_1: 'PROCHAINE SÉANCE' }, { ligne_type: 'NEXTSEANCEL2', ligne_libelle_1: 'LUNDI 14 DÉCEMBRE' }, { ligne_type: 'NEXTSEANCEL3', ligne_libelle_1: 'À 9 HEURES' },
    { ligne_type: 'LIBRE', ligne_libelle_1: 'Deux motions de censure' },
    { ligne_type: 'LIBRE', ligne_libelle_1: '(art.\u00a049, al.\u00a03, de la Constitution) (discussion commune et votes)' },
    { ligne_type: 'LIBRE', ligne_libelle_1: '(deuxième partie du PLFSS pour 2027) ' },
    { ligne_type: 'LIBRE', ligne_libelle_1: 'PLFSS pour 2027 (nouvelle lecture) (suite)' },
    { ligne_type: 'LIBRE', ligne_libelle_1: 'Deux motions de censure' },
    { ligne_type: 'LIBRE', ligne_libelle_1: '(art. 49, al. 3, de la Constitution) (discussion commune et votes)' },
    { ligne_type: 'LIBRE', ligne_libelle_1: '(première partie du projet de loi de finances pour 2027)' },
    { ligne_type: 'LIBRE', ligne_libelle_1: 'Projet de loi de finances pour 2027 (nouvelle lecture) (suite)' } ] } ] } } };
const scrutins = [
  { numero: 812, date: '2026-12-11', objet: 'La motion de censure déposée par Mme Mathilde Panot et 70 députés', resultat: 'Rejeté', pour: 250, contre: 0, abstention: 0 },
  { numero: 700, date: '2026-11-02', objet: 'La motion de censure ancienne', resultat: 'Rejeté', pour: 100, contre: 0, abstention: 0 },
  { numero: 811, date: '2026-12-11', objet: "L'amendement n° 3", resultat: 'Adopté', pour: 10, contre: 2, abstention: 0 } ];
const a = detecter({ derouleur, scrutins }, '2026-12-11');
console.log(a.map((x) => `${x.id} | ${x.titre} | ${x.texte}`).join('\n'));
assert.equal(a.length, 4);
assert.ok(a.some((x) => x.id.startsWith('493-2026-12-14')));
const an = a.filter((x) => x.id.startsWith('annonce-'));
assert.equal(an.length, 2);
assert.equal(an[0].titre, 'Projet de loi de financement de la sécurité sociale 2027 : deux motions de censure annoncées pour lundi 14 décembre');
assert.equal(an[0].texte, 'Le Gouvernement a engagé sa responsabilité (49.3) sur la deuxième partie du texte. Examen annoncé à la séance de 9 h, à confirmer par l’ordre du jour officiel. Il faut 289 voix pour renverser le Gouvernement.');
assert.deepEqual([an[0].annonce.texte, an[1].annonce.texte, an[1].annonce.annee, an[0].annonce.nombre], ['plfss', 'plf', '2027', 2]);
assert.ok(a.find((x) => x.id === 'censure-812').texte.startsWith('Motion de Mme Mathilde Panot : 250 voix pour, moins que'));
assert.equal(detecter({ derouleur: { racine: { ...derouleur.racine, jaune: { jaune_date_time: '2026-12-01T10:00' }, contenu: { phase: [] } } }, scrutins: [] }, '2026-12-11').length, 0);

// Boucle complète avec sources et KV simulées.
const kv = new Map(); let ecritures = 0;
const env = { VEILLE: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => { ecritures++; kv.set(k, v); } } };
const html = `<div data-id="VTANR5L17V812"> Scrutin n° 812 sur la motion de censure déposée par Mme Mathilde Panot et 70 députés Première séance du jeudi 11 décembre 2026 L'Assemblée n'a pas adopté Pour l'adoption : 250 Contre : 0 </div>`;
const HUB = '<a href="/dyn/actualites-accueil-hub/depot-de-deux-motions-de-censure-suite-a-l-engagement-de-la-responsabilite-du-gouvernement-49-al.3-sur-la-premiere-partie-du-projet-de-loi-de-fin">x</a><a href="/dyn/actualites-accueil-hub/depot-de-deux-motions-de-censure-suite-a-l-engagement-de-la-responsabilite-du-gouvernement-49-al.3-sur-la-2eme-partie-et-l-article-liminaire-coo">y</a><a href="/dyn/actualites-accueil-hub/journee-reservee-du-groupe-dem">z</a>';
globalThis.fetch = async (url) => { const u = String(url);
  if (u.endsWith('.json')) return new Response(JSON.stringify(derouleur));
  if (u.endsWith('actualites-accueil-hub')) return new Response(HUB);
  if (u.includes('premiere-partie-du-projet-de-loi-de-fin')) return new Response(FIX('an-motions-plf.html'));
  if (u.includes('2eme-partie')) return new Response(FIX('an-motions-plfss.html'));
  return new Response(html); };
const t0 = new Date('2026-12-11T16:00:00Z');
let r = await verifier(env, t0);
assert.ok(r.change); assert.equal(r.etat.sources.scrutins, 'ok'); assert.equal(r.etat.sources.actualites, 'ok');
// Engagements confirmés par les actualités officielles : ils remplacent les annonces du dérouleur.
const eng = r.alertes.filter((a) => a.id.startsWith('engagement-'));
assert.equal(eng.length, 2);
assert.deepEqual(eng.map((a) => a.titre).sort(), ['49.3 sur le budget de la Sécurité sociale 2027', '49.3 sur le budget de l’État 2027']);
assert.equal(eng.find((a) => a.engagement.texte === 'plfss').texte, '2 motions de censure déposées, vote annoncé lundi 14 décembre à 9 h.');
assert.equal(r.alertes.filter((a) => a.id.startsWith('annonce-')).length, 0, 'pas de doublon avec le dérouleur');
assert.equal(JSON.parse(kv.get('engagements')).length, 2);
assert.equal(r.alertes.length, 4);
const e1 = ecritures;
r = await verifier(env, new Date(t0.getTime() + 60_000));
assert.ok(!r.change); assert.equal(ecritures, e1, 'pas d’écriture quand rien ne change');
assert.equal(r.alertes.find((x) => x.id === 'censure-812').detecteLe, t0.toISOString(), 'heure de première détection conservée');
globalThis.fetch = async () => new Response('x', { status: 403 });
r = await verifier(env, new Date(t0.getTime() + 120_000));
assert.match(r.etat.sources.derouleur, /403/); assert.equal(r.alertes.length, 4, 'une source muette n’efface rien');
console.log('veille : tous les tests passent');

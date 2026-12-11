import assert from 'node:assert/strict';
import { detecter, verifier } from '../worker.mjs';

const derouleur = { racine: { jaune: { id: 'J1', jaune_date_time: '2026-12-11T15:00:00' }, contenu: { phase: [
  { phase_type: 'ODJ', phase_libelle: 'Projet de loi de finances pour 2027 (nouvelle lecture)', ligne: [{ ligne_libelle_1: 'Engagement de la responsabilité du Gouvernement (art. 49, al. 3, de la Constitution)' }] },
  { phase_type: 'IS', ligne: [
    { ligne_type: 'NEXTSEANCEL2', ligne_libelle_1: 'Lundi 14 décembre' }, { ligne_type: 'NEXTSEANCEL3', ligne_libelle_1: 'à 9 heures' },
    { ligne_type: 'LIBRE', ligne_libelle_1: 'Motion de censure (art. 49, al. 3, de la Constitution)' } ] } ] } } };
const scrutins = [
  { numero: 812, date: '2026-12-11', objet: 'La motion de censure déposée par Mme Mathilde Panot et 70 députés', resultat: 'Rejeté', pour: 250, contre: 0, abstention: 0 },
  { numero: 700, date: '2026-11-02', objet: 'La motion de censure ancienne', resultat: 'Rejeté', pour: 100, contre: 0, abstention: 0 },
  { numero: 811, date: '2026-12-11', objet: "L'amendement n° 3", resultat: 'Adopté', pour: 10, contre: 2, abstention: 0 } ];
const a = detecter({ derouleur, scrutins }, '2026-12-11');
console.log(a.map((x) => `${x.id} | ${x.titre} | ${x.texte}`).join('\n'));
assert.equal(a.length, 3);
assert.ok(a.some((x) => x.id.startsWith('493-2026-12-11')));
assert.ok(a.find((x) => x.id === 'censure-annonce-J1').texte.includes('lundi 14 décembre à 9 h'));
assert.ok(a.find((x) => x.id === 'censure-812').texte.startsWith('Motion de Mme Mathilde Panot : 250 voix pour, moins que'));
assert.equal(detecter({ derouleur: { racine: { ...derouleur.racine, jaune: { jaune_date_time: '2026-12-01T10:00' } } }, scrutins: [] }, '2026-12-11').length, 0);

// Boucle complète avec sources et KV simulées.
const kv = new Map(); let ecritures = 0;
const env = { VEILLE: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => { ecritures++; kv.set(k, v); } } };
const html = `<div data-id="VTANR5L17V812"> Scrutin n° 812 sur la motion de censure déposée par Mme Mathilde Panot et 70 députés Première séance du jeudi 11 décembre 2026 L'Assemblée n'a pas adopté Pour l'adoption : 250 Contre : 0 </div>`;
globalThis.fetch = async (url) => (String(url).endsWith('.json') ? new Response(JSON.stringify(derouleur)) : new Response(html));
const t0 = new Date('2026-12-11T16:00:00Z');
let r = await verifier(env, t0);
assert.equal(r.alertes.length, 3); assert.ok(r.change); assert.equal(r.etat.sources.scrutins, 'ok');
const e1 = ecritures;
r = await verifier(env, new Date(t0.getTime() + 60_000));
assert.ok(!r.change); assert.equal(ecritures, e1, 'pas d’écriture quand rien ne change');
assert.equal(r.alertes.find((x) => x.id === 'censure-812').detecteLe, t0.toISOString(), 'heure de première détection conservée');
globalThis.fetch = async () => new Response('x', { status: 403 });
r = await verifier(env, new Date(t0.getTime() + 120_000));
assert.match(r.etat.sources.derouleur, /403/); assert.equal(r.alertes.length, 3, 'une source muette n’efface rien');
console.log('veille : tous les tests passent');

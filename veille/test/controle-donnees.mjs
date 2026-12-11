// Contrôle sur les VRAIES données publiées (pas des exemples) : relancé à chaque déploiement.
// Usage : node controle-donnees.mjs <adresse du serveur de veille>
import { construireDossiers } from '../../app/src/data/dossiersActu.ts';
import { seuilCensure } from '../../app/src/data/seuil.ts';

const veille = process.argv[2];
const data = await (await fetch('https://raw.githubusercontent.com/hemicyclean/hemicycle/donnees/hemicycle.json')).json();
const engagements = veille ? (await (await fetch(`${veille}/engagements`)).json()).engagements ?? [] : [];
const auj = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
const h = construireDossiers(data, [], [], auj, [], false, engagements);
const erreurs = [];
const jours = (a, b) => (Date.parse(a) - Date.parse(b)) / 864e5;
const scrutins = new Map();
for (const d of h.tous) for (const r of d.recours) {
  if (r.engagement && r.discussion && jours(r.discussion.date, r.engagement.date) < 2) erreurs.push(`${d.id} ${r.id} : vote moins de 48 h après l'engagement`);
  for (const m of r.motions) if (m.scrutin) { if (scrutins.has(m.scrutin.numero)) erreurs.push(`scrutin ${m.scrutin.numero} rattaché deux fois`); scrutins.set(m.scrutin.numero, r.id); }
  if (r.motions.some((m) => m.scrutin && r.discussion && m.depot && m.depot > r.discussion.date)) erreurs.push(`${r.id} : vote avant dépôt`);
}
// Tout engagement officiel des 3 derniers jours, encore ouvert, doit figurer à la une (directement ou dans l'actualité d'ensemble).
const une = new Set(h.une.flatMap((d) => [d.id, ...(d.enfants ?? [])]));
for (const e of engagements.filter((x) => jours(auj, x.engagement.date) <= 3 && x.examen && x.examen.date >= auj)) {
  const d = h.tous.find((x) => x.type === 'censure' && x.recours.some((r) => r.engagement?.date === e.engagement.date && r.discussion?.date === e.examen.date));
  if (!d) erreurs.push(`engagement ${e.texte} du ${e.engagement.date} absent des dossiers`);
  else if (!une.has(d.id)) erreurs.push(`engagement ${e.texte} du ${e.engagement.date} absent de la une`);
}
const seuil = seuilCensure(data.deputes.length);
if (JSON.stringify(h.une).includes(`${seuil === 289 ? 288 : 289} voix`)) erreurs.push(`seuil incohérent (attendu ${seuil})`);
console.log(`Contrôle des données publiées (${auj}) : ${h.tous.length} dossiers, ${engagements.length} engagements officiels, seuil ${seuil} voix (${data.deputes.length} députés en exercice).`);
for (const d of h.une) console.log(`  À la une : ${d.titre} [${d.statut}]`);
for (const t of h.plusTot) console.log(`  Plus tôt : ${t.titre} — ${t.contexte}`);
if (erreurs.length) { console.error('ERREURS :\n' + erreurs.map((x) => `  - ${x}`).join('\n')); process.exit(1); }
console.log('Aucune incohérence détectée.');

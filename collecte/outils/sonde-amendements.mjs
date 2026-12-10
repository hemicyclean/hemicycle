// Diagnostic : répartition des états officiels des amendements et champs disponibles.
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2]; const compte = new Map(); const exemples = {}; let n = 0; const refs = new Map();
const pile = [dir];
while (pile.length) { const d = pile.pop(); for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) pile.push(p); else if (p.endsWith('.json')) {
  const a = JSON.parse(fs.readFileSync(p, 'utf8')).amendement; n++;
  const cy = a.cycleDeVie ?? {}; const et = cy.etatDesTraitements ?? {};
  const k = `${et.etat?.libelle ?? '∅'} | ${et.sousEtat?.libelle ?? '∅'} | ${typeof cy.sort === 'string' ? cy.sort : cy.sort?.['#text'] ?? JSON.stringify(cy.sort ?? null)}`;
  compte.set(k, (compte.get(k) ?? 0) + 1);
  if (!exemples[k]) exemples[k] = { uid: a.uid, cycleDeVie: cy, fichier: p.slice(dir.length) };
  const t = typeof a.texteLegislatifRef === 'string' ? a.texteLegislatifRef : JSON.stringify(a.texteLegislatifRef);
  refs.set(t.slice(0, 12), (refs.get(t.slice(0, 12)) ?? 0) + 1);
} } }
console.log('amendements', n);
for (const [k, v] of [...compte].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(7), k);
console.log('prefixes texteLegislatifRef', [...refs].sort((a, b) => b[1] - a[1]).slice(0, 10));
fs.writeFileSync('exemples-etats.json', JSON.stringify(exemples, null, 1));

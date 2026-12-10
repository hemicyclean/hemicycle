// Diagnostic : types de documents (PPR, rapports…) et exemples de structure.
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2]; const types = new Map(); const ex = {}; const procs = new Map();
function* f(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) yield* f(p); else if (p.endsWith('.json')) yield p; } }
for (const p of f(dir)) {
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (j.dossierParlementaire) { const k = j.dossierParlementaire.procedureParlementaire?.libelle; procs.set(k, (procs.get(k) ?? 0) + 1); continue; }
  const d = j.document; if (!d) continue;
  const c = d.classification ?? {};
  const k = `${c.famille?.depot?.libelle ?? ''} | ${c.famille?.classe?.libelle ?? ''} | ${c.famille?.espece?.libelle ?? ''} | ${c.type?.code ?? ''} ${c.type?.libelle ?? ''} | ${c.sousType?.libelle ?? ''}`;
  types.set(k, (types.get(k) ?? 0) + 1);
  const t = c.type?.code; if (t && (!ex[t] || (t === 'RAPP' && /finances/i.test(JSON.stringify(d.titres)) && !ex.RAPPFIN))) { if (ex[t]) ex.RAPPFIN = d; else ex[t] = d; }
}
console.log('PROCEDURES'); for (const [k, v] of [...procs].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(6), k);
console.log('TYPES'); for (const [k, v] of [...types].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(6), k);
fs.writeFileSync('exemples-docs.json', JSON.stringify(ex, null, 1));

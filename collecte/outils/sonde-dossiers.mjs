// Diagnostic : actes des dossiers dont les amendements de séance n'ont pas de sort officiel.
import fs from 'node:fs'; import path from 'node:path';
const [dd, ad, ...cibles] = process.argv.slice(2);
const txt = (x) => (typeof x === 'string' ? x : x?.['#text'] ?? '');
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
function* fichiers(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) yield* fichiers(p); else if (p.endsWith('.json')) yield p; } }
for (const p of fichiers(dd)) {
  const d = JSON.parse(fs.readFileSync(p, 'utf8')).dossierParlementaire; if (!d || !cibles.includes(txt(d.uid))) continue;
  console.log('\n=====', txt(d.uid), String(d.titreDossier?.titre).slice(0, 80));
  const aff = (a, n) => { console.log('  '.repeat(n) + `${txt(a.codeActe)} ${String(a.dateActe ?? '').slice(0, 10)} | ${a.statutConclusion?.libelle ?? ''} | ${a.decision?.libelle ?? ''} | ${a['@xsi:type'] ?? ''} | ${txt(a.texteAssocie)} ${txt(a.texteAdopte)}`); for (const b of arr(a.actesLegislatifs?.acteLegislatif)) aff(b, n + 1); };
  for (const a of arr(d.actesLegislatifs?.acteLegislatif)) aff(a, 1);
}
const c = new Map();
for (const p of fichiers(ad)) { if (!cibles.some((x) => p.includes(x))) continue;
  const a = JSON.parse(fs.readFileSync(p, 'utf8')).amendement; const cy = a.cycleDeVie ?? {}; if (txt(cy.sort)) continue;
  const k = `${p.split('/').find((x) => x.startsWith('DLR'))} ${/PO838901/.test(a.uid) ? 'seance' : 'com'} ${cy.etatDesTraitements?.etat?.libelle} | ${cy.etatDesTraitements?.sousEtat?.libelle ?? ''} | depot ${String(cy.dateDepot).slice(0, 7)}`;
  c.set(k, (c.get(k) ?? 0) + 1); }
for (const [k, v] of [...c].sort()) console.log(String(v).padStart(6), k);

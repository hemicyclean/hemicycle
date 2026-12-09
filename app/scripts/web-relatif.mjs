// Rend l'export web autonome (dossier _expo renommé en static, car certains hébergeurs réservent les noms en « _ ») : chemins relatifs, pour l'ouvrir depuis n'importe quel dossier ou hébergement.
import fs from 'node:fs'; import path from 'node:path';
const dist = process.argv[2] ?? 'dist';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(dist).filter((f) => /\.(html|js)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8').replaceAll('"/_expo/', '"./static/').replaceAll('"/assets/', '"./assets/').replaceAll('"/favicon.ico"', '"./favicon.ico"');
  fs.writeFileSync(f, s);
}
if (fs.existsSync(path.join(dist, '_expo'))) fs.renameSync(path.join(dist, '_expo'), path.join(dist, 'static'));
console.log('Chemins rendus relatifs dans', dist);

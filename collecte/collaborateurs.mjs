// Collaborateurs des députés, tels que l'Assemblée les publie sur la fiche de chaque député
// (rubrique « Collaborateurs », obligation de transparence). Aucune autre source n'est utilisée.
// node collecte/collaborateurs.mjs <hemicycle.json> <sortie.json>
import fs from 'node:fs';

const [, , entree, sortie] = process.argv;
const UA = 'Hemicycle (+https://github.com/hemicyclean/hemicycle)';
const ENT = { nbsp: ' ', amp: '&', quot: '"', apos: "'", rsquo: '’', eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', iuml: 'ï', icirc: 'î', ocirc: 'ô', ccedil: 'ç', agrave: 'à', acirc: 'â', ucirc: 'û', ugrave: 'ù', Eacute: 'É' };
const propre = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] ?? m).replace(/\s+/g, ' ').trim();

export function extraire(html) {
  const i = html.indexOf('>Collaborateurs<');
  if (i < 0) return [];
  const bloc = html.slice(i, html.indexOf('</ul>', i));
  return [...bloc.matchAll(/<li>\s*<span>([^<]+)<\/span>/g)].map((m) => propre(m[1])).filter(Boolean);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const deputes = JSON.parse(fs.readFileSync(entree, 'utf8')).deputes ?? [];
  const parDepute = {}; let erreurs = 0;
  const file = [...deputes];
  async function ouvrier() {
    while (file.length) {
      const d = file.shift();
      try {
        const r = await fetch(`https://www.assemblee-nationale.fr/dyn/deputes/${d.id}`, { headers: { 'User-Agent': UA } });
        if (!r.ok) { erreurs++; continue; }
        const noms = extraire(await r.text());
        if (noms.length) parDepute[d.id] = noms;
      } catch { erreurs++; }
      await new Promise((ok) => setTimeout(ok, 250));
    }
  }
  await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
  fs.writeFileSync(sortie, JSON.stringify({ genereLe: new Date().toISOString(), source: 'Fiches des députés sur assemblee-nationale.fr, rubrique « Collaborateurs »', parDepute }));
  console.log(`Collaborateurs : ${Object.values(parDepute).flat().length} pour ${Object.keys(parDepute).length} députés (${erreurs} erreurs)`);
  if (Object.keys(parDepute).length < deputes.length / 2) process.exit(1);
}

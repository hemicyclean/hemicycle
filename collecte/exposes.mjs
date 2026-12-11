// Début de l'exposé des motifs de chaque texte suivi : « pourquoi ce texte est proposé »,
// selon ses auteurs (Gouvernement ou députés), tiré du document officiel déposé.
// node collecte/exposes.mjs <raw> <out>   (mis en cache dans memoire/exposes, 40 nouveaux au plus par passage)
import fs from 'node:fs';
import path from 'node:path';

const ENT = { nbsp: ' ', amp: '&', quot: '"', apos: "'", rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', iuml: 'ï', ucirc: 'û', ugrave: 'ù', Eacute: 'É', oelig: 'œ' };
const decoder = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] ?? m);

/** Les premiers paragraphes de l'exposé des motifs (environ 900 caractères, phrases entières). */
export function extraireExpose(html, max = 900) {
  const i = html.search(/EXPOS[ÉE]\s*DES\s*MOTIFS/i);
  if (i < 0) return '';
  const paras = html.slice(i, i + 40000).split(/<\/p>|<br\s*\/?>/i)
    .map((p) => decoder(p.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 40 && !/^EXPOS/i.test(p) && !/^Mesdames,? Messieurs/i.test(p));
  let out = '';
  for (const p of paras) { if (out && out.length + p.length > max) break; out += (out ? '\n\n' : '') + p; if (out.length > max * 0.6) break; }
  if (out.length > max) { const c = out.slice(0, max); out = c.slice(0, Math.max(c.lastIndexOf('. '), c.lastIndexOf('.\n')) + 1) || c + '…'; }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const RAW = process.argv[2] ?? 'raw'; const OUT = process.argv[3] ?? 'out';
  const data = JSON.parse(fs.readFileSync(path.join(OUT, 'hemicycle.json'), 'utf8'));
  const dir = path.join(OUT, 'memoire', 'exposes'); fs.mkdirSync(dir, { recursive: true });
  const prec = path.join(RAW, 'memoire', 'exposes');
  if (fs.existsSync(prec)) for (const f of fs.readdirSync(prec)) if (!fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(prec, f), path.join(dir, f));
  let n = 0; let nouveaux = 0;
  for (const t of data.textes) {
    const uid = t.texteInitial; if (!uid) continue;
    const f = path.join(dir, `${uid}.json`);
    if (fs.existsSync(f)) { n++; continue; }
    if (nouveaux >= 40) continue;
    nouveaux++;
    try {
      const url = `https://www.assemblee-nationale.fr/dyn/docs/${uid}.raw`;
      const r = await fetch(url, { headers: { 'User-Agent': 'Hemicycle (+https://github.com/hemicyclean/hemicycle)' } });
      if (!r.ok) continue;
      const extrait = extraireExpose(await r.text());
      fs.writeFileSync(f, JSON.stringify({ uid, dossier: t.id, extrait, source: `https://www.assemblee-nationale.fr/dyn/docs/${uid}`, recupereLe: new Date().toISOString() }));
      if (extrait) n++;
      await new Promise((ok) => setTimeout(ok, 300));
    } catch { /* on réessaiera au prochain passage */ }
  }
  console.log(`Exposés des motifs : ${n} disponibles (${nouveaux} nouveaux téléchargements).`);
}

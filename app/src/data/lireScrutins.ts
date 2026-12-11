/**
 * Lecture de la page officielle des scrutins (sans dépendance à React) :
 * partagée entre l'appli et le serveur de veille (dossier veille/).
 */
export const PAGE_SCRUTINS = 'https://www.assemblee-nationale.fr/dyn/17/scrutins';
export interface ScrutinLive { numero: number; date: string; objet: string; resultat: string; pour: number; contre: number; abstention: number }

const ENT: Record<string, string> = { nbsp: ' ', amp: '&', quot: '"', apos: "'", rsquo: '’', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', ugrave: 'ù' };
export const decoder = (x: string) => x.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function lireListeScrutins(html: string): ScrutinLive[] {
  const out: ScrutinLive[] = []; const vus = new Set<number>();
  for (const bloc of html.split(/data-id="VTANR5L17V/).slice(1)) {
    const numero = Number(bloc.match(/^(\d+)/)?.[1]); if (!numero || vus.has(numero)) continue; vus.add(numero);
    const t = decoder(bloc.slice(0, 6000).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    const m = t.match(/n°\s*\d+ sur (.+?) (?:(?:Première|Deuxième|Troisième|Quatrième|Unique) )?s[ée]ance du \S+ (\d{1,2})(?:er)? (\S+) (\d{4})/i);
    const mois = m ? MOIS.indexOf(m[3].toLowerCase()) : -1;
    if (!m || mois < 0) continue;
    const nb = (re: RegExp) => Number(t.match(re)?.[1] ?? 0);
    out.push({ numero, objet: m[1].trim().replace(/^./, (x) => x.toUpperCase()), date: `${m[4]}-${String(mois + 1).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`,
      resultat: /n.a pas adopt/i.test(t) ? 'Rejeté' : /a adopt/i.test(t) ? 'Adopté' : '', pour: nb(/Pour l.adoption\s*:\s*(\d+)/i), contre: nb(/Contre\s*:\s*(\d+)/i), abstention: nb(/Abstentions?\s*:\s*(\d+)/i) });
  }
  return out;
}


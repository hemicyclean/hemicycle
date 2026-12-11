/**
 * Titres courts et compréhensibles pour les intitulés officiels de l'ordre du jour.
 * L'intitulé officiel reste affiché en entier dans les fiches détaillées.
 */
const NOMBRES: Record<string, string> = { une: 'Une', deux: 'Deux', trois: 'Trois', quatre: 'Quatre' };
const maj = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
function couper(s: string, max: number) {
  if (s.length <= max) return s;
  const c = s.slice(0, max);
  return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:'’ ]+(de|du|des|la|le|les|à|au|aux|et|en|d|l)?$/i, '') + '…';
}

export interface TitreCourt { titre: string; etiquettes: string[] }

export function titreCourt(officiel: string, max = 72): TitreCourt {
  let s = (officiel ?? '').replace(/\s+/g, ' ').trim().replace(/…$/, '');
  const etiquettes: string[] = [];
  const m = s.match(/motions? de censure/i);
  if (m && !/proposition de loi/i.test(s)) {
    const n = s.match(/\b(une|deux|trois|quatre) motions/i)?.[1]?.toLowerCase();
    const vote = s.match(/^Vote sur la motion de censure déposée par (.+?)(?: et (\d+) (?:autres )?députés)?$/i);
    if (vote) return { titre: `Vote sur la motion de censure de ${couper(vote[1], 40)}`, etiquettes: [] };
    if (/49,? ?(alinéa|al\.) ?3|49\.3/i.test(s)) etiquettes.push('après un 49.3');
    if (/financement de la s[ée]curit[ée] sociale|PLFSS/i.test(s)) etiquettes.push('budget de la Sécurité sociale');
    else if (/loi de finances/i.test(s)) etiquettes.push('budget de l’État');
    return { titre: `${n ? NOMBRES[n] : 'Une'} motion${n && n !== 'une' ? 's' : ''} de censure`, etiquettes };
  }
  if (/^questions au gouvernement/i.test(s)) return { titre: 'Questions au Gouvernement', etiquettes: [] };
  // Préfixes de procédure : traduits en étiquettes lisibles.
  const regles: [RegExp, string | null][] = [
    [/^(Suite de la |)discussion(,| :)? ?/i, null], [/^Suite de la /i, null], [/^Éventuellement,? ?/i, 'éventuellement'],
    [/^sous réserve de leur dépôt,? ?/i, null], [/^(sur le rapport de la|des conclusions de la) (commission mixte paritaire|CMP|commission mixe paritaire),? ?(sur |de |du )?/i, 'accord Assemblée-Sénat (CMP)'],
    [/^(en )?nouvelle lecture,? ?(du |de la )?/i, 'nouvelle lecture'], [/^lecture définitive,? ?(du |de la )?/i, 'lecture définitive'],
  ];
  for (let k = 0; k < 4; k++) for (const [re, et] of regles) if (re.test(s)) { s = s.replace(re, ''); if (et && !etiquettes.includes(et)) etiquettes.push(et); }
  s = s.replace(/^(du|de la|de l’|de l')\s*/i, '');
  if (/,? adopt[ée]e? par le Sénat/i.test(s)) { etiquettes.push('déjà voté par le Sénat'); s = s.replace(/,? adopt[ée]e? par le Sénat( après engagement de la procédure accélérée)?,?/i, ''); }
  s = s.replace(/\s*\(n[°os]+[^)]*\)/g, '').replace(/\s*\(PLFS?S?\)/g, '');
  let b = s.match(/projet de loi de finances (rectificative )?pour (\d{4})/i);
  if (b) return { titre: `Projet de loi de finances ${b[1] ? 'rectificative ' : ''}${b[2]}`, etiquettes };
  b = s.match(/financement de la s[ée]curit[ée] sociale.*?pour (\d{4})/i);
  if (b) return { titre: `Projet de loi de financement de la sécurité sociale ${b[1]}`, etiquettes };
  if (/autorisant (la ratification|l’approbation|l'approbation)/i.test(s)) {
    const objet = s.replace(/^.*?autorisant (la ratification|l’approbation|l'approbation) (de l’|de l'|du |de la |des )?/i, '').replace(/^(accord|convention|protocole|traité)\s+(de |d’|d'|sur |relatif à |entre )?/i, '');
    return { titre: couper(`Accord international : ${objet}`, max), etiquettes };
  }
  const type = /proposition de loi constitutionnelle/i.test(s) ? 'révision de la Constitution' : /proposition de r[ée]solution/i.test(s) ? 'résolution' : '';
  if (type) etiquettes.push(type);
  s = s.replace(/^(la |le )?(proposition|projet) de (loi( organique| constitutionnelle)?|r[ée]solution)\s*/i, '')
    .replace(/^(visant|tendant) (à|au|aux) /i, (x) => (/aux/.test(x) ? 'aux ' : /au /.test(x) ? 'au ' : '')).replace(/^visant /i, '')
    .replace(/^(relatif|relative)s? (à la|à l’|à l'|au|aux|à) /i, '').replace(/^portant /i, '');
  return { titre: couper(maj(s.trim()), max) || officiel, etiquettes };
}

// Historique complet des scrutins publics de la législature et votes nominatifs de chaque député.
// Sortie :
//   scrutins.json      : tous les scrutins, du plus récent au plus ancien (format compact en colonnes)
//   votes/<PAxxx>.json : une lettre par scrutin, dans le même ordre que scrutins.json
// Lettres : P pour, C contre, A abstention (minuscules p, c, a : vote par délégation),
//           N non-votant (par exemple le président de séance), - pas de vote enregistré,
//           . scrutin antérieur au début du mandat du député.

import fs from 'node:fs';
import path from 'node:path';

const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const txt = (x) => (x == null ? '' : typeof x === 'string' ? x : typeof x === 'object' && '#text' in x ? String(x['#text']) : '');
const TYPES = { MOC: 'Motion de censure', SPS: 'Scrutin solennel', SPO: 'Scrutin public ordinaire' };

export function construireHistorique(stockScrutins, { deputes, voteVersDossier, titres, outDir }) {
  const tri = stockScrutins.filter((s) => s.dateScrutin && s.numero)
    .sort((a, b) => Number(b.numero) - Number(a.numero));
  const colonnes = ['id', 'numero', 'date', 'objet', 'type', 'resultat', 'pour', 'contre', 'abstention', 'dossier', 'titreDossier', 'demandeur'];
  // Les dossiers publiés en open data ont parfois quelques jours de retard sur les scrutins :
  // à défaut de lien officiel, on rattache le scrutin au dossier dont le titre figure dans son objet.
  const norm = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const candidats = [...titres].filter(([, t]) => t && t.length > 25).map(([id, t]) => [id, norm(t).replace(/^(projet|proposition) de loi (organique )?/, '')]).filter(([, t]) => t.length > 20);
  const parTitre = (objet) => { const o = norm(objet); let best = ''; let len = 0; for (const [id, t] of candidats) if (t.length > len && o.includes(t)) { best = id; len = t.length; } return best; };
  const lignes = tri.map((s) => {
    const dec = s.syntheseVote?.decompte ?? {};
    const dossier = voteVersDossier.get(txt(s.uid)) ?? parTitre(s.titre ?? s.objet?.libelle ?? '');
    return [
      txt(s.uid), Number(s.numero), String(s.dateScrutin).slice(0, 10),
      String(s.titre ?? s.objet?.libelle ?? 'Scrutin public').replace(/\s+/g, ' ').trim(),
      TYPES[s.typeVote?.codeTypeVote] ?? s.typeVote?.libelleTypeVote ?? 'Scrutin public',
      s.sort?.code === 'adopté' ? 'Adopté' : 'Rejeté',
      Number(dec.pour ?? 0), Number(dec.contre ?? 0), Number(dec.abstentions ?? dec.abstention ?? 0),
      dossier, titres.get(dossier) ?? '',
      String(s.demandeur?.texte ?? '').replace(/\s+/g, ' ').trim(),
    ];
  });

  const index = new Map(tri.map((s, i) => [txt(s.uid), i]));
  const debut = new Map(deputes.map((d) => [d.id, d.depuis || '']));
  const votes = new Map(deputes.map((d) => [d.id, lignes.map((l) => (debut.get(d.id) && l[2] < debut.get(d.id) ? '.' : '-'))]));
  for (const s of tri) {
    const i = index.get(txt(s.uid));
    for (const g of arr(s.ventilationVotes?.organe?.groupes?.groupe)) {
      const nom = g.vote?.decompteNominatif ?? {};
      for (const [cle, lettre] of [['pours', 'P'], ['contres', 'C'], ['abstentions', 'A'], ['nonVotants', 'N']]) {
        for (const v of arr(nom[cle]?.votant)) {
          const l = votes.get(txt(v.acteurRef));
          if (!l) continue;
          const delegation = v.parDelegation === true || v.parDelegation === 'true';
          l[i] = delegation && lettre !== 'N' ? lettre.toLowerCase() : lettre;
        }
      }
    }
  }

  fs.mkdirSync(path.join(outDir, 'votes'), { recursive: true });
  const meta = { genereLe: new Date().toISOString(), nombre: lignes.length, du: lignes.at(-1)?.[2] ?? '', au: lignes[0]?.[2] ?? '', colonnes };
  fs.writeFileSync(path.join(outDir, 'scrutins.json'), JSON.stringify({ ...meta, lignes }));
  for (const [id, l] of votes) fs.writeFileSync(path.join(outDir, 'votes', `${id}.json`), JSON.stringify({ id, debutMandat: debut.get(id), votes: l.join('') }));
  return meta;
}

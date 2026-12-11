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
  const colonnes = ['id', 'numero', 'date', 'objet', 'type', 'resultat', 'pour', 'contre', 'abstention', 'dossier', 'titreDossier', 'demandeur', 'categorie'];
  // Nature du vote, pour ne jamais confondre un vote sur un amendement et un vote sur l'ensemble d'un texte.
  const categorie = (objet, type) => {
    const o = String(objet).toLowerCase();
    if (type === 'Motion de censure' || /motion de censure/.test(o)) return 'censure';
    if (/^l.ensemble|sur l.ensemble|^la proposition de résolution|^le projet de loi|^la proposition de loi/.test(o)) return 'ensemble';
    if (/motion|renvoi en commission|question préalable/.test(o)) return 'motion';
    if (/amendement/.test(o)) return 'amendement';
    if (/article/.test(o)) return 'article';
    return 'autre';
  };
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
      categorie(s.titre ?? s.objet?.libelle ?? '', TYPES[s.typeVote?.codeTypeVote] ?? ''),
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
  // Détail des scrutins récents et de tous les votes sur l'ensemble d'un texte ou de censure :
  // décompte par groupe et liste nominative (pour le schéma de l'hémicycle).
  fs.mkdirSync(path.join(outDir, 'scrutins'), { recursive: true });
  tri.forEach((s, i) => {
    const l = lignes[i];
    if (i >= 600 && !['ensemble', 'censure'].includes(l[12])) return;
    const groupes = arr(s.ventilationVotes?.organe?.groupes?.groupe).map((g) => {
      const v = g.vote ?? {}; const dn = v.decompteNominatif ?? {}; const dv = v.decompteVoix ?? {};
      const ids = (k) => arr(dn[k]?.votant).map((x) => txt(x.acteurRef)).filter(Boolean);
      return { groupe: txt(g.organeRef), membres: Number(g.nombreMembresGroupe ?? 0), position: String(v.positionMajoritaire ?? ''),
        pour: Number(dv.pour ?? 0), contre: Number(dv.contre ?? 0), abstention: Number(dv.abstentions ?? 0), nonVotants: Number(dv.nonVotants ?? 0),
        pours: ids('pours'), contres: ids('contres'), abstentions: ids('abstentions'), nonVotantsListe: ids('nonVotants') };
    });
    const syn = s.syntheseVote ?? {};
    fs.writeFileSync(path.join(outDir, 'scrutins', `${l[1]}.json`), JSON.stringify({
      id: l[0], numero: l[1], date: l[2], objet: l[3], type: l[4], resultat: l[5], categorie: l[12], dossier: l[9], titreDossier: l[10], demandeur: l[11],
      votants: Number(syn.nombreVotants ?? 0), exprimes: Number(syn.suffragesExprimes ?? 0), requis: Number(syn.nbrSuffragesRequis ?? 0),
      pour: l[6], contre: l[7], abstention: l[8], groupes,
      seance: txt(s.seanceRef), url: `https://www.assemblee-nationale.fr/dyn/17/scrutins/${l[1]}`,
    }));
  });
  // Position de chaque groupe à chaque scrutin (une lettre par scrutin, même ordre que scrutins.json)
  // et son décompte [pour, contre, abstention] : pour voir les positions d'un groupe, texte par texte.
  const POS = { pour: 'P', contre: 'C', abstention: 'A' };
  const parGroupe = new Map();
  tri.forEach((s, i) => {
    for (const g of arr(s.ventilationVotes?.organe?.groupes?.groupe)) {
      const id = txt(g.organeRef); if (!id) continue;
      if (!parGroupe.has(id)) parGroupe.set(id, { positions: Array(lignes.length).fill('-'), decomptes: Array(lignes.length).fill(null) });
      const v = g.vote ?? {}; const dv = v.decompteVoix ?? {};
      const e = parGroupe.get(id);
      e.decomptes[i] = [Number(dv.pour ?? 0), Number(dv.contre ?? 0), Number(dv.abstentions ?? 0), Number(g.nombreMembresGroupe ?? 0)];
      // Aucun membre n'a voté : le groupe n'a pas pris position (l'open data indique alors « pour » par défaut).
      e.positions[i] = e.decomptes[i][0] + e.decomptes[i][1] + e.decomptes[i][2] === 0 ? 'N' : POS[String(v.positionMajoritaire ?? '').toLowerCase()] ?? 'N';
    }
  });
  fs.mkdirSync(path.join(outDir, 'groupes'), { recursive: true });
  for (const [id, e] of parGroupe) fs.writeFileSync(path.join(outDir, 'groupes', `${id}.json`), JSON.stringify({ id, positions: e.positions.join(''), decomptes: e.decomptes }));
  for (const [id, l] of votes) fs.writeFileSync(path.join(outDir, 'votes', `${id}.json`), JSON.stringify({ id, debutMandat: debut.get(id), votes: l.join('') }));
  return meta;
}

"""Table code postal -> circonscriptions législatives (« 13-4 »), pour proposer son député.
Sources : base officielle des codes postaux (La Poste) et table de correspondance communes /
circonscriptions du ministère de l'Intérieur (découpage de 2010, inchangé depuis)."""
import csv, io, json, sys, collections, openpyxl
cp_csv, xlsx, sortie = sys.argv[1:4]
wb = openpyxl.load_workbook(xlsx, read_only=True)
for w in wb.worksheets:
    print('FEUILLE', w.title, file=sys.stderr)
    for r in list(w.iter_rows(values_only=True, max_row=6)): print('   ', r, file=sys.stderr)
ws = max(wb.worksheets, key=lambda w: w.max_row or 0)
lignes = list(ws.iter_rows(values_only=True))
# Repère l'en-tête (colonnes département, commune, circonscription).
entete_i = next(i for i, r in enumerate(lignes[:15]) if r and any(isinstance(x, str) and 'circ' in x.lower() for x in r))
entete = [str(x or '').lower() for x in lignes[entete_i]]
print('entete', entete, file=sys.stderr)
def col(*mots):
    return next(i for i, h in enumerate(entete) if all(m in h for m in mots))
i_dep = col('département') if any('département' in h for h in entete) else col('dep')
i_com = next(i for i, h in enumerate(entete) if 'commune' in h and ('code' in h or 'insee' in h))
i_circ = next(i for i, h in enumerate(entete) if 'circ' in h and 'nom' not in h and 'lib' not in h)
circos = collections.defaultdict(set)
for r in lignes[entete_i + 1:]:
    if not r or r[i_dep] is None or r[i_com] is None or r[i_circ] is None: continue
    dep = str(r[i_dep]).strip().zfill(2) if str(r[i_dep]).strip().isdigit() else str(r[i_dep]).strip()
    com = str(r[i_com]).strip()
    com = com.zfill(3) if com.isdigit() else com
    insee = (dep[:2] + com[-3:]) if len(dep) <= 2 else (dep + com[-2:])
    try: n = int(float(str(r[i_circ]).strip()))
    except ValueError: continue
    circos[insee].add(f"{dep.lstrip('0') or '0'}-{n}")
print('communes', len(circos), file=sys.stderr)
# Arrondissements de Paris, Lyon, Marseille : la table les donne au niveau de la commune.
VILLES = {'751': '75056', '6938': '69123', '132': '13055'}
res = collections.defaultdict(set)
texte = open(cp_csv, encoding='utf-8', errors='replace').read()
sep = ';' if texte.count(';') > texte.count(',') else ','
for r in csv.DictReader(io.StringIO(texte), delimiter=sep):
    k = {x.lower().strip('﻿#'): v for x, v in r.items() if x}
    insee = (k.get('code_commune_insee') or '').strip(); cp = (k.get('code_postal') or '').strip()
    if not insee or not cp: continue
    c = circos.get(insee)
    if not c:
        for pre, ville in VILLES.items():
            if insee.startswith(pre) and insee != ville: c = circos.get(ville); break
    if c: res[cp.zfill(5)] |= c
json.dump({cp: sorted(v) for cp, v in sorted(res.items())}, open(sortie, 'w'), separators=(',', ':'))
print('codes postaux', len(res), 'ambigus', sum(1 for v in res.values() if len(v) > 1), file=sys.stderr)

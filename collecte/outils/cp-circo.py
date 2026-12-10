"""Table code postal -> circonscriptions législatives (« 13-4 »), pour proposer son député.
Sources : base officielle des codes postaux (La Poste) et table de correspondance communes /
circonscriptions du ministère de l'Intérieur (découpage de 2010, inchangé depuis)."""
import csv, io, json, sys, collections, openpyxl
cp_csv, xlsx, sortie = sys.argv[1:4]
sortie_communes = sys.argv[4] if len(sys.argv) > 4 else None
import unicodedata, re
def cle(n):
    n = unicodedata.normalize('NFD', n or '').encode('ascii', 'ignore').decode().lower()
    n = re.sub(r'\bste?\b', lambda m: 'sainte' if m.group(0) == 'ste' else 'saint', n)
    return re.sub(r'[^a-z0-9]+', ' ', n).strip()
wb = openpyxl.load_workbook(xlsx, read_only=True)
ws = max(wb.worksheets, key=lambda w: w.max_row or 0)
lignes = list(ws.iter_rows(values_only=True))
# Repère l'en-tête (colonnes département, commune, circonscription).
entete_i = next(i for i, r in enumerate(lignes[:15]) if r and any(isinstance(x, str) and 'circ' in x.lower() for x in r))
entete = [str(x or '').lower() for x in lignes[entete_i]]
print('entete', entete, file=sys.stderr)
i_dep = entete.index('code dpt'); i_com = entete.index('code commune'); i_circ = entete.index('code circ legislative')
OUTREMER = {'ZA': '971', 'ZB': '972', 'ZC': '973', 'ZD': '974', 'ZS': '975', 'ZM': '976', 'ZX': '977', 'ZW': '986', 'ZP': '987', 'ZN': '988'}
circos = collections.defaultdict(set)
for r in lignes[entete_i + 1:]:
    if not r or r[i_dep] is None or r[i_com] is None or r[i_circ] is None: continue
    d = str(r[i_dep]).strip()
    dep = OUTREMER.get(d, d.zfill(2) if d.isdigit() else d)
    com = str(r[i_com]).strip()
    insee = dep + com.zfill(3) if len(dep) == 2 else dep + com.zfill(3)[-2:]
    try: n = int(float(str(r[i_circ]).strip()))
    except ValueError: continue
    circos[insee].add(f"{dep.lstrip('0') or '0'}-{n}")
for w in wb.worksheets[:0]: pass
print('communes', len(circos), file=sys.stderr)
# Arrondissements de Paris, Lyon, Marseille : la table les donne au niveau de la commune.
VILLES = {'751': '75056', '6938': '69123', '132': '13055'}
res = collections.defaultdict(set)
noms = collections.defaultdict(set)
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
    if c:
        res[cp.zfill(5)] |= c
        for n in (k.get('nom_de_la_commune'), k.get('libelle_d_acheminement')):
            if n and not re.search(r'\d', n): noms[cle(n)] |= c
json.dump({cp: sorted(v) for cp, v in sorted(res.items())}, open(sortie, 'w'), separators=(',', ':'))
print('codes postaux', len(res), 'ambigus', sum(1 for v in res.values() if len(v) > 1), file=sys.stderr)
if sortie_communes:
    json.dump({n: sorted(v) for n, v in sorted(noms.items()) if n}, open(sortie_communes, 'w'), separators=(',', ':'))
    print('communes nommees', len(noms), file=sys.stderr)

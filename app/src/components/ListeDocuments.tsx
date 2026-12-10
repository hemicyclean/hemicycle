import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { NATURES_DOC, TYPES_DOC, useDocuments, type DocParl } from '@/data/activite';
import { normaliser, useData } from '@/data/store';
import { F, useTheme } from '@/theme';
import { Empty, go } from './items';
import { Card, Chip, Kicker, T1, T3 } from './ui';

const fr = (iso: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const PAGE = 30;
/** « Rapport d'information déposé en application de l'article 145…, par la commission…, sur X » → « X ». */
const titreLisible = (t: string) => {
  const m = t.match(/^rapport d.information d[ée]pos[ée] .*?\b(?:sur|relatif|portant sur|concernant)\s+(l[ae]s?\s|l’|l'|un|une|des|du|de)/i);
  const x = m ? t.slice(m.index! + m[0].length - m[1].length) : t;
  return (x.charAt(0).toUpperCase() + x.slice(1)).replace(/\s*\.$/, '');
};
type Filtre = 'ppl' | 'ppr' | 'rapports' | 'budget';
const FILTRES: [Filtre, string, (x: DocParl) => boolean][] = [
  ['ppl', 'Propositions de loi', (x) => x.type === 'ppl'],
  ['ppr', 'Propositions de résolution', (x) => x.type === 'ppr'],
  ['rapports', 'Rapports et avis', (x) => x.type === 'rapport' || x.type === 'rinf' || x.type === 'avis'],
  ['budget', 'Rapports budgétaires', (x) => x.type !== 'ppl' && x.type !== 'ppr' && x.budget],
];
const COULEURS: Record<string, string> = { ppl: '#1E8449', ppr: '#7D3C98', rapport: '#2E86C1', rinf: '#2E86C1', avis: '#2E86C1' };

/** Propositions de loi et de résolution, rapports et avis d'un député, filtrables. */
export function ListeDocuments({ id, initial }: { id: string; initial?: string }) {
  const c = useTheme();
  const { data } = useData();
  const f = useDocuments(id);
  const [filtre, setFiltre] = useState<Filtre | null>((['ppl', 'ppr', 'rapports', 'budget'] as const).find((x) => x === initial) ?? null);
  const [cosign, setCosign] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const docs = f.donnees?.documents ?? [];
  const base = docs.filter((x) => (x.role === 'cosignataire') === cosign);
  const liste = useMemo(() => {
    const mots = normaliser(q).split(/\s+/).filter(Boolean);
    const test = FILTRES.find(([k]) => k === filtre)?.[2];
    return base.filter((x) => (!test || test(x)) && (!mots.length || mots.every((m) => normaliser(`${x.titre} ${x.partie} ${x.nature} ${x.numero} ${f.donnees?.titres[x.dossier] ?? ''}`).includes(m))));
  }, [base, filtre, q, f.donnees]);

  if (f.chargement) return <View style={{ padding: 20, alignItems: 'center' }}><ActivityIndicator /></View>;
  if (f.erreur) return <Card><Empty>Les propositions et rapports de ce député seront publiés à la prochaine mise à jour des données.</Empty></Card>;
  const Ligne = ({ children }: { children: React.ReactNode }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>{children}</ScrollView>;
  const ouvrir = (x: DocParl) => { const t = data.textes.find((y) => y.id === x.dossier); if (t && (x.type === 'ppl' || x.type === 'ppr')) go(`/texte/${t.id}`); else if (x.lien) WebBrowser.openBrowserAsync(x.lien); };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: 12 }}>
        <Text style={{ fontSize: 16, color: c.mut }}>⌕</Text>
        <TextInput value={q} onChangeText={(x) => { setQ(x); setPage(1); }} placeholder="Rechercher : sujet, mission, numéro…" placeholderTextColor={c.mut} returnKeyType="search" style={{ flex: 1, fontFamily: F.ui, fontSize: 15, color: c.ink, paddingVertical: 11 }} />
      </View>
      <Ligne>
        <Chip selected={!cosign} onPress={() => { setCosign(false); setPage(1); }}>{`Auteur ou rapporteur (${docs.filter((x) => x.role !== 'cosignataire').length})`}</Chip>
        <Chip selected={cosign} onPress={() => { setCosign(true); setFiltre(filtre === 'rapports' || filtre === 'budget' ? null : filtre); setPage(1); }}>{`Cosignées (${docs.filter((x) => x.role === 'cosignataire').length})`}</Chip>
      </Ligne>
      <Ligne>
        <Chip selected={!filtre} onPress={() => { setFiltre(null); setPage(1); }}>Tout</Chip>
        {FILTRES.filter(([, , t]) => base.some(t)).map(([k, l, t]) => <Chip key={k} selected={filtre === k} onPress={() => { setFiltre(filtre === k ? null : k); setPage(1); }}>{`${l} (${base.filter(t).length})`}</Chip>)}
      </Ligne>
      <T3>{`${liste.length} document${liste.length > 1 ? 's' : ''}`}</T3>
      {liste.length ? (
        <Card>
          {liste.slice(0, page * PAGE).map((x, i) => (
            <Pressable key={x.uid + x.role} accessibilityRole="link" onPress={() => ouvrir(x)} style={{ padding: 14, gap: 5, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
              <Kicker color={COULEURS[x.type]}>{[TYPES_DOC[x.type][0], x.nature, x.numero ? `n° ${x.numero}` : ''].filter(Boolean).join(' · ')}</Kicker>
              <T1 style={{ fontSize: 15 }}>{titreLisible(x.titre)}</T1>
              {x.partie ? <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.ink }}>{x.partie}</Text> : null}
              <T3>{[x.role === 'auteur' ? 'Premier signataire' : x.role.charAt(0).toUpperCase() + x.role.slice(1), fr(x.date), x.budget && x.type !== 'ppl' && x.type !== 'ppr' ? 'budgétaire' : ''].filter(Boolean).join(' · ')}</T3>
              {NATURES_DOC[x.nature] ? <T3 style={{ fontStyle: 'italic' }}>{NATURES_DOC[x.nature]}</T3> : null}
            </Pressable>
          ))}
        </Card>
      ) : <Card><Empty>Aucun document avec ces critères.</Empty></Card>}
      {liste.length > page * PAGE ? (
        <Pressable accessibilityRole="button" onPress={() => setPage(page + 1)} style={{ alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{`Afficher plus (${liste.length - page * PAGE} restants)`}</Text>
        </Pressable>
      ) : null}
      <T3>Rapports budgétaires : rapports spéciaux et généraux sur les lois de finances et de financement de la sécurité sociale, avis budgétaires et rapports de contrôle budgétaire. Pour un rapport découpé en tomes, seule la partie rédigée par le député est indiquée.</T3>
    </View>
  );
}

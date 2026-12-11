import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { go } from './items';
import { Card, Chip, Pill, T2, T3 } from './ui';
import { correspond, motsDe, positionsGroupe, type LigneScrutin } from '@/data/moteur';
import { useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';

const NATURES: [string, string][] = [['ensemble', 'Textes entiers'], ['censure', 'Censure'], ['amendement', 'Amendements'], ['article', 'Articles'], ['', 'Tous les votes']];
const POSITIONS: [string, string][] = [['', 'Toutes'], ['P', 'Pour'], ['C', 'Contre'], ['A', 'Abstention']];

/** Ce qu'un groupe a voté, scrutin par scrutin : filtrable par type de vote, position et mot du texte. */
export function PositionsGroupe({ id, recherche = '' }: { id: string; recherche?: string }) {
  const c = useTheme();
  const sc = useFichier<{ lignes: LigneScrutin[]; du: string }>('scrutins.json');
  const g = useFichier<{ positions: string; decomptes: ([number, number, number, number] | null)[] }>(`groupes/${id}.json`);
  const [nature, setNature] = useState('ensemble');
  const [position, setPosition] = useState('');
  const [q, setQ] = useState(recherche);
  const [n, setN] = useState(25);
  const liste = useMemo(() => {
    if (!sc.donnees || !g.donnees) return [];
    const m = motsDe(q).filter((w) => w.length > 2);
    return positionsGroupe(sc.donnees, g.donnees, { position: position || undefined, nature: nature || undefined }).filter((e) => !m.length || correspond(m, `${e.titre}`));
  }, [sc.donnees, g.donnees, nature, position, q]);
  if (sc.chargement || g.chargement) return <ActivityIndicator />;
  if (!g.donnees) return <T2>Les positions de ce groupe seront disponibles après la prochaine mise à jour des données.</T2>;
  const tot = { P: 0, C: 0, A: 0 } as Record<string, number>;
  for (const e of liste) if (e.position in tot) tot[e.position]++;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <TextInput value={q} onChangeText={setQ} placeholder="Un texte, un sujet (ex. : immigration)" placeholderTextColor={c.mut} style={{ flex: 1, fontFamily: F.ui6, fontSize: 15, color: c.ink, paddingVertical: 11 }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{NATURES.map(([k, l]) => <Chip key={k} selected={nature === k} onPress={() => setNature(k)}>{l}</Chip>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{POSITIONS.map(([k, l]) => <Chip key={k} selected={position === k} onPress={() => setPosition(k)}>{l}</Chip>)}</View>
      <T3>{`${liste.length} vote${liste.length > 1 ? 's' : ''} · ${tot.P} pour · ${tot.C} contre · ${tot.A} abstention`}</T3>
      <Card>
        {liste.slice(0, n).map((e, i) => (
          <Pressable key={e.id} accessibilityRole="link" onPress={() => go(e.lien)} style={{ padding: 13, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <Text numberOfLines={3} style={{ flex: 1, fontFamily: F.ui7, fontSize: 15, lineHeight: 20, color: c.ink }}>{e.titre}</Text>
              {e.statut ? <Pill tone={e.statut.tone}>{e.statut.libelle}</Pill> : null}
            </View>
            <T3>{`${e.date?.split('-').reverse().join('/')} · ${e.detail}${e.decompte ? ` · dans le groupe : ${e.decompte[0]} pour, ${e.decompte[1]} contre, ${e.decompte[2]} abst.` : ''}`}</T3>
          </Pressable>
        ))}
        {!liste.length ? <T2 style={{ padding: 14 }}>Aucun vote ne correspond.</T2> : null}
      </Card>
      {liste.length > n ? <Pressable onPress={() => setN(n + 25)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Afficher 25 de plus →</Text></Pressable> : null}
      <T3>Position majoritaire du groupe à chaque scrutin public depuis juillet 2024 (source : Assemblée nationale). Les votes à main levée ne sont pas nominatifs et n’apparaissent pas.</T3>
    </View>
  );
}

import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Empty, FlashItem, TYPE_LABELS } from '@/components/items';
import { Card, Chip, Dot, H2, Kicker, Screen, Section, SourceLine, T3, Title } from '@/components/ui';
import { formatJour, useData } from '@/data/store';
import type { Flash } from '@/data/types';
import { useTheme } from '@/theme';

type Filtre = 'all' | 'mine' | Flash['type'];

export default function Direct() {
  const c = useTheme();
  const { data, suit } = useData();
  const [filtre, setFiltre] = useState<Filtre>('all');
  const mine = (f: Flash) => (f.texte && suit('textes', f.texte)) || (f.organe && suit('organes', f.organe));
  const liste = data.fil.filter((f) => filtre === 'all' || (filtre === 'mine' ? mine(f) : f.type === filtre));
  const jours = [...new Set(liste.map((f) => f.date))];
  const filtres: [Filtre, string][] = [['all', 'Tout'], ['mine', 'Mes suivis'], ...(Object.keys(TYPE_LABELS) as Flash['type'][]).map((k): [Filtre, string] => [k, TYPE_LABELS[k][0]])];

  return (
    <Screen>
      <Section gap={4}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Dot color={c.live} /><Kicker color={c.live}>En direct</Kicker></View>
        <Title>Le fil parlementaire</Title>
        <T3>{`Dernière actualisation : aujourd’hui à ${data.sources.fil?.actualise ?? data.maintenant}`}</T3>
      </Section>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
        {filtres.map(([k, l]) => <Chip key={k} selected={filtre === k} onPress={() => setFiltre(k)}>{l}</Chip>)}
      </ScrollView>
      {jours.length ? jours.map((d) => {
        const items = liste.filter((f) => f.date === d);
        return (
          <Section key={d}>
            <H2>{formatJour(d, data.aujourdhui)}</H2>
            <Card>{items.map((f, i) => <FlashItem key={f.id} f={f} last={i === items.length - 1} />)}</Card>
          </Section>
        );
      }) : <Card><Empty>Aucun flash pour ce filtre.</Empty></Card>}
      <SourceLine jeu="fil" />
    </Screen>
  );
}

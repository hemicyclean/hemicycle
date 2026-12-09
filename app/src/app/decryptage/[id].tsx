import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Empty, go, VideoBadge } from '@/components/items';
import { Card, Chip, Dot, Grow, Icon, Kicker, Pill, Row, Screen, Section, SourceLine, T1, T2, T3, Title } from '@/components/ui';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';

export default function Decryptage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { data } = useData();
  const d = data.decryptages.find((x) => x.id === id);
  if (!d) return <Screen back><Empty>Décryptage introuvable.</Empty></Screen>;
  const t = data.textes.find((x) => x.id === d.texte);
  const Q = ({ children }: { children: string }) => <Kicker>{children}</Kicker>;
  const ton = (p: string) => (/Contre/.test(p) ? 'contre' : /Pour/.test(p) ? 'pour' : 'part');

  return (
    <Screen back>
      <Section gap={10}>
        <Kicker>{`Décryptage · ${d.surtitre}`}</Kicker>
        <Title size={29}>{d.titre}</Title>
        {t ? <Text accessibilityRole="link" onPress={() => go(`/texte/${t.id}`)} style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc, textDecorationLine: 'underline' }}>{t.titre}</Text> : null}
        {d.video ? <VideoBadge kind="rep" /> : null}
      </Section>
      <Section><Q>Que s’est-il passé ?</Q><Card style={{ padding: 18 }}><Text style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 25, color: c.ink }}>{d.quoi}</Text></Card></Section>
      <Section><Q>Pourquoi ?</Q><Card style={{ padding: 18 }}><Text style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 25, color: c.ink }}>{d.pourquoi}</Text></Card></Section>
      <Section>
        <Q>Positions des groupes</Q>
        <Card>{data.groupes.map((g, i) => (
          <Row key={g.id} last={i === data.groupes.length - 1}>
            <Dot color={g.couleur} />
            <Grow><T1 style={{ fontSize: 15 }}>{g.nom}</T1><T2>{d.positions[g.id]?.[1] ?? ''}</T2></Grow>
            <Pill tone={ton(d.positions[g.id]?.[0] ?? '')}>{d.positions[g.id]?.[0] ?? '—'}</Pill>
          </Row>
        ))}</Card>
        <T3>{`Positions documentées : ${d.source}.`}</T3>
      </Section>
      <Section>
        <Q>Conséquences concrètes</Q>
        <Card>{d.consequences.map((x, i) => <Row key={x} last={i === d.consequences.length - 1}><Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.acc }}>→</Text><Grow><T1 style={{ fontSize: 15 }}>{x}</T1></Grow></Row>)}</Card>
      </Section>
      <Section>
        <Q>Prochaines étapes</Q>
        <Card>{d.etapes.map(([l, href], i) => (
          <Row key={l} last={i === d.etapes.length - 1} onPress={() => go(href)} label={l}>
            <Text style={{ fontFamily: F.ui8, fontSize: 22, width: 26, color: c.acc }}>{i + 1}</Text>
            <Grow><T1 style={{ fontSize: 15 }}>{l}</T1></Grow>
            <Icon name="next" size={18} />
          </Row>
        ))}</Card>
      </Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{d.liens.map(([l, href]) => <Chip key={l} onPress={() => go(href)}>{l}</Chip>)}</View>
      <SourceLine jeu="votes" />
    </Screen>
  );
}

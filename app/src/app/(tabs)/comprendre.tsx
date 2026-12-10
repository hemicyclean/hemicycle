import { Pressable, Text, View } from 'react-native';
import { go } from '@/components/items';
import { SCHEMAS } from '@/components/Schemas';
import { Card, H2, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { NOTIONS } from '@/data/glossaire';
import { maintenantParis } from '@/data/direct';
import { F, useTheme } from '@/theme';

/** « Comprendre » : le fonctionnement de l'Assemblée, sans connaissance préalable. */
export default function Comprendre() {
  const c = useTheme();
  const n = maintenantParis();
  const essentiels = ['navette', 'cmp', '49-3', 'motion-censure', 'journee-reservee', 'amendement'].map((k) => NOTIONS.find((x) => x.cle === k)).filter((x): x is NonNullable<typeof x> => !!x);
  const Schema = SCHEMAS.navette;
  return (
    <Screen>
      <Section gap={4}>
        <Kicker>Comprendre</Kicker>
        <Title>Comment l’Assemblée fait la loi</Title>
        <T2>Les notions clés, expliquées simplement et sourcées. Touchez une carte pour en savoir plus.</T2>
      </Section>
      {Schema ? <Card style={{ padding: 14 }}><Schema /></Card> : null}
      <Pressable accessibilityRole="link" onPress={() => go(`/journee/${n.date}`)}>
        <Card style={{ padding: 14, gap: 4, borderLeftWidth: 5, borderLeftColor: c.live }}>
          <Kicker color={c.live}>Exemple concret</Kicker>
          <Text style={{ fontFamily: F.ui8, fontSize: 16, color: c.ink }}>La séance d’aujourd’hui, texte par texte →</Text>
        </Card>
      </Pressable>
      <Section>
        <H2>L’essentiel</H2>
        {essentiels.map((x) => (
          <Pressable key={x.cle} accessibilityRole="link" onPress={() => go(`/comprendre/${x.cle}`)}>
            <Card style={{ padding: 14, gap: 4 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 16, color: c.ink }}>{x.titre}</Text>
              <T2>{x.express}</T2>
            </Card>
          </Pressable>
        ))}
      </Section>
      <Section>
        <H2>Toutes les notions</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {NOTIONS.filter((x) => !essentiels.includes(x)).map((x) => (
            <Pressable key={x.cle} accessibilityRole="link" onPress={() => go(`/comprendre/${x.cle}`)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
              <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.ink }}>{x.titre}</Text>
            </Pressable>
          ))}
        </View>
      </Section>
      <T3>Sources : Constitution, Règlement et fiches de l’Assemblée nationale, Vie-publique.fr.</T3>
    </Screen>
  );
}

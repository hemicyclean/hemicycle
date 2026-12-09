import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ExplicationComplete, SourcesNotion } from '@/components/comprendre';
import { SCHEMAS } from '@/components/Schemas';
import { Empty } from '@/components/items';
import { Card, H2, Icon, Kicker, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { useExplication } from '@/data/explications';
import { notion, NOTIONS } from '@/data/glossaire';
import { F, useTheme } from '@/theme';

/** Explication à trois niveaux : express, détaillée, documents officiels. */
export default function Comprendre() {
  const c = useTheme();
  const { cle, ia } = useLocalSearchParams<{ cle: string; ia?: string }>();
  const n = notion(cle);
  const { explication, actif, chargement } = useExplication(ia ?? null);
  const [detail, setDetail] = useState(false);

  return (
    <Screen back>
      <Section gap={4}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="spark" size={15} color={c.acc} /><Kicker color={c.acc}>En clair</Kicker></View>
        <Title size={28}>{n?.titre ?? explication?.titre ?? 'Explication'}</Title>
      </Section>

      {explication ? (
        <Section>
          <Card style={{ padding: 16, gap: 8 }}>
            <Kicker>Ce que cela signifie ici</Kicker>
            <T1 style={{ fontSize: 17, lineHeight: 24 }}>{explication.express}</T1>
          </Card>
          <ExplicationComplete e={explication} contexte={ia ?? ''} />
        </Section>
      ) : ia && !chargement ? (
        <T3>{actif ? 'L’explication propre à cet élément n’a pas encore été rédigée ; elle le sera lors d’une prochaine mise à jour.' : 'Les explications automatiques propres à chaque événement ne sont pas encore activées. La procédure générale est expliquée ci-dessous.'}</T3>
      ) : null}

      {n ? (
        <>
          <Section>
            <H2>L’essentiel</H2>
            <T1 style={{ fontSize: 17, lineHeight: 25 }}>{n.express}</T1>
          </Section>
          {SCHEMAS[n.cle] ? (
            <Section>
              <H2>En schéma</H2>
              <Card style={{ padding: 14 }}>{(() => { const S = SCHEMAS[n.cle]; return <S />; })()}</Card>
            </Section>
          ) : null}
          <Section>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: detail }} onPress={() => setDetail(!detail)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <H2>Pour aller plus loin</H2>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{detail ? 'Réduire' : 'Lire'}</Text>
            </Pressable>
            {detail ? n.detail.map((p) => <T2 key={p} style={{ fontSize: 16, lineHeight: 23, color: c.ink }}>{p}</T2>) : <T2>{n.detail[0].slice(0, 140) + (n.detail[0].length > 140 ? '…' : '')}</T2>}
          </Section>
          <Section>
            <H2>Documents officiels</H2>
            <SourcesNotion n={n} />
          </Section>
        </>
      ) : !explication ? <Empty>Explication introuvable.</Empty> : null}

      <Section>
        <H2>Autres notions</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {NOTIONS.filter((x) => x.cle !== cle).slice(0, 40).map((x) => (
            <Pressable key={x.cle} accessibilityRole="link" onPress={() => router.push(`/comprendre/${x.cle}`)}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
              <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.ink2 }}>{x.titre}</Text>
            </Pressable>
          ))}
        </View>
      </Section>
      <T3>Explications rédigées à partir de la Constitution, du Règlement de l’Assemblée nationale et des fiches officielles citées. Elles décrivent les règles, sans prendre parti.</T3>
    </Screen>
  );
}

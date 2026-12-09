import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Empty, ReunionItem } from '@/components/items';
import { Card, H2, Icon, Kicker, Screen, Section, SourceLine, Title } from '@/components/ui';
import { ajouterJours, formatJour, jourCourt, useData, versDate } from '@/data/store';
import { F, useTheme } from '@/theme';

export default function Agenda() {
  const c = useTheme();
  const { data, suit } = useData();
  const [jour, setJour] = useState(data.aujourdhui);
  const [mesSuivis, setMesSuivis] = useState(false);
  const x = versDate(jour);
  const lundi = ajouterJours(jour, -((x.getDay() + 6) % 7));
  const semaine = [0, 1, 2, 3, 4].map((i) => ajouterJours(lundi, i));
  const filtre = (e: (typeof data.agenda)[number]) => !mesSuivis || (e.texte && suit('textes', e.texte)) || suit('organes', e.organe) || e.deputes.some((d) => suit('deputes', d));
  const liste = data.agenda.filter((e) => e.date === jour && filtre(e));

  return (
    <Screen>
      <Section gap={4}>
        <Kicker>{`Semaine du ${versDate(lundi).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}</Kicker>
        <Title>Agenda</Title>
      </Section>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Semaine précédente" onPress={() => setJour(ajouterJours(jour, -7))} style={{ padding: 8 }}><Icon name="back" size={18} /></Pressable>
        {semaine.map((d) => {
          const on = d === jour;
          const n = data.agenda.filter((e) => e.date === d && filtre(e)).length;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${formatJour(d, data.aujourdhui)}, ${n} réunion(s)`} onPress={() => setJour(d)}
              style={{ flex: 1, minHeight: 70, borderRadius: 14, borderWidth: d === data.aujourdhui && !on ? 2 : 1, borderColor: on ? c.acc : d === data.aujourdhui ? c.acc : c.line, backgroundColor: on ? c.acc : c.card, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <Text style={{ fontFamily: F.ui7, fontSize: 12, color: on ? c.onAcc : c.mut }}>{jourCourt(versDate(d))}</Text>
              <Text style={{ fontFamily: F.ui8, fontSize: 20, color: on ? c.onAcc : c.ink }}>{versDate(d).getDate()}</Text>
              <View style={{ flexDirection: 'row', gap: 2, height: 5 }}>{Array.from({ length: Math.min(n, 3) }).map((_, i) => <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? c.onAcc : c.acc, opacity: 0.7 }} />)}</View>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Semaine suivante" onPress={() => setJour(ajouterJours(jour, 7))} style={{ padding: 8 }}><Icon name="next" size={18} /></Pressable>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 13, padding: 3, gap: 3 }}>
        {([[false, 'Tout l’agenda'], [true, 'Mes suivis']] as const).map(([v, l]) => (
          <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: mesSuivis === v }} onPress={() => setMesSuivis(v)}
            style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mesSuivis === v ? c.card : 'transparent' }}>
            <Text style={{ fontFamily: mesSuivis === v ? F.ui8 : F.ui7, fontSize: 14, color: mesSuivis === v ? c.ink : c.ink2 }}>{l}</Text>
          </Pressable>
        ))}
      </View>

      <Section>
        <H2>{formatJour(jour, data.aujourdhui)}</H2>
        <Card>{liste.length ? liste.map((e, i) => <ReunionItem key={e.id} e={e} last={i === liste.length - 1} />) : <Empty>Rien de prévu ce jour-là avec ces filtres.</Empty>}</Card>
      </Section>
      <SourceLine jeu="agenda" />
    </Screen>
  );
}

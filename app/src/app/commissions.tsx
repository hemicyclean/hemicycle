import { Pressable, Text, View } from 'react-native';
import { go } from '@/components/items';
import { Card, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { roleDe } from '@/data/commissions';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';

/** Annuaire des commissions permanentes. */
export default function Commissions() {
  const c = useTheme();
  const { data } = useData();
  const coms = Object.entries(data.organes).filter(([, o]) => o.court && o.court !== 'CMP');
  return (
    <Screen back>
      <Section gap={4}>
        <Kicker>Annuaire</Kicker>
        <Title>Les commissions</Title>
        <T2>Avant d’arriver en séance, chaque texte est examiné par une commission spécialisée. Chaque député est membre d’une commission permanente.</T2>
      </Section>
      {coms.map(([id, o]) => {
        const membres = data.deputes.filter((d) => d.commission === id).length;
        const prochaine = data.agenda.find((e) => e.organe === id && e.date >= data.aujourdhui && e.etat !== 'annulee');
        return (
          <Pressable key={id} accessibilityRole="link" onPress={() => go(`/organe/${id}`)}>
            <Card style={{ padding: 16, gap: 6, borderLeftWidth: 5, borderLeftColor: o.couleur }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ flex: 1, fontFamily: F.serif, fontSize: 19, color: c.ink }}>{o.court}</Text>
                <Icon name="next" size={16} />
              </View>
              <T2>{roleDe(o.nom) ?? o.nom}</T2>
              <T3>{`${membres} membres${prochaine ? ` · prochaine réunion le ${prochaine.date.split('-').reverse().join('/')} à ${prochaine.heure}` : ''}`}</T3>
            </Card>
          </Pressable>
        );
      })}
      <Section>
        <H2>Et aussi</H2>
        <Pressable onPress={() => go('/organe/seance')}><T2 style={{ color: c.acc }}>La séance publique →</T2></Pressable>
        <T3>Les commissions mixtes paritaires, d’enquête et les missions d’information apparaissent dans l’agenda quand elles se réunissent.</T3>
      </Section>
    </Screen>
  );
}

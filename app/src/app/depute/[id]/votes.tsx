import { useLocalSearchParams } from 'expo-router';
import { Portrait } from '@/components/deputes';
import { HistoriqueVotes } from '@/components/HistoriqueVotes';
import { go } from '@/components/items';
import { Empty } from '@/components/items';
import { Kicker, Row, Screen, Section, T1, T3, Title } from '@/components/ui';
import { useData } from '@/data/store';

/** Tous les votes d'un député en scrutin public, avec filtres combinables. */
export default function VotesDepute() {
  const { id, natures, position } = useLocalSearchParams<{ id: string; natures?: string; position?: string }>();
  const { data } = useData();
  const d = data.deputes.find((x) => x.id === id);
  if (!d) return <Screen back><Empty>Député introuvable.</Empty></Screen>;
  return (
    <Screen back>
      <Row onPress={() => go(`/depute/${d.id}`)} label={d.nom}><Portrait d={d} size={40} /><T1>{d.nom}</T1></Row>
      <Section gap={4}>
        <Kicker>Scrutins publics depuis le début du mandat</Kicker>
        <Title size={26}>Ses votes</Title>
        <T3>Astuce : « Ensemble des textes » + « Contre » montre les textes entiers contre lesquels il ou elle a voté, sans les amendements.</T3>
      </Section>
      <HistoriqueVotes d={d} initial={{ natures: natures ? natures.split(',') : [], position: position ?? null }} />
    </Screen>
  );
}

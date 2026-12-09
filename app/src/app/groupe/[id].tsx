import { useLocalSearchParams } from 'expo-router';
import { DeputeRow } from '@/components/deputes';
import { Empty, go } from '@/components/items';
import { Button, Card, H2, Kicker, Pill, Row, Screen, Section, T1, T3, Title } from '@/components/ui';
import { formatJour, useData } from '@/data/store';
import { Grow } from '@/components/ui';

/** Groupe politique : ses députés et ses positions lors des derniers scrutins publics. */
export default function FicheGroupe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, suit, basculer } = useData();
  const g = data.groupes.find((x) => x.id === id);
  if (!g) return <Screen back><Empty>Groupe introuvable.</Empty></Screen>;
  const membres = data.deputes.filter((d) => d.groupe === id).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const votes = data.scrutins.filter((s) => s.groupes[id]).slice(0, 25);
  const suivi = suit('groupes', id);
  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('groupes', id)}>{suivi ? 'Suivi' : 'Suivre'}</Button>}>
      <Section gap={6}>
        <Kicker color={g.couleur}>Groupe politique</Kicker>
        <Title size={28}>{g.nom}</Title>
        <T3>{`${membres.length} députés`}</T3>
      </Section>
      <Section>
        <H2>Positions lors des derniers scrutins</H2>
        <Card>
          {votes.length ? votes.map((s, i) => (
            <Row key={s.id} last={i === votes.length - 1} style={{ alignItems: 'flex-start' }} onPress={s.numero ? () => go(`/scrutin/${s.numero}`) : s.texte ? () => go(`/texte/${s.texte}`) : undefined}>
              <Grow gap={4}>
                <T3>{`${formatJour(s.date, data.aujourdhui)} · ${s.type ?? 'Scrutin public'} · ${s.resultat.toLowerCase()}`}</T3>
                <T1 style={{ fontSize: 15 }} numberOfLines={3}>{s.objet}</T1>
                <Pill tone={s.groupes[id] === 'Pour' ? 'pour' : s.groupes[id] === 'Contre' ? 'contre' : 'part'}>{s.groupes[id] === 'Partagé' ? 'Abstention ou partagé' : String(s.groupes[id])}</Pill>
              </Grow>
            </Row>
          )) : <Empty>Aucun scrutin récent.</Empty>}
        </Card>
        <T3>Position majoritaire du groupe constatée dans chaque scrutin public (source : Assemblée nationale).</T3>
      </Section>
      <Section>
        <H2>Députés du groupe</H2>
        <Card>{membres.map((d, i) => <DeputeRow key={d.id} d={d} last={i === membres.length - 1} />)}</Card>
      </Section>
    </Screen>
  );
}

import { useLocalSearchParams } from 'expo-router';
import { DeputeRow } from '@/components/deputes';
import { Empty } from '@/components/items';
import { PositionsGroupe } from '@/components/PositionsGroupe';
import { Button, Card, H2, Kicker, Screen, Section, T3, Title } from '@/components/ui';
import { useData } from '@/data/store';

/** Groupe politique : ses députés et ses positions lors des derniers scrutins publics. */
export default function FicheGroupe() {
  const { id, q } = useLocalSearchParams<{ id: string; q?: string }>();
  const { data, suit, basculer } = useData();
  const g = data.groupes.find((x) => x.id === id);
  if (!g) return <Screen back><Empty>Groupe introuvable.</Empty></Screen>;
  const membres = data.deputes.filter((d) => d.groupe === id).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const suivi = suit('groupes', id);
  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('groupes', id)}>{suivi ? 'Suivi' : 'Suivre'}</Button>}>
      <Section gap={6}>
        <Kicker color={g.couleur}>Groupe politique</Kicker>
        <Title size={28}>{g.nom}</Title>
        <T3>{`${membres.length} députés`}</T3>
      </Section>
      <Section>
        <H2>Ses positions</H2>
        <T3>Ce que le groupe a voté, texte par texte. Par défaut : les votes sur l’ensemble des textes.</T3>
        <PositionsGroupe id={id} recherche={q ?? ''} />
      </Section>
      <Section>
        <H2>Députés du groupe</H2>
        <Card>{membres.map((d, i) => <DeputeRow key={d.id} d={d} last={i === membres.length - 1} />)}</Card>
      </Section>
    </Screen>
  );
}

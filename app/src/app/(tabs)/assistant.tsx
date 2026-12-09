import { Card, Kicker, Screen, Section, T2, Title } from '@/components/ui';

/** L'assistant sera branché à l'étape 4, une fois les vraies données disponibles. */
export default function Assistant() {
  return (
    <Screen>
      <Section gap={6}>
        <Kicker>Bientôt</Kicker>
        <Title>Assistant</Title>
      </Section>
      <Card style={{ padding: 18, gap: 10 }}>
        <T2 style={{ fontSize: 16, lineHeight: 23 }}>
          L’assistant arrive dans une prochaine étape. Il répondra à vos questions (« les votes de tel député », « les amendements d’un groupe sur un sujet ») à partir des vraies données de l’Assemblée, avec des liens vers les fiches.
        </T2>
        <T2>Dans le prototype V1.0, vous pouvez déjà l’essayer avec les données de démonstration.</T2>
      </Card>
    </Screen>
  );
}

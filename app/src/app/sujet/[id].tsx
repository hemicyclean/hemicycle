import { useLocalSearchParams } from 'expo-router';
import { Empty, FlashItem, ReunionItem, TexteRow } from '@/components/items';
import { Button, Card, H2, Kicker, Screen, Section, T3, Title } from '@/components/ui';
import { useData } from '@/data/store';
import { correspond, nomSujet } from '@/data/suivis';

/** Sujet suivi : textes, réunions à venir et événements qui le concernent. */
export default function FicheSujet() {
  const { id: brut } = useLocalSearchParams<{ id: string }>();
  const id = decodeURIComponent(brut);
  const { data, suit, basculer } = useData();
  const textes = data.textes.filter((t) => correspond(t.titre, id)).slice(0, 20);
  const agenda = data.agenda.filter((e) => e.date >= data.aujourdhui && e.etat !== 'annulee' && correspond([e.objet, ...(e.points ?? [])].join(' '), id)).slice(0, 12);
  const fil = [...data.fil, ...(data.filCommissions ?? [])].filter((f) => correspond(f.titre, id)).slice(0, 12);
  const suivi = suit('sujets', id);
  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('sujets', id)}>{suivi ? 'Suivi' : 'Suivre'}</Button>}>
      <Kicker>Sujet</Kicker>
      <Title size={28}>{nomSujet(id)}</Title>
      <Section><H2>Textes</H2><Card>{textes.length ? textes.map((t, i) => <TexteRow key={t.id} t={t} last={i === textes.length - 1} />) : <Empty>Aucun texte récent sur ce sujet.</Empty>}</Card></Section>
      <Section><H2>À venir</H2><Card>{agenda.length ? agenda.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === agenda.length - 1} />) : <Empty>Rien d’annoncé.</Empty>}</Card></Section>
      <Section><H2>Actualité</H2><Card>{fil.length ? fil.map((f, i) => <FlashItem key={f.id} f={f} last={i === fil.length - 1} />) : <Empty>Pas d’actualité récente.</Empty>}</Card></Section>
      <T3>Les éléments sont repérés par mots-clés dans les intitulés officiels ; un texte peut concerner un sujet sans le mentionner dans son titre.</T3>
    </Screen>
  );
}

import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AbonnementFlux } from '@/components/comprendre';
import { DeputeRow } from '@/components/deputes';
import { BoutonNotion } from '@/components/Terme';
import { rangFonction, roleDe } from '@/data/commissions';
import { Empty, ReunionItem, TexteRow } from '@/components/items';
import { Button, Card, H2, Kicker, Screen, Section, SourceLine, T2, T3, Title } from '@/components/ui';
import { useData } from '@/data/store';

/** Page d'une commission ou de l'hémicycle : toutes ses réunions et les textes qu'elle examine. */
export default function Organe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, suit, basculer } = useData();
  const [voirTous, setVoirTous] = useState(false);
  const o = id === 'seance' ? { nom: 'Séance publique', couleur: '#C0392B', court: 'Séance' } : data.organes[id];
  if (!o) return <Screen back><Empty>Organe introuvable.</Empty></Screen>;
  const avenir = data.agenda.filter((e) => e.organe === id && e.date >= data.aujourdhui);
  const passees = data.agenda.filter((e) => e.organe === id && e.date < data.aujourdhui).reverse();
  const textes = id === 'seance' ? data.textes.filter((t) => t.etape === 2) : data.textes.filter((t) => t.commission === id && t.etape <= 2);
  const estCommission = true;
  const suivi = suit('organes', id);
  const membres = data.deputes.filter((d) => d.commission === id).sort((a, b) => rangFonction(a.qualiteCommission) - rangFonction(b.qualiteCommission) || a.nom.localeCompare(b.nom, 'fr'));

  return (
    <Screen back right={estCommission ? <Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('organes', id)}>{suivi ? 'Suivi' : 'Suivre'}</Button> : undefined}>
      <Section gap={8}>
        <Kicker color={o.couleur}>{id === 'seance' ? 'Toutes les séances publiques' : id === 'cmp' ? 'Députés et sénateurs réunis' : 'Commission permanente'}</Kicker>
        <Title size={29}>{o.nom}</Title>
        {roleDe(o.nom) ? <T2>{`Son domaine : ${roleDe(o.nom)}`}</T2> : id === 'seance' ? <T2>Tous les députés réunis dans l’hémicycle pour débattre et voter les textes.</T2> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <BoutonNotion cle={id === 'seance' ? 'seance-publique' : o.court === 'CMP' ? 'cmp' : 'commission'} libelle="En clair" />
          <AbonnementFlux flux={id} nom={id === 'seance' ? 'Séances publiques' : o.court ?? o.nom} />
        </View>
      </Section>
      <Section>
        <H2>Prochaines réunions</H2>
        <Card>{avenir.length ? avenir.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === avenir.length - 1} />) : <Empty>Aucune réunion annoncée pour l’instant.</Empty>}</Card>
      </Section>
      {textes.length ? (
        <Section>
          <H2>{id === 'seance' ? 'Textes en discussion' : 'Textes examinés'}</H2>
          <Card>{textes.map((t, i) => <TexteRow key={t.id} t={t} last={i === textes.length - 1} />)}</Card>
        </Section>
      ) : null}
      <Section>
        <H2>Réunions passées</H2>
        <Card>{passees.length ? passees.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === passees.length - 1} />) : <Empty>Rien ces derniers jours.</Empty>}</Card>
        <Button ghost small icon="play" onPress={() => WebBrowser.openBrowserAsync(id === 'seance' ? 'https://videos.assemblee-nationale.fr/seance-publique' : 'https://videos.assemblee-nationale.fr/commissions')}>Vidéos plus anciennes sur le portail officiel</Button>
      </Section>
      {membres.length ? (
        <Section>
          <H2>{`Membres (${membres.length})`}</H2>
          <Card>{membres.slice(0, voirTous ? 999 : 12).map((d, i, l) => <DeputeRow key={d.id} d={d} last={i === l.length - 1} right={d.qualiteCommission ? <T3>{d.qualiteCommission}</T3> : undefined} />)}</Card>
          {membres.length > 12 && !voirTous ? <Button ghost small onPress={() => setVoirTous(true)}>{`Voir les ${membres.length} membres`}</Button> : null}
        </Section>
      ) : null}
      <SourceLine jeu="agenda" />
    </Screen>
  );
}

import { Pressable, Text, View } from 'react-native';
import { Empty, FlashItem, go, ReunionItem, TexteRow } from '@/components/items';
import { Card, Chip, Dot, H2, Kicker, Screen, Section, SourceLine, T1, T3, Title, VoteBar } from '@/components/ui';
import { formatJour, minutes, useData, versDate } from '@/data/store';
import { F, useTheme } from '@/theme';

export default function Accueil() {
  const c = useTheme();
  const { data, suit, erreur } = useData();
  const now = minutes(data.maintenant);
  // « En séance maintenant » seulement si l'hémicycle examine vraiment ce texte en ce moment.
  const seanceEnCours = data.agenda.find((e) => e.organe === 'seance' && e.texte && e.date === data.aujourdhui && minutes(e.heure) <= now && now - minutes(e.heure) < 240);
  const live = (seanceEnCours && data.textes.find((t) => t.id === seanceEnCours.texte)) ?? data.textes.find((t) => t.tone === 'live');
  const suivis = data.textes.filter((t) => suit('textes', t.id) && t.id !== live?.id);
  const aujourdhui = data.agenda.filter((e) => e.date === data.aujourdhui);
  const scrutin = data.scrutins[0];
  const texteScrutin = scrutin && data.textes.find((t) => t.id === scrutin.texte);
  const jourLong = versDate(data.aujourdhui).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Screen>
      <Section gap={4}>
        <Kicker>{jourLong}</Kicker>
        <Title>En ce moment</Title>
      </Section>

      {live ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`En discussion : ${live.titre}`} onPress={() => go(`/texte/${live.id}`)}
          style={{ backgroundColor: c.night, borderRadius: 22, padding: 20, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Dot color="#FF5252" />
            <Kicker color="#FF8A80">{seanceEnCours ? 'En séance maintenant' : 'En discussion à l’Assemblée'}</Kicker>
          </View>
          <Text style={{ fontFamily: F.serifX, fontSize: 27, lineHeight: 30, color: '#fff' }}>{live.titre}</Text>
          {live.enDirect ? <Text style={{ fontFamily: F.ui6, fontSize: 15, color: '#C9D1E6' }}>{live.enDirect}</Text> : null}
          {live.progression ? (
            <View style={{ height: 8, borderRadius: 4, backgroundColor: '#ffffff26', overflow: 'hidden' }}>
              <View style={{ width: `${live.progression}%`, height: 8, backgroundColor: '#E67E22' }} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: F.ui7, fontSize: 14, color: '#C9D1E6', flexShrink: 1 }}>{live.prochainVote ? live.prochainVote : 'En discussion'}</Text>
            <Text style={{ fontFamily: F.ui7, fontSize: 14, color: '#fff' }}>Ouvrir le texte →</Text>
          </View>
        </Pressable>
      ) : null}

      <Section>
        <H2 right={<Chip onPress={() => go('/direct')}>Tout le fil</Chip>}>Le fil en direct</H2>
        <Card>{data.fil.slice(0, 4).map((f, i, a) => <FlashItem key={f.id} f={f} last={i === a.length - 1} />)}</Card>
      </Section>

      {suivis.length ? (
        <Section>
          <H2>Vos textes suivis</H2>
          <Card>{suivis.map((t, i) => <TexteRow key={t.id} t={t} last={i === suivis.length - 1} />)}</Card>
        </Section>
      ) : null}

      <Section>
        <H2 right={<Chip onPress={() => go('/agenda')}>Agenda</Chip>}>Aujourd’hui à l’Assemblée</H2>
        <Card>{aujourdhui.length ? aujourdhui.map((e, i) => <ReunionItem key={e.id} e={e} last={i === aujourdhui.length - 1} />) : <Empty>Pas de réunion aujourd’hui.</Empty>}</Card>
      </Section>

      {scrutin ? (
        <Section>
          <H2>Dernier vote</H2>
          <Pressable accessibilityRole="button" disabled={!texteScrutin} onPress={() => texteScrutin && go(`/texte/${texteScrutin.id}`)}>
            <Card style={{ padding: 18, gap: 12 }}>
              <Kicker>{`Scrutin public · ${formatJour(scrutin.date, data.aujourdhui)}`}</Kicker>
              <T1 style={{ fontSize: 18 }}>{texteScrutin ? texteScrutin.titre : scrutin.objet}</T1>
              {texteScrutin ? <T1 style={{ fontSize: 15, color: c.ink2 }}>{scrutin.objet}</T1> : null}
              <Text style={{ fontFamily: F.serifX, fontSize: 30, color: scrutin.resultat === 'Adopté' ? c.ok : c.live }}>{scrutin.resultat}</Text>
              <VoteBar n={scrutin.decompte} />
            </Card>
          </Pressable>
        </Section>
      ) : null}

      {erreur ? <T3>{erreur}</T3> : null}
      <SourceLine jeu="fil" />
    </Screen>
  );
}

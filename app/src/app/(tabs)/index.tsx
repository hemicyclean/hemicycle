import { Pressable, Text, View } from 'react-native';
import { CarteSeance } from '@/components/Direct';
import { DeputeRow } from '@/components/deputes';
import { maintenantParis } from '@/data/direct';
import { Empty, FlashItem, go, ReunionItem, TexteRow } from '@/components/items';
import { Card, Chip, H2, Kicker, Screen, Section, SourceLine, T1, T3, Title, VoteBar } from '@/components/ui';
import { formatJour, useData, versDate } from '@/data/store';
import { F, useTheme } from '@/theme';

export default function Accueil() {
  const c = useTheme();
  const { data, suit, erreur, profil, profilCharge } = useData();
  const mesDeputes = (profil?.deputes ?? []).map((id) => data.deputes.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
  const mesCommissions = [...new Set(mesDeputes.map((d) => d.commission).filter(Boolean))];
  const jourParis = maintenantParis().date;
  const agendaCommissions = data.agenda.filter((e) => mesCommissions.includes(e.organe) && e.date >= jourParis).slice(0, 5);
  const suivis = data.textes.filter((t) => suit('textes', t.id));
  const aujourdhui = data.agenda.filter((e) => e.date === maintenantParis().date && e.organe === 'seance');
  const scrutin = data.scrutins[0];
  const texteScrutin = scrutin && data.textes.find((t) => t.id === scrutin.texte);

  return (
    <Screen>
      <Section gap={4}>
        <Kicker>{versDate(maintenantParis().date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</Kicker>
        <Title>En ce moment</Title>
      </Section>

      {profilCharge && !profil ? (
        <Pressable accessibilityRole="button" onPress={() => go('/profil')}>
          <Card style={{ padding: 16, gap: 6, borderColor: c.acc, borderWidth: 2 }}>
            <Kicker color={c.acc}>Personnaliser</Kicker>
            <T1 style={{ fontSize: 17 }}>Citoyen, collaborateur ou député ? Choisissez votre profil →</T1>
          </Card>
        </Pressable>
      ) : null}

      <CarteSeance />

      {mesDeputes.length ? (
        <Section>
          <H2 right={<Chip onPress={() => go('/profil')}>Profil</Chip>}>{profil?.type === 'depute' ? 'Mon espace' : mesDeputes.length > 1 ? 'Mes députés' : 'Mon député'}</H2>
          <Card>{mesDeputes.map((d, i) => <DeputeRow key={d.id} d={d} last={i === mesDeputes.length - 1} />)}</Card>
          <Card>{agendaCommissions.length ? agendaCommissions.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === agendaCommissions.length - 1} />) : <Empty>{`Pas de réunion annoncée dans ${mesCommissions.length > 1 ? 'leurs commissions' : 'sa commission'}.`}</Empty>}</Card>
        </Section>
      ) : null}

      <Section>
        <H2 right={<Chip onPress={() => go('/direct')}>Tout le fil</Chip>}>Le fil de la séance</H2>
        <Card>{data.fil.slice(0, 4).map((f, i, a) => <FlashItem key={f.id} f={f} last={i === a.length - 1} />)}</Card>
      </Section>

      {suivis.length ? (
        <Section>
          <H2>Vos textes suivis</H2>
          <Card>{suivis.map((t, i) => <TexteRow key={t.id} t={t} last={i === suivis.length - 1} />)}</Card>
        </Section>
      ) : null}

      <Section>
        <H2 right={<Chip onPress={() => go('/agenda')}>Agenda</Chip>}>Séances du jour</H2>
        <Card>{aujourdhui.length ? aujourdhui.map((e, i) => <ReunionItem key={e.id} e={e} last={i === aujourdhui.length - 1} />) : <Empty>Pas de séance publique aujourd’hui.</Empty>}</Card>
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

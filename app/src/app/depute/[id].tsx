import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Portrait } from '@/components/deputes';
import { Empty, go, ReunionItem, TexteRow } from '@/components/items';
import { Button, Card, Chip, Dot, Grow, H2, Icon, Kicker, Pill, Row, Screen, Section, Stat, T1, T2, T3, Title } from '@/components/ui';
import { dateLongue, formatJour, useData } from '@/data/store';
import type { Position } from '@/data/types';
import { F, useTheme } from '@/theme';

const LETTRE: Record<string, [string, string]> = { P: ['Pour', 'pour'], C: ['Contre', 'contre'], A: ['Abstention', 'part'], N: ['Non-votant', 'neutral'], '-': ['Absent', 'neutral'] };
/** Position du groupe convertie en lettre de vote, pour comparer. */
const GROUPE_LETTRE: Record<Position, string> = { Pour: 'P', Contre: 'C', Partagé: 'A' };
type Filtre = 'tous' | 'P' | 'C' | 'A' | '-';

const url = (v: string, base: string) => (/^https?:\/\//.test(v) ? v : base + v.replace(/^@/, ''));

export default function FicheDepute() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, suit, basculer, profil } = useData();
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const d = data.deputes.find((x) => x.id === id);
  if (!d) return <Screen back><Empty>Député introuvable.</Empty></Screen>;

  const g = data.groupes.find((x) => x.id === d.groupe);
  const com = d.commission ? data.organes[d.commission] : undefined;
  const suivi = suit('deputes', d.id);
  const moi = profil?.type === 'depute' && profil.deputes[0] === d.id;
  const pourMoi = profil?.type === 'collaborateur' && profil.deputes.includes(d.id);

  // Votes nominatifs sur les derniers scrutins publics.
  const votes = (d.votes ?? '').split('').map((l, i) => ({ l, s: data.scrutins[i] })).filter((x) => x.s);
  const exprimes = votes.filter((v) => v.l !== '-');
  const compte = (l: string) => votes.filter((v) => v.l === l).length;
  const comparables = votes.filter((v) => 'PCA'.includes(v.l) && v.s.groupes[d.groupe]);
  const commeGroupe = comparables.filter((v) => GROUPE_LETTRE[v.s.groupes[d.groupe] as Position] === v.l).length;
  const participation = votes.length ? Math.round((exprimes.length / votes.length) * 100) : 0;
  const listeVotes = votes.filter((v) => filtre === 'tous' || v.l === filtre || (filtre === '-' && v.l === 'N')).slice(0, 25);

  const agenda = data.agenda.filter((e) => e.organe === d.commission && e.date >= data.aujourdhui).slice(0, 6);
  const textes = data.textes.filter((t) => t.commission === d.commission && t.etape <= 2).slice(0, 6);
  const age = d.naissance ? Math.floor((Date.now() - new Date(d.naissance).getTime()) / 31557600000) : null;

  const liens: [string, string, string][] = [];
  if (d.contacts?.mail) liens.push(['mail', d.contacts.mail, 'mailto:' + d.contacts.mail]);
  if (d.contacts?.site) liens.push(['link', 'Site internet', url(d.contacts.site, 'https://')]);
  if (d.contacts?.x) liens.push(['link', `X (Twitter) · @${d.contacts.x}`, url(d.contacts.x, 'https://x.com/')]);
  if (d.contacts?.facebook) liens.push(['link', 'Facebook', url(d.contacts.facebook, 'https://www.facebook.com/')]);
  if (d.contacts?.instagram) liens.push(['link', `Instagram · @${d.contacts.instagram}`, url(d.contacts.instagram, 'https://www.instagram.com/')]);
  if (d.contacts?.linkedin) liens.push(['link', 'LinkedIn', url(d.contacts.linkedin, 'https://www.linkedin.com/in/')]);

  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('deputes', d.id)}>{suivi ? 'Suivi' : 'Suivre'}</Button>}>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <Portrait d={d} size={92} />
        <View style={{ flex: 1, gap: 6 }}>
          {moi ? <Pill tone="com">Mon profil</Pill> : pourMoi ? <Pill tone="com">Mon député</Pill> : null}
          <Title size={28}>{d.nom}</Title>
          <T2>{`${d.civ === 'Mme' ? 'Députée' : 'Député'} · ${d.circonscription}`}</T2>
        </View>
      </View>

      <Card>
        <Row>
          <Dot color={g?.couleur ?? c.mut} size={12} />
          <Grow><T3>Groupe</T3><T1 style={{ fontSize: 16 }}>{g?.nom ?? 'Non inscrit'}</T1>{d.qualiteGroupe ? <T2>{d.qualiteGroupe}</T2> : null}</Grow>
        </Row>
        {com ? (
          <Row onPress={() => go(`/organe/${d.commission}`)} label={com.nom}>
            <Dot color={com.couleur} size={12} />
            <Grow><T3>Commission</T3><T1 style={{ fontSize: 16 }}>{com.nom}</T1>{d.qualiteCommission ? <T2>{d.qualiteCommission}</T2> : null}</Grow>
            <Icon name="next" size={18} />
          </Row>
        ) : null}
        <Row last>
          <Icon name="cal" color={c.mut} />
          <Grow>
            <T3>Mandat</T3>
            <T1 style={{ fontSize: 16 }}>{d.depuis ? `Depuis le ${dateLongue(d.depuis)}` : 'En cours'}</T1>
            {d.profession || age ? <T2>{[d.profession, age ? `${age} ans` : ''].filter(Boolean).join(' · ')}</T2> : null}
          </Grow>
        </Row>
      </Card>

      <Section>
        <H2>{`Ses votes · ${votes.length} derniers scrutins publics`}</H2>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat value={`${participation} %`} label="Participation" color={c.acc} onPress={() => setFiltre('tous')} />
          <Stat value={comparables.length ? `${Math.round((commeGroupe / comparables.length) * 100)} %` : '—'} label="Comme son groupe" color={g?.couleur ?? c.mut} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
          <Chip selected={filtre === 'tous'} onPress={() => setFiltre('tous')}>{`Tous (${votes.length})`}</Chip>
          <Chip selected={filtre === 'P'} onPress={() => setFiltre('P')}>{`Pour (${compte('P')})`}</Chip>
          <Chip selected={filtre === 'C'} onPress={() => setFiltre('C')}>{`Contre (${compte('C')})`}</Chip>
          <Chip selected={filtre === 'A'} onPress={() => setFiltre('A')}>{`Abstention (${compte('A')})`}</Chip>
          <Chip selected={filtre === '-'} onPress={() => setFiltre('-')}>{`Absent (${compte('-') + compte('N')})`}</Chip>
        </ScrollView>
        <Card>
          {listeVotes.length ? listeVotes.map(({ l, s }, i) => {
            const [lib, ton] = LETTRE[l] ?? LETTRE['-'];
            const pg = s.groupes[d.groupe];
            const ecart = pg && 'PCA'.includes(l) && GROUPE_LETTRE[pg] !== l;
            return (
              <Row key={s.id} last={i === listeVotes.length - 1} style={{ alignItems: 'flex-start' }} onPress={s.texte ? () => go(`/texte/${s.texte}`) : undefined} label={s.objet}>
                <Grow gap={5}>
                  <T3>{`${formatJour(s.date, data.aujourdhui)} · ${s.type ?? 'Scrutin public'} · ${s.resultat.toLowerCase()}`}</T3>
                  <T1 style={{ fontSize: 15 }} numberOfLines={3}>{s.objet}</T1>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    <Pill tone={ton}>{lib}</Pill>
                    {pg ? <Pill tone={ecart ? 'live' : 'neutral'}>{ecart ? `Groupe : ${pg.toLowerCase()}` : 'Comme son groupe'}</Pill> : null}
                  </View>
                </Grow>
              </Row>
            );
          }) : <Empty>Aucun vote dans cette catégorie.</Empty>}
        </Card>
        <T3>Votes nominatifs publiés par l’Assemblée pour chaque scrutin public. « Absent » signifie que le député n’a pas pris part au vote, ce qui arrive aussi quand il siège ailleurs (commission, circonscription).</T3>
      </Section>

      {com ? (
        <Section>
          <H2 right={<Chip onPress={() => go(`/organe/${d.commission}`)}>Tout</Chip>}>Agenda de sa commission</H2>
          <Card>{agenda.length ? agenda.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === agenda.length - 1} />) : <Empty>Aucune réunion annoncée.</Empty>}</Card>
        </Section>
      ) : null}

      {textes.length ? (
        <Section>
          <H2>Textes examinés par sa commission</H2>
          <Card>{textes.map((t, i) => <TexteRow key={t.id} t={t} last={i === textes.length - 1} />)}</Card>
        </Section>
      ) : null}

      <Section>
        <H2>{`Collaborateurs (${d.collaborateurs.length})`}</H2>
        <Card>
          {d.collaborateurs.length ? d.collaborateurs.map((n, i) => (
            <Row key={n + i} last={i === d.collaborateurs.length - 1}><Icon name="user" size={18} color={c.mut} /><Grow><T1 style={{ fontSize: 15 }}>{n}</T1></Grow></Row>
          )) : <Empty>Aucun collaborateur déclaré.</Empty>}
        </Card>
      </Section>

      <Section>
        <H2>Contact et comptes officiels</H2>
        <Card>
          {liens.map(([ic, lib, href], i) => (
            <Row key={href} onPress={() => Linking.openURL(href)} label={lib}>
              <Icon name={ic} size={18} color={c.acc} />
              <Grow><T1 style={{ fontSize: 15, color: c.acc }}>{lib}</T1></Grow>
            </Row>
          ))}
          <Row last onPress={() => d.page && Linking.openURL(d.page)} label="Page officielle">
            <Icon name="shield" size={18} color={c.acc} />
            <Grow><T1 style={{ fontSize: 15, color: c.acc }}>Page officielle sur assemblee-nationale.fr</T1></Grow>
          </Row>
        </Card>
      </Section>

      {profil?.type !== 'depute' && profil?.type !== 'collaborateur' ? (
        <Pressable accessibilityRole="link" onPress={() => go('/profil')}>
          <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc }}>Vous travaillez pour ce député ? Choisissez le profil collaborateur →</Text>
        </Pressable>
      ) : null}
      <T3>Source : Assemblée nationale, open data (députés, organes et scrutins).</T3>
    </Screen>
  );
}

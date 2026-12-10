import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { AjouterAgenda, EnClair } from '@/components/comprendre';
import { DerouleSeance } from '@/components/DerouleSeance';
import { useDirect } from '@/data/direct';
import { notionsReunion } from '@/data/glossaire';
import { TexteExplique } from '@/components/Terme';
import { F } from '@/theme';
import { BoutonVideo, Empty, go, TexteRow, useVideoReunion } from '@/components/items';
import { Button, Card, Dot, H2, Kicker, Pill, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { dateLongue, useData } from '@/data/store';
import { useTheme } from '@/theme';

const GENRES: Record<string, string> = { qag: 'Questions au Gouvernement', 'vote-solennel': 'Vote solennel', censure: 'Motion de censure', declaration: 'Déclaration du Gouvernement', cmp: 'Commission mixte paritaire' };

/** Détail d'une réunion de l'agenda : ordre du jour, textes, vidéo, explication, agenda personnel. */
export default function FicheReunion() {
  const c = useTheme();
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const { data, suit, basculer } = useData();
  const { directs } = useDirect();
  const e = data.agenda.find((x) => x.uid === uid);
  const video = useVideoReunion(e ?? ({} as never));
  if (!e) return <Screen back><Empty>Cette réunion n’est plus dans l’agenda (réunions des 14 derniers jours et des 45 prochains).</Empty></Screen>;

  const seance = e.organe === 'seance';
  const org = seance ? { nom: 'Séance publique', couleur: c.live, court: 'Séance' } : data.organes[e.organe];
  const textes = (e.textes?.length ? e.textes : e.texte ? [e.texte] : []).map((id) => data.textes.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t);
  const suivie = suit('organes', e.organe);
  const points = e.points?.length ? e.points : [e.objet];

  return (
    <Screen back right={<Button small ghost={suivie} icon={suivie ? 'check' : 'mark'} onPress={() => basculer('organes', e.organe)}>{suivie ? (seance ? 'Séance suivie' : 'Commission suivie') : 'Suivre'}</Button>}>
      <Section gap={6}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={org?.couleur ?? c.mut} /><Kicker color={org?.couleur}>{org?.nom ?? 'Réunion'}</Kicker></View>
        <Title size={26}>{e.objet}</Title>
        <T2>{`${dateLongue(e.date)} à ${e.heure}`}</T2>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {e.etat === 'annulee' ? <Pill tone="live">Annulée</Pill> : e.etat === 'reportee' ? <Pill tone="live">Reportée</Pill> : e.etat === 'eventuelle' ? <Pill>Éventuelle</Pill> : <Pill tone="neutral">Confirmée par l’agenda officiel</Pill>}
          {(e.genres ?? []).filter((g) => GENRES[g]).map((g) => <Pill key={g} tone="com">{GENRES[g]}</Pill>)}
        </View>
      </Section>

      <EnClair texte={e.objet} ia={`reunion:${e.uid}`} notions={notionsReunion(e, seance ? directs?.find((x) => x.seance)?.titre : undefined)} />
      {e.reserveA || /journ[ée]e r[ée]serv/i.test(`${e.videoTitre ?? ''} ${seance ? directs?.find((x) => x.seance)?.titre ?? '' : ''}`) ? <T2>{`Journée réservée${e.reserveA ? ` au groupe ${e.reserveA}` : ` (${(`${e.videoTitre ?? ''} ${directs?.find((x) => x.seance)?.titre ?? ''}`.match(/r[ée]serv[ée]e du groupe (\S+)/i) ?? [])[1] ?? 'à un groupe'})`} : ce groupe a choisi les textes examinés aujourd’hui.`}</T2> : null}

      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {video ? <BoutonVideo {...video} /> : <T3>Pas de retransmission annoncée pour cette réunion.</T3>}
        {e.etat !== 'annulee' ? <AjouterAgenda e={e} /> : null}
      </View>

      {seance ? <DerouleSeance date={e.date} heure={e.heure} /> : null}

      <Section>
        <H2>Ordre du jour</H2>
        <Card style={{ padding: 16, gap: 10 }}>
          {points.map((p, i) => <TexteExplique key={i} texte={`${points.length > 1 ? `${i + 1}. ` : ''}${p}`} style={{ fontFamily: F.ui7 }} max={2} />)}
        </Card>
        {e.etatOfficiel && e.etat !== 'confirmee' ? <T3>{`État officiel : ${e.etatOfficiel}`}</T3> : null}
      </Section>

      {textes.length ? (
        <Section>
          <H2>Textes concernés</H2>
          <Card>{textes.map((t, i) => <TexteRow key={t.id} t={t} last={i === textes.length - 1} />)}</Card>
        </Section>
      ) : null}

      {!seance && org ? <Button ghost small onPress={() => go(`/organe/${e.organe}`)}>{`Toutes les réunions : ${org.court ?? org.nom}`}</Button> : <Button ghost small onPress={() => go('/organe/seance')}>Toutes les séances publiques</Button>}
      <Button ghost small icon="doc" onPress={() => WebBrowser.openBrowserAsync(seance ? 'https://www.assemblee-nationale.fr/dyn/seance-publique/derouleur' : `https://www.assemblee-nationale.fr/dyn/org/${e.organe}`)}>Page officielle</Button>
      <T3>{`Source : agenda officiel de l’Assemblée nationale (open data), mis à jour à ${data.maintenant}. Vidéos : portail vidéo de l’Assemblée.`}</T3>
    </Screen>
  );
}

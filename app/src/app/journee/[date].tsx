import { useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { BoutonEnClair } from '@/components/comprendre';
import { Empty, go, ReunionItem } from '@/components/items';
import { BadgeStatut, CarteTexteJour } from '@/components/Journee';
import { Card, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { contexteJournee, libelleCompte, STATUTS_TEXTE, useJournee, type StatutTexte } from '@/data/journee';
import { formatJour, useData, versDate } from '@/data/store';
import { TYPES_REUNION, typeReunion } from '@/data/typesReunion';
import { F, useTheme } from '@/theme';

export default function JourneeEcran() {
  const c = useTheme();
  const { date } = useLocalSearchParams<{ date: string }>();
  const { data } = useData();
  const n = maintenantParis();
  const j = useJournee(date);
  if (!j) return <Screen back><Empty>Pas de séance publique connue ce jour-là.</Empty></Screen>;
  const groupe = data.groupes.find((g) => g.nom === j.reserveA);
  const ctx = contexteJournee(j);
  const compte = (Object.keys(STATUTS_TEXTE) as StatutTexte[]).map((k) => [k, j.textes.filter((t) => t.statut === k).length] as const).filter(([, v]) => v);
  const commissions = data.agenda.filter((e) => e.date === date && e.organe !== 'seance' && e.etat !== 'annulee');
  const parType = [...new Set(commissions.map((e) => typeReunion(e.organe, data.organes).libelle))];
  return (
    <Screen back>
      <Section gap={6}>
        <Kicker>{date === n.date ? 'Aujourd’hui à l’Assemblée nationale' : `À l’Assemblée nationale · ${formatJour(date, n.date)}`}</Kicker>
        <Title size={28}>{j.reserveA ? `Niche parlementaire du groupe ${j.reserveA.replace(/^groupe /i, '')}` : 'Séance publique'}</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="hemi" size={16} color={TYPES_REUNION.seance.couleur} width={2.2} />
          <T3>{`Séance publique · ${j.seances.map((s) => s.heure).join(', ')}${commissions.length ? ` · ${commissions.length} réunion${commissions.length > 1 ? 's' : ''} hors hémicycle` : ''}`}</T3>
        </View>
      </Section>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {compte.map(([k, v]) => <BadgeStatut key={k} statut={k} libelle={libelleCompte(k, v)} />)}
      </View>

      {ctx ? (
        <Card style={{ padding: 16, gap: 10, borderLeftWidth: 5, borderLeftColor: groupe?.couleur ?? c.acc }}>
          {ctx.map(([q, r]) => (
            <View key={q} style={{ gap: 2 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{q}</Text>
              <T2>{r}</T2>
            </View>
          ))}
          <View style={{ flexDirection: 'row' }}><BoutonEnClair cle="journee-reservee" libelle="journée réservée" /></View>
          {j.reserveDeduite ? <T3>Le groupe est déduit des auteurs et rapporteurs des textes : l’ordre du jour en open data ne le précise pas.</T3> : null}
        </Card>
      ) : null}

      <Section>
        <H2>{`Les textes, dans l’ordre d’examen`}</H2>
        {j.textes.length ? j.textes.map((t) => <CarteTexteJour key={t.id} t={t} date={date} couleur={groupe?.couleur} />) : <Card><Empty>Aucun texte législatif identifié à l’ordre du jour.</Empty></Card>}
        <T3>Statuts : résultat officiel quand il est publié, sinon déroulé de la séance en direct (eLiasse, dérouleur). Un résultat n’est jamais supposé.</T3>
      </Section>

      <Section>
        {j.seances.map((s) => <Pressable key={s.uid} onPress={() => go(`/reunion/${s.uid}`)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{`Ordre du jour de la séance de ${s.heure} →`}</Text></Pressable>)}
      </Section>

      {commissions.length ? (
        <Section>
          <H2>Hors de l’hémicycle</H2>
          <T3>{parType.join(' · ')}</T3>
          <Card>{commissions.map((e, i) => <ReunionItem key={e.id} e={e} last={i === commissions.length - 1} />)}</Card>
        </Section>
      ) : null}
      <T3>{`Source : ordre du jour officiel du ${versDate(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, eLiasse et page des scrutins de l’Assemblée nationale.`}</T3>
    </Screen>
  );
}

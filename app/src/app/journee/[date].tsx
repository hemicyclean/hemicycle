import { useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { BoutonEnClair } from '@/components/comprendre';
import { Empty, go, ReunionItem } from '@/components/items';
import { BilanJournee, CarteTexteJour } from '@/components/Journee';
import { Verification } from '@/components/Verification';
import { QuestionsCensure } from '@/components/Direct';
import { evenementDe } from '@/data/actualites';
import { useAlertes } from '@/data/alertes';
import { router } from 'expo-router';
import { Card, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { contexteJournee, useJournee } from '@/data/journee';
import { formatJour, useData, versDate } from '@/data/store';
import { TYPES_REUNION, typeReunion } from '@/data/typesReunion';
import { F, useTheme } from '@/theme';

export default function JourneeEcran() {
  const c = useTheme();
  const { date } = useLocalSearchParams<{ date: string }>();
  const { data } = useData();
  const n = maintenantParis();
  const j = useJournee(date);
  // Annonces plus récentes que l'ordre du jour publié (dérouleur officiel, lu chaque minute).
  const annonces = useAlertes().filter((a) => a.date === date && /^annonce-|^censure-annonce-/.test(a.id));
  if (!j) return <Screen back><Empty>Pas de séance publique connue ce jour-là.</Empty></Screen>;
  const groupe = data.groupes.find((g) => g.nom === j.reserveA);
  const ctx = contexteJournee(j);
  const commissions = data.agenda.filter((e) => e.date === date && e.organe !== 'seance' && e.etat !== 'annulee');
  const parType = [...new Set(commissions.map((e) => typeReunion(e.organe, data.organes).libelle))];
  return (
    <Screen back>
      <Section gap={6}>
        <Kicker>{date === n.date ? 'Aujourd’hui à l’Assemblée nationale' : formatJour(date, n.date)}</Kicker>
        <Title size={28}>{annonces.length && evenementDe(j, data.agenda, data.scrutins).type !== 'censure' ? 'Motion de censure' : evenementDe(j, data.agenda, data.scrutins).titre}</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="hemi" size={16} color={TYPES_REUNION.seance.couleur} width={2.2} />
          <T3>{`Séance publique · ${j.seances.map((s) => s.heure).join(', ')}${commissions.length ? ` · ${commissions.length} réunion${commissions.length > 1 ? 's' : ''} hors hémicycle` : ''}`}</T3>
        </View>
      </Section>

      {annonces.map((a) => (
        <View key={a.id} style={{ backgroundColor: '#14213D', borderRadius: 22, padding: 18, gap: 8 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 11, letterSpacing: 1.2, color: '#FFD7D2' }}>⚡ ANNONCÉ EN SÉANCE</Text>
          <Text style={{ fontFamily: F.ui8, fontSize: 17, lineHeight: 22, color: '#FFFFFF' }}>{a.titre}</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 20, color: '#F4F2EC' }}>{a.texte}</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 12, lineHeight: 17, color: '#C9CFDD' }}>{`Cette annonce est plus récente que l’ordre du jour officiel ci-dessous, qui sera mis à jour par l’Assemblée. Source : ${a.source ?? 'dérouleur officiel de la séance'}.`}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 4 }}>
            {a.lien.startsWith('/actualite/') ? <Pressable accessibilityRole="link" onPress={() => router.push(a.lien as never)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#9DB4FF' }}>Tout le dossier →</Text></Pressable> : null}
            <Pressable accessibilityRole="link" onPress={() => router.push('/comprendre/motion-censure' as never)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#9DB4FF' }}>Comprendre la motion de censure →</Text></Pressable>
            {/49\.3/.test(a.titre) ? <Pressable accessibilityRole="link" onPress={() => router.push('/comprendre/49-3' as never)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#9DB4FF' }}>Comprendre le 49.3 →</Text></Pressable> : null}
          </View>
        </View>
      ))}
      {evenementDe(j, data.agenda, data.scrutins).type === 'censure' ? <View style={{ backgroundColor: '#14213D', borderRadius: 22, padding: 18, gap: 10 }}><QuestionsCensure date={date} /></View> : null}
      {date <= n.date ? <BilanJournee textes={j.textes} /> : null}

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
      <Verification />
      <T3>{`Source : ordre du jour officiel du ${versDate(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, eLiasse et page des scrutins de l’Assemblée nationale.`}</T3>
    </Screen>
  );
}

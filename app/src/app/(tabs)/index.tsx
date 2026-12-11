import { RefreshControl, Pressable, Text, View } from 'react-native';
import { CarteSeance } from '@/components/Direct';
import { Empty, go, ReunionItem } from '@/components/items';
import { Card, Chip, H2, Icon, Kicker, Screen, Section, T1, T3 } from '@/components/ui';
import { maintenantParis, useDirect } from '@/data/direct';
import { EspaceCitoyen, EspaceCollaborateur, EspaceDepute, Salutation } from '@/components/EspacePerso';
import { CarteUne } from '@/components/Actu';
import { useDossiersActu } from '@/data/useDossiersActu';
import { ajouterJours, useData } from '@/data/store';
import { useNouveautes } from '@/data/suivis';
import { F, useTheme } from '@/theme';

/** Importance éditoriale d'un événement (hiérarchie fixe, sans jugement politique). */

export default function Accueil() {
  const c = useTheme();
  const { data, erreur, profil, profilCharge, chargeA, actualiserDonnees } = useData();
  const direct = useDirect();
  const n = maintenantParis();
  const nouveautes = useNouveautes();
  const mesDeputes = (profil?.deputes ?? []).map((id) => data.deputes.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
  const mesCommissions = [...new Set(mesDeputes.map((d) => d.commission).filter(Boolean))];
  const agendaCommissions = data.agenda.filter((e) => mesCommissions.includes(e.organe) && e.date >= n.date && e.etat !== 'annulee').slice(0, 3);

  const dossiers = useDossiersActu();
  // Les temps forts à venir : votes solennels, motions, déclarations, CMP.
  const aVenir = data.agenda.filter((e) => (e.date > n.date || (e.date === n.date && Number(e.heure.split('h')[0]) * 60 + Number(e.heure.split('h')[1] || 0) > n.minutes)) && e.date <= ajouterJours(n.date, 7) && e.etat !== 'annulee' && (e.genres ?? []).some((g) => ['vote-solennel', 'censure', 'declaration', 'cmp'].includes(g))).slice(0, 4);

  return (
    <Screen refreshControl={<RefreshControl refreshing={false} onRefresh={() => { actualiserDonnees(); direct.actualiser(); }} />}>
      <Salutation />

      {/* La séance en cours (ou la prochaine) d'abord, pour tous les profils. */}
      <CarteSeance />

      {profilCharge && !profil ? (
        <Pressable accessibilityRole="button" onPress={() => go('/profil')}>
          <Card style={{ padding: 14, gap: 4, borderColor: c.acc, borderWidth: 2 }}>
            <Kicker color={c.acc}>Personnaliser</Kicker>
            <T1 style={{ fontSize: 16 }}>Citoyen, collaborateur ou député ? Choisissez votre profil →</T1>
          </Card>
        </Pressable>
      ) : null}

      {profil?.type === 'depute' && mesDeputes[0] ? <EspaceDepute d={mesDeputes[0]} /> : profil?.type === 'collaborateur' ? <EspaceCollaborateur /> : profil ? <EspaceCitoyen /> : null}


      {/* À la une : même hiérarchie automatique que l'onglet Actualités (data/dossiersActu.ts). */}
      <Section>
        <H2 right={<Chip onPress={() => go('/actualites')}>Tout voir</Chip>}>À la une</H2>
        {dossiers.une.length ? dossiers.une.map((d, k) => <CarteUne key={d.id} d={d} auj={n.date} premiere={k === 0} />) : <Card><Empty>Pas d’événement majeur en ce moment.</Empty></Card>}
      </Section>

      {nouveautes.total > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => go('/suivis')}>
          <Card style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ minWidth: 34, height: 34, borderRadius: 17, backgroundColor: c.acc, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ fontFamily: F.ui8, color: '#fff', fontSize: 15 }}>{nouveautes.total}</Text>
            </View>
            <T1 style={{ flex: 1, fontSize: 16 }}>{`nouveauté${nouveautes.total > 1 ? 's' : ''} dans vos suivis depuis votre dernière visite`}</T1>
            <Icon name="next" size={18} />
          </Card>
        </Pressable>
      ) : null}

      {aVenir.length ? (
        <Section>
          <H2 right={<Chip onPress={() => go('/agenda')}>Agenda</Chip>}>Temps forts à venir</H2>
          <Card>{aVenir.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === aVenir.length - 1} />)}</Card>
        </Section>
      ) : null}

      {erreur ? <T3>{erreur}</T3> : null}
      <T3>{`Données officielles de l’Assemblée nationale mises à jour à ${data.maintenant}${chargeA ? `, rechargées à ${chargeA.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}. Tirez vers le bas pour actualiser.`}</T3>
    </Screen>
  );
}

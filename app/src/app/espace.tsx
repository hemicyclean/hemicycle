/**
 * Tableau de bord complet : tout ce que l'accueil résumait auparavant (commission, amendements
 * à défendre, prochains votes, textes suivis, résultats récents, changements d'ordre du jour).
 */
import { EspaceCitoyen, EspaceCollaborateur, EspaceDepute } from '@/components/EspacePerso';
import { Empty, go } from '@/components/items';
import { Button, Screen, Section, Title } from '@/components/ui';
import { useData } from '@/data/store';

export default function Espace() {
  const { data, profil } = useData();
  const moi = profil?.type === 'depute' ? data.deputes.find((d) => d.id === profil.deputes[0]) : undefined;
  return (
    <Screen back>
      <Section gap={4}><Title size={28}>Mon tableau de bord</Title></Section>
      {moi ? <EspaceDepute d={moi} /> : profil?.type === 'collaborateur' ? <EspaceCollaborateur /> : profil ? <EspaceCitoyen /> : (
        <><Empty>Choisissez votre profil pour personnaliser ce tableau de bord.</Empty><Button onPress={() => go('/profil')}>Mon profil</Button></>
      )}
    </Screen>
  );
}

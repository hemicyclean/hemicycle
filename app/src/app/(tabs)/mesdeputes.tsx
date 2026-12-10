import { EspaceCollaborateur } from '@/components/EspacePerso';
import { go } from '@/components/items';
import { TableauDepute } from '@/components/TableauDepute';
import { Chip, Kicker, Screen, Section, T2, Title } from '@/components/ui';
import { SelecteurDeputes } from '@/components/EspacePerso';
import { useFocusCollaborateur } from '@/data/profil';

/** « Mes députés » (collaborateur) : tous en un coup d'œil, ou le tableau de bord de l'un d'eux. */
export default function MesDeputes() {
  const { focus, deputes } = useFocusCollaborateur();
  if (focus !== 'tous' && deputes.length) return (
    <>
      <TableauDeBordAvecSelecteur id={focus} />
    </>
  );
  return (
    <Screen>
      <Section gap={4}>
        <Kicker>Collaborateur parlementaire</Kicker>
        <Title>Mes députés</Title>
        <T2>Touchez une photo pour l’espace d’un député, ou restez sur « Tous » pour l’activité de chacun.</T2>
      </Section>
      <EspaceCollaborateur />
      <Chip onPress={() => go('/profil')}>Ajouter ou retirer un député</Chip>
    </Screen>
  );
}

function TableauDeBordAvecSelecteur({ id }: { id: string }) {
  return (
    <>
      <TableauDepute id={id} onglet entete={<SelecteurDeputes />} />
    </>
  );
}

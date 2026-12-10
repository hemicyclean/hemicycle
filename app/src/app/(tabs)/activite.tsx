import { Empty, go } from '@/components/items';
import { TableauDepute } from '@/components/TableauDepute';
import { Button, Screen } from '@/components/ui';
import { useData } from '@/data/store';

/** « Mon activité » (député) : son tableau de bord officiel, sans quitter les onglets. */
export default function MonActivite() {
  const { profil } = useData();
  const id = profil?.deputes[0];
  if (!id) return <Screen><Empty>Choisissez votre fiche de député dans votre profil.</Empty><Button onPress={() => go('/profil')}>Mon profil</Button></Screen>;
  return <TableauDepute id={id} onglet />;
}

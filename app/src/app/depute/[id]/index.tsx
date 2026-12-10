import { useLocalSearchParams } from 'expo-router';
import { TableauDepute } from '@/components/TableauDepute';

/** Fiche d'un député (tableau de bord). */
export default function FicheDepute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TableauDepute id={id} />;
}

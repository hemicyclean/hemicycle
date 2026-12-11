import { Pressable, Text } from 'react-native';
import { useData } from '@/data/store';
import type { TypeSuivi } from '@/data/suivis';
import { F, useTheme } from '@/theme';

/** Bouton « Suivre » commun à toute l'appli (recherche, fiches, Mes suivis). */
export function BoutonSuivre({ type, id }: { type: TypeSuivi; id: string }) {
  const c = useTheme();
  const { suit, basculer } = useData();
  const s = suit(type, id);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={s ? 'Ne plus suivre' : 'Suivre'} hitSlop={6} onPress={() => basculer(type, id)} style={{ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16, backgroundColor: s ? c.soft : c.acc }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: s ? c.ink : '#fff' }}>{s ? 'Suivi ✓' : 'Suivre'}</Text>
    </Pressable>
  );
}

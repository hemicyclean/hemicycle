import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, Text, View } from 'react-native';
import { useData, type TypeProfil } from '@/data/store';
import { F, useTheme } from '@/theme';
import { Icon } from './ui';

/** Menu propre à chaque profil : cinq onglets au plus, les fonctions utiles en un geste. */
const MENUS: Record<TypeProfil | 'aucun', [string, string, string][]> = {
  depute: [['index', 'Mon espace', 'home'], ['actualites', 'Actualités', 'bolt'], ['activite', 'Mon activité', 'doc'], ['suivis', 'Mes suivis', 'mark'], ['agenda', 'Mon agenda', 'cal']],
  collaborateur: [['index', 'Mon espace', 'home'], ['actualites', 'Actualités', 'bolt'], ['mesdeputes', 'Mes députés', 'users'], ['suivis', 'Mes suivis', 'mark'], ['agenda', 'Agenda', 'cal']],
  citoyen: [['index', 'En ce moment', 'home'], ['actualites', 'Actualités', 'bolt'], ['comprendre', 'Comprendre', 'spark'], ['rechercher', 'Rechercher', 'search'], ['suivis', 'Mes suivis', 'mark']],
  aucun: [['index', 'En ce moment', 'home'], ['actualites', 'Actualités', 'bolt'], ['comprendre', 'Comprendre', 'spark'], ['rechercher', 'Rechercher', 'search'], ['suivis', 'Mes suivis', 'mark']],
};

export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const c = useTheme();
  const { profil } = useData();
  const menu = MENUS[profil?.type ?? 'aucun'];
  const actif = state.routes[state.index]?.name;
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8), paddingHorizontal: 4 }}>
      {menu.map(([nom, label, icon]) => {
        const r = state.routes.find((x) => x.name === nom);
        if (!r) return null;
        const on = actif === nom;
        return (
          <Pressable key={nom} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => navigateToTab(r.key)}
            style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 50, justifyContent: 'flex-end' }}>
            <View style={{ paddingHorizontal: 14, paddingVertical: 3, borderRadius: 14, backgroundColor: on ? c.accBg : 'transparent' }}>
              <Icon name={icon} size={23} color={on ? c.acc : c.mut} />
            </View>
            <Text numberOfLines={1} style={{ fontFamily: on ? F.ui8 : F.ui7, fontSize: 11, color: on ? c.acc : c.mut }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

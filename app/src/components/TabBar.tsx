import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, Text, View } from 'react-native';
import { F, useTheme } from '@/theme';
import { Icon } from './ui';

const TABS: Record<string, [string, string]> = {
  index: ['Accueil', 'home'], direct: ['Direct', 'bolt'], assistant: ['Assistant', 'spark'], suivis: ['Suivis', 'mark'], agenda: ['Agenda', 'cal'],
};

/** Barre d'onglets de la V1.0 : l'Assistant est un bouton rond au centre, il ne recouvre aucun contenu. */
export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8), paddingHorizontal: 4 }}>
      {state.routes.map((r, i) => {
        const [label, icon] = TABS[r.name] ?? [r.name, 'home'];
        const on = state.index === i;
        const center = r.name === 'assistant';
        return (
          <Pressable key={r.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => navigateToTab(r.key)}
            style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 50, justifyContent: 'flex-end' }}>
            {center ? (
              <View style={{ width: 52, height: 52, marginTop: -24, borderRadius: 26, backgroundColor: on ? c.acc : c.night, borderWidth: 4, borderColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="spark" size={24} color="#fff" width={2} />
              </View>
            ) : (
              <Icon name={icon} size={23} color={on ? c.acc : c.mut} />
            )}
            <Text style={{ fontFamily: on || center ? F.ui8 : F.ui7, fontSize: 11, color: center ? c.ink : on ? c.acc : c.mut }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

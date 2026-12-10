import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/data/store';
import { F, HEMI, useTheme } from '@/theme';
import { Logo } from './ui';

export const SLOGAN = 'La fabrique de la loi, décryptée';

/**
 * Écran d'ouverture : logo, nom et slogan pendant le chargement, puis fondu.
 * Sans profil enregistré, l'appli enchaîne sur le choix du profil.
 */
export function Ouverture() {
  const c = useTheme();
  const { profilCharge, profil } = useData();
  const chemin = usePathname();
  const opacite = useRef(new Animated.Value(1)).current;
  const monte = useRef(new Animated.Value(12)).current;
  const [visible, setVisible] = useState(true);
  const [delai, setDelai] = useState(false);

  useEffect(() => {
    Animated.timing(monte, { toValue: 0, duration: 500, useNativeDriver: true }).start();
    const t = setTimeout(() => setDelai(true), 1600);
    return () => clearTimeout(t);
  }, [monte]);
  useEffect(() => {
    if (!delai || !profilCharge) return;
    if (!profil && chemin === '/') router.replace('/profil?accueil=1');
    Animated.timing(opacite, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => setVisible(false));
  }, [delai, profilCharge, profil, chemin, opacite]);

  if (!visible) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, opacity: opacite, alignItems: 'center', justifyContent: 'center' }]}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', height: 6 }}>{HEMI.map((h) => <View key={h} style={{ flex: 1, backgroundColor: h }} />)}</View>
      <Animated.View style={{ alignItems: 'center', gap: 14, transform: [{ translateY: monte }] }}>
        <Logo size={120} />
        <Text style={{ fontFamily: F.serifX, fontSize: 44, color: c.ink, letterSpacing: -1 }}>Hémicycle</Text>
        <Text style={{ fontFamily: F.ui7, fontSize: 17, color: c.ink2, textAlign: 'center', paddingHorizontal: 30 }}>{SLOGAN}</Text>
      </Animated.View>
      <Text style={{ position: 'absolute', bottom: 48, fontFamily: F.ui6, fontSize: 12, color: c.mut }}>Données officielles de l’Assemblée nationale</Text>
    </Animated.View>
  );
}

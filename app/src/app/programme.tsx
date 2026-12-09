import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { go } from '@/components/items';
import { maintenantParis } from '@/data/direct';
import { useProgramme } from '@/data/programme';
import { useData, versDate } from '@/data/store';
import { F } from '@/theme';

const NUIT = '#14213D';
const blanc = '#fff';

/** Programme du jour en diapositives, à faire défiler horizontalement. */
export default function Programme() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { profil } = useData();
  const { diapos, marquerVu, changement } = useProgramme();
  const [i, setI] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const total = diapos.length + 2;
  useEffect(() => { marquerVu(); }, [marquerVu]);
  const aller = (k: number) => { const j = Math.max(0, Math.min(total - 1, k)); setI(j); ref.current?.scrollTo({ x: j * width, animated: true }); };
  const jour = versDate(maintenantParis().date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const Page = ({ children }: { children: React.ReactNode }) => <View style={{ width, paddingHorizontal: 24, paddingTop: 30, gap: 16 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: NUIT, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }}>
      <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 14 }}>
        {Array.from({ length: total }, (_, k) => <View key={k} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: k <= i ? blanc : '#ffffff40' }} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 10 }}>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: '#C9D1E6', letterSpacing: 0.8, textTransform: 'uppercase' }}>Mon programme</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={12} onPress={fermer}><Text style={{ fontFamily: F.ui8, fontSize: 26, color: blanc }}>×</Text></Pressable>
      </View>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))} style={{ flex: 1 }}>
        <Page>
          <Text style={{ fontFamily: F.ui7, fontSize: 16, color: '#C9D1E6', textTransform: 'capitalize' }}>{jour}</Text>
          <Text style={{ fontFamily: F.serifX, fontSize: 38, lineHeight: 42, color: blanc }}>{diapos.length ? `${diapos.length} rendez-vous à l’Assemblée` : 'Rien d’annoncé aujourd’hui'}</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 16, lineHeight: 23, color: '#E3E7F2' }}>
            {profil?.type === 'depute' ? 'Vos commissions, la séance et les textes que vous suivez.' : profil?.type === 'collaborateur' ? 'L’activité publique de vos députés et vos suivis.' : 'Les temps forts de la journée et ce que vous suivez.'}
          </Text>
          {changement ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#FFB74D' }}>Le programme a changé depuis votre dernière consultation.</Text> : null}
          <Text style={{ fontFamily: F.ui6, fontSize: 13, lineHeight: 18, color: '#8C96B4' }}>Établi à partir de l’agenda public officiel. Vos rendez-vous personnels ne sont pas connus d’Hémicycle et n’y figurent pas.</Text>
        </Page>
        {diapos.map((d) => (
          <Page key={d.cle}>
            <Text style={{ fontFamily: F.serifX, fontSize: 56, color: blanc }}>{d.heure}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: d.couleur }} />
              <Text style={{ fontFamily: F.ui8, fontSize: 15, color: blanc }}>{d.titre}</Text>
            </View>
            <Text style={{ fontFamily: F.ui8, fontSize: 12, color: '#FFB74D', letterSpacing: 0.8, textTransform: 'uppercase' }}>{d.pourquoi}</Text>
            <Text style={{ fontFamily: F.serif, fontSize: 22, lineHeight: 28, color: blanc }} numberOfLines={6}>{d.objet}</Text>
            {d.explication ? (
              <View style={{ backgroundColor: '#ffffff14', borderRadius: 14, padding: 14, gap: 4 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 12, color: '#8FB3FF', letterSpacing: 0.6 }}>EN CLAIR</Text>
                <Text style={{ fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: '#E3E7F2' }}>{d.explication}</Text>
              </View>
            ) : null}
            <Pressable accessibilityRole="button" onPress={() => go(d.lien)} style={{ alignSelf: 'flex-start', backgroundColor: blanc, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 15, color: NUIT }}>Voir la fiche →</Text>
            </Pressable>
          </Page>
        ))}
        <Page>
          <Text style={{ fontFamily: F.serifX, fontSize: 32, lineHeight: 36, color: blanc }}>C’est tout pour aujourd’hui.</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 16, lineHeight: 23, color: '#E3E7F2' }}>Le programme se met à jour si l’ordre du jour change. Pour l’adapter, suivez des commissions, des textes ou des députés.</Text>
          <View style={{ gap: 10 }}>
            {[['Agenda complet', '/agenda'], ['Mes suivis', '/suivis'], ['Mon profil', '/profil']].map(([l, h]) => (
              <Pressable key={h} accessibilityRole="link" onPress={() => go(h)} style={{ borderWidth: 1, borderColor: '#ffffff55', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11, alignSelf: 'flex-start' }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 15, color: blanc }}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ fontFamily: F.ui6, fontSize: 13, lineHeight: 18, color: '#8C96B4' }}>La notification de 7 h arrivera avec la version installable de l’application.</Text>
        </Page>
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Précédent" onPress={() => aller(i - 1)} hitSlop={10} disabled={i === 0}><Text style={{ fontFamily: F.ui8, fontSize: 15, color: i === 0 ? '#ffffff40' : blanc }}>‹ Précédent</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Suivant" onPress={() => (i === total - 1 ? fermer() : aller(i + 1))} hitSlop={10}><Text style={{ fontFamily: F.ui8, fontSize: 15, color: blanc }}>{i === total - 1 ? 'Fermer' : 'Suivant ›'}</Text></Pressable>
      </View>
    </View>
  );
}

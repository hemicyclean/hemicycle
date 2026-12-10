import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DirectProvider } from '@/data/direct';
import { Ouverture } from '@/components/Ouverture';
import { DataProvider } from '@/data/store';
import { useTheme } from '@/theme';

/* Seules les graisses utilisées sont chargées, pour garder l'appli légère. */
const FONTS = {
  InterTight_500Medium: require('@expo-google-fonts/inter-tight/500Medium/InterTight_500Medium.ttf'),
  InterTight_600SemiBold: require('@expo-google-fonts/inter-tight/600SemiBold/InterTight_600SemiBold.ttf'),
  InterTight_700Bold: require('@expo-google-fonts/inter-tight/700Bold/InterTight_700Bold.ttf'),
  InterTight_800ExtraBold: require('@expo-google-fonts/inter-tight/800ExtraBold/InterTight_800ExtraBold.ttf'),
  Newsreader_700Bold: require('@expo-google-fonts/newsreader/700Bold/Newsreader_700Bold.ttf'),
  Newsreader_800ExtraBold: require('@expo-google-fonts/newsreader/800ExtraBold/Newsreader_800ExtraBold.ttf'),
};

export default function RootLayout() {
  const [loaded] = useFonts(FONTS);
  const c = useTheme();
  if (!loaded) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}><ActivityIndicator color={c.acc} /></View>;
  }
  return (
    <SafeAreaProvider>
      <DataProvider>
        <DirectProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
          <Ouverture />
        </DirectProvider>
      </DataProvider>
    </SafeAreaProvider>
  );
}

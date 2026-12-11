import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/TabBar';

/** Tous les onglets existent ; la barre n'affiche que ceux du profil (voir TabBar). */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <TabBar {...p} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="actualites" />
      <Tabs.Screen name="direct" />
      <Tabs.Screen name="activite" />
      <Tabs.Screen name="mesdeputes" />
      <Tabs.Screen name="comprendre" />
      <Tabs.Screen name="rechercher" />
      <Tabs.Screen name="suivis" />
      <Tabs.Screen name="agenda" />
      <Tabs.Screen name="assistant" />
    </Tabs>
  );
}

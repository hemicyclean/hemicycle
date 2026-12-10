import { Redirect, useLocalSearchParams } from 'expo-router';

/** Ancienne adresse de la page de niche : la journée complète la remplace. */
export default function Niche() {
  const { date } = useLocalSearchParams<{ date: string }>();
  return <Redirect href={`/journee/${date}`} />;
}

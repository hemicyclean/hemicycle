import { Redirect } from 'expo-router';

/** Toute adresse inconnue ramène à l'accueil : jamais d'impasse. */
export default function NotFound() {
  return <Redirect href="/" />;
}

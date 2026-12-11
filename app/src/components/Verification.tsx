import { Text, View } from 'react-native';
import { useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';

interface Controle { verifieLe: string; sources: { donneesOuvertes: string | null; activite: string | null; eliasse: string | null }; anomalies: { niveau: string; message: string }[] }
const heure = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : 'non disponible');

/** Date de la dernière vérification automatique des données, et ce qui n'a pas pu être vérifié. */
export function Verification({ compact }: { compact?: boolean }) {
  const c = useTheme();
  const { donnees: k } = useFichier<Controle>('controle.json');
  if (!k) return null;
  const sourceKo = k.anomalies.filter((a) => a.niveau === 'source');
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>{`✓ Vérifié le ${heure(k.verifieLe)} à partir des sources officielles`}</Text>
      {!compact ? <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>{`Données ouvertes : ${heure(k.sources.donneesOuvertes)} · Amendements : ${heure(k.sources.activite)} · Direct (eLiasse) : ${heure(k.sources.eliasse)}`}</Text> : null}
      {sourceKo.map((a) => <Text key={a.message} style={{ fontFamily: F.ui6, fontSize: 12, color: c.warn }}>{a.message}</Text>)}
    </View>
  );
}

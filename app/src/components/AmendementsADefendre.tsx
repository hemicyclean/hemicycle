import { Pressable, Text, View } from 'react-native';
import { enSommeil, ETATS_AMDT, TERMINE, useAmendements } from '@/data/activite';
import { F, lisible, useTheme } from '@/theme';
import { Card, Kicker, T3 } from './ui';

/** « Amendements à défendre » : ce qui reste à jouer, avec la prochaine échéance connue. */
export function AmendementsADefendre({ id, ouvrir }: { id: string; ouvrir: (q: string) => void }) {
  const c = useTheme();
  const { lignes, titres } = useAmendements(id);
  const a = lignes.filter((l) => l.role === 'A' && !enSommeil(l));
  const revenus = lignes.filter((l) => l.role === 'A' && l.raison === 'reinscrit').length;
  if (!a.length) return null;
  const avenir = a.filter((l) => l.etat === 'aExaminer').sort((x, y) => (x.dateEtat < y.dateEtat ? -1 : 1));
  const prochain = avenir[0];
  const blocs: [string, number, string, string, string][] = [
    ['Prochainement examinés', avenir.length, ETATS_AMDT.aExaminer[2], 'avenir', (revenus ? `Dont ${revenus} sur un texte revenu à l’ordre du jour. ` : '') + (prochain ? `Prochaine échéance : ${new Date(prochain.dateEtat + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}${prochain.heure ? ` à ${prochain.heure}` : ''}${titres[prochain.dossier] ? ` · ${titres[prochain.dossier]}` : ''}` : 'Aucun examen programmé à l’ordre du jour publié.')],
    ['Déposés, pas encore programmés', a.filter((l) => l.etat === 'depose').length, ETATS_AMDT.depose[2], 'depose', 'Le texte n’est pas encore inscrit à l’ordre du jour.'],
    ['Sort incertain', a.filter((l) => l.etat === 'nonConfirme').length, ETATS_AMDT.nonConfirme[2], 'incertain', 'L’examen semble terminé mais aucun sort officiel n’est publié.'],
    ['Examen terminé', a.filter((l) => TERMINE.includes(l.etat)).length, '#5D6D7E', 'termine', 'Adoptés, rejetés, retirés, tombés, non soutenus, irrecevables ou non examinés (hors amendements en sommeil).'],
  ];
  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <Kicker>Amendements à défendre</Kicker>
      {blocs.map(([nom, n, col, g, detail]) => (
        <Pressable key={g} accessibilityRole="button" disabled={!n || g === 'termine'} onPress={() => ouvrir(`vue=amendements&role=A&groupe=${g}`)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Text style={{ fontFamily: F.serif, fontSize: 24, color: lisible(col, c), minWidth: 44 }}>{n}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{nom}</Text>
            <T3>{detail}</T3>
          </View>
        </Pressable>
      ))}
    </Card>
  );
}

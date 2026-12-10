import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { BoutonEnClair } from '@/components/comprendre';
import { Empty, go } from '@/components/items';
import { Card, Kicker, Pill, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { maintenantParis, useDirect } from '@/data/direct';
import { formatJour, normaliser, useData, versDate } from '@/data/store';
import { F, useTheme } from '@/theme';

/** Journée réservée (« niche ») : le groupe bénéficiaire et tous les textes inscrits ce jour-là. */
export default function Niche() {
  const c = useTheme();
  const { date } = useLocalSearchParams<{ date: string }>();
  const { data } = useData();
  const direct = useDirect();
  const n = maintenantParis();
  const seances = data.agenda.filter((e) => e.organe === 'seance' && e.date === date && e.etat !== 'annulee');
  const s = seances.find((e) => e.reserveA);
  if (!s) return <Screen back><Empty>Aucune journée réservée ce jour-là.</Empty></Screen>;
  const groupe = data.groupes.find((g) => g.nom === s.reserveA);
  const textes = s.textesJour?.length ? s.textesJour : [...new Set(seances.flatMap((e) => e.textes ?? []))].map((id) => ({ id, titre: data.textes.find((t) => t.id === id)?.titre ?? '' }));
  const enCours = direct.seance && date === n.date ? normaliser(direct.seance.texteLibelle) : '';
  const estEnCours = (t: { id: string; titre: string }) => !!enCours && (direct.seance?.dossier === t.id || normaliser(t.titre).includes(enCours.slice(0, 40)));
  const idx = textes.findIndex(estEnCours);
  return (
    <Screen back>
      <Section gap={8}>
        <Kicker color={groupe?.couleur}>{`Journée réservée · ${formatJour(date, n.date)}`}</Kicker>
        <Title size={26}>{`Niche du groupe ${String(s.reserveA).replace(/^groupe /i, '')}`}</Title>
        <T2>{`Une fois par mois, un groupe d’opposition ou minoritaire choisit l’ordre du jour d’une séance. ${textes.length} texte${textes.length > 1 ? 's sont inscrits' : ' est inscrit'} : ils sont examinés dans l’ordre et la discussion s’arrête à minuit, même si tous n’ont pas été examinés.`}</T2>
        <View style={{ flexDirection: 'row' }}><BoutonEnClair cle="journee-reservee" libelle="journée réservée" /></View>
      </Section>
      <Section>
        <Card>
          {textes.map((t, i) => {
            const fiche = data.textes.find((x) => x.id === t.id);
            const statut = idx >= 0 ? (i < idx ? ['Examen passé', c.mut] : i === idx ? ['En discussion', c.live] : ['À venir', c.acc]) : date < n.date ? ['Inscrit', c.mut] : ['Inscrit', c.acc];
            return (
              <Pressable key={t.id} accessibilityRole="link" onPress={() => (fiche ? go(`/texte/${fiche.id}`) : WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}`))}
                style={{ flexDirection: 'row', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2, backgroundColor: i === idx ? c.soft : undefined }}>
                <Text style={{ fontFamily: F.serif, fontSize: 22, color: groupe?.couleur ?? c.acc, width: 24 }}>{i + 1}</Text>
                <View style={{ flex: 1, gap: 5 }}>
                  <T1 style={{ fontSize: 15 }}>{t.titre || 'Texte'}</T1>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {i === idx ? <Pill tone="live">En discussion</Pill> : <Text style={{ fontFamily: F.ui7, fontSize: 12, color: statut[1] }}>{statut[0]}</Text>}
                    <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>{fiche ? 'Fiche du texte →' : 'Dossier officiel →'}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </Card>
        {idx < 0 && date === n.date ? <T3>L’ordre de passage suit l’ordre du jour ; le texte en cours apparaît dès que la séance l’aborde.</T3> : null}
      </Section>
      <Section>
        {seances.map((e) => <Pressable key={e.uid} onPress={() => go(`/reunion/${e.uid}`)}><T1 style={{ color: c.acc, fontSize: 15 }}>{`Séance de ${e.heure} →`}</T1></Pressable>)}
        {s.reserveDeduite ? <T3>Le groupe bénéficiaire est déduit des auteurs et rapporteurs des textes inscrits : l’ordre du jour publié en open data ne le précise pas.</T3> : null}
        <T3>{`Source : ordre du jour de la séance du ${versDate(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, Assemblée nationale.`}</T3>
      </Section>
    </Screen>
  );
}

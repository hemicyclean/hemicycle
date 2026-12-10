import * as WebBrowser from 'expo-web-browser';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { Empty } from '@/components/items';
import { Card, Kicker, Pill, Screen, Section, T2, T3, Title } from '@/components/ui';
import { ISSUES, LEGISLATURES, type IndexDossiers } from '@/data/moteur';
import { dateLongue, useData, useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';

/** Fiche d'un dossier législatif tiré des archives (ou de la législature en cours, hors des textes suivis au jour le jour). */
export default function FicheDossier() {
  const c = useTheme();
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const { data } = useData();
  const { donnees, chargement } = useFichier<IndexDossiers>('@index/dossiers.json');
  const acteurs = useFichier<Record<string, string>>('@index/acteurs.json').donnees;
  if (data.textes.some((t) => t.id === uid)) return <Redirect href={`/texte/${uid}` as Href} />;
  if (chargement) return <Screen back><ActivityIndicator /></Screen>;
  const l = donnees?.lignes.find((x) => x[1] === uid);
  if (!l) return <Screen back><Empty>Dossier introuvable dans l’index des archives.</Empty></Screen>;
  const [leg, , titre, procedure, depot, etat, dateEtat, loi, , auteur, senat, legifrance] = l;
  const iss = ISSUES[etat] ?? ISSUES.depose;
  const nomAuteur = data.deputes.find((d) => d.id === auteur)?.nom ?? acteurs?.[auteur];
  const lien = (titreL: string, url: string) => (
    <Pressable key={url} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(url)} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.line2 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.acc }}>{`${titreL} →`}</Text>
    </Pressable>
  );
  return (
    <Screen back>
      <Section gap={8}>
        <Kicker>{`${procedure || 'Dossier législatif'} · ${LEGISLATURES[leg]?.nom ?? ''}`}</Kicker>
        <Title size={24}>{titre}</Title>
        <Pill tone={iss.tone}>{iss.libelle}</Pill>
      </Section>
      <Card style={{ padding: 16, gap: 8 }}>
        {depot ? <T2>{`Déposé le ${dateLongue(depot)}${nomAuteur ? ` par ${nomAuteur}` : ''}.`}</T2> : null}
        {etat === 'promulgue' ? <T2>{`${loi || 'Loi promulguée'}, promulguée le ${dateLongue(dateEtat)}.`}</T2>
          : dateEtat && etat !== 'depose' ? <T2>{`${iss.libelle} le ${dateLongue(dateEtat)} (dernier acte connu).`}</T2> : null}
        {etat === 'depose' || etat === 'commission' ? <T3>{leg < 17 ? 'Aucun vote en séance n’est enregistré pour ce texte pendant cette législature.' : 'Ce texte n’a pas encore été examiné en séance publique.'}</T3> : null}
        <T3>Issue établie d’après les actes officiels du dossier publiés par l’Assemblée nationale.</T3>
      </Card>
      <Card style={{ paddingHorizontal: 16 }}>
        {lien('Dossier sur le site de l’Assemblée', `https://www.assemblee-nationale.fr/dyn/${leg}/dossiers/${uid}`)}
        {senat ? lien('Dossier sur le site du Sénat', senat) : null}
        {legifrance ? lien('Texte de la loi sur Légifrance', legifrance) : null}
      </Card>
    </Screen>
  );
}

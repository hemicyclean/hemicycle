import * as WebBrowser from 'expo-web-browser';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Empty } from '@/components/items';
import { Card, Kicker, Pill, Screen, Section, T2, T3, Title } from '@/components/ui';
import { ISSUES, LEGISLATURES, type IndexDossiers } from '@/data/moteur';
import { dateLongue, normaliser, useData, useFichier } from '@/data/store';
import { go } from '@/components/items';
import { F, useTheme } from '@/theme';

interface FichierScrutins { colonnes: string[]; lignes: (string | number | unknown)[][] }
const NATURE: Record<string, string> = { ensemble: 'Vote sur l’ensemble du texte', article: 'Vote sur un article', amendement: 'Vote sur un amendement', motion: 'Vote sur une motion', censure: 'Motion de censure' };

/** Les votes enregistrés sur un texte : transparence sur qui a voté quoi, quand un scrutin public existe. */
function VotesDossier({ leg, uid, titre, etat }: { leg: number; uid: string; titre: string; etat: string }) {
  const c = useTheme();
  const f = useFichier<FichierScrutins>(leg === 17 ? 'scrutins.json' : `@index/${leg}/scrutins.json`);
  if (f.chargement) return <Card style={{ padding: 16 }}><T3>Recherche des votes…</T3></Card>;
  const k = Object.fromEntries((f.donnees?.colonnes ?? []).map((x, i) => [x, i]));
  const nn = (x: string) => normaliser(x).replace(/[^a-z0-9]+/g, ' ').trim();
  const nt = nn(titre);
  const votes = (f.donnees?.lignes ?? []).filter((l) => l[k.dossier] === uid || (String(l[k.titreDossier] ?? '') && nn(String(l[k.titreDossier])) === nt))
    .map((l) => ({ numero: Number(l[k.numero]), date: String(l[k.date]), objet: String(l[k.objet]), resultat: String(l[k.resultat]), pour: Number(l[k.pour]), contre: Number(l[k.contre]), abst: Number(l[k.abstention]), categorie: String(l[k.categorie] ?? 'autre') }))
    .sort((a, b) => (a.categorie === 'ensemble' ? -1 : 0) - (b.categorie === 'ensemble' ? -1 : 0) || (a.date < b.date ? 1 : -1));
  const lienVote = (n: number) => (leg === 17 ? `/scrutin/${n}` : `/archives/scrutin/${leg}/${n}`);
  const vu = etat === 'depose' || etat === 'commission';
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 20, color: c.ink }}>Les votes</Text>
      {votes.length ? (
        <Card>
          {votes.slice(0, 8).map((v, i) => (
            <Pressable key={v.numero} accessibilityRole="link" onPress={() => go(lienVote(v.numero))} style={{ padding: 14, gap: 4, borderBottomWidth: i === Math.min(8, votes.length) - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
              <Kicker color={v.categorie === 'ensemble' ? c.acc : undefined}>{`${NATURE[v.categorie] ?? 'Scrutin public'} · ${dateLongue(v.date)}`}</Kicker>
              <T2 numberOfLines={v.categorie === 'ensemble' ? 3 : 2}>{v.objet.charAt(0).toUpperCase() + v.objet.slice(1)}</T2>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: /adopt/i.test(v.resultat) ? c.ok : c.live }}>{`${v.resultat} · ${v.pour} pour, ${v.contre} contre, ${v.abst} abstention${v.abst > 1 ? 's' : ''}`}</Text>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Qui a voté quoi →</Text>
            </Pressable>
          ))}
        </Card>
      ) : (
        <Card style={{ padding: 16 }}>
          <T2>{vu ? 'Ce texte n’a pas été voté en séance publique.' : 'Aucun scrutin public n’est enregistré pour ce texte à l’Assemblée.'}</T2>
          {vu ? null : <T3 style={{ marginTop: 6 }}>Quand l’Assemblée vote à main levée, aucune liste nominative n’est établie : il n’est alors pas possible de savoir qui a voté quoi. Seuls les scrutins publics, demandés par un groupe ou le Gouvernement, enregistrent le vote de chaque député.</T3>}
        </Card>
      )}
      {votes.length > 8 ? <T3>{`${votes.length} scrutins publics au total sur ce texte.`}</T3> : null}
    </View>
  );
}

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
      <VotesDossier leg={leg} uid={uid} titre={titre} etat={etat} />
      <Card style={{ paddingHorizontal: 16 }}>
        {lien('Dossier sur le site de l’Assemblée', `https://www.assemblee-nationale.fr/dyn/${leg}/dossiers/${uid}`)}
        {senat ? lien('Dossier sur le site du Sénat', senat) : null}
        {legifrance ? lien('Texte de la loi sur Légifrance', legifrance) : null}
      </Card>
    </Screen>
  );
}

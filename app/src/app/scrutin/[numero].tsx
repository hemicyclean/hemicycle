import * as WebBrowser from 'expo-web-browser';
import { useSeuilCensure } from '@/data/useSeuil';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { BoutonEnClair } from '@/components/comprendre';
import { BarreVotes, Hemicycle, LIBELLES_VOTE, type CleVote } from '@/components/Hemicycle';
import { Empty, go, TexteRow } from '@/components/items';
import { Card, H2, Kicker, Pill, Screen, Section, Stat, T1, T2, T3, Title } from '@/components/ui';
import { dateLongue, useData, useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';
import { NATURES, type DetailScrutin } from '@/data/scrutins';
import { useDetailLive } from '@/data/scrutinsLive';
import { HemicycleReel, votesDepuisDetail } from '@/components/HemicycleReel';

/** Résultats d'un scrutin public : chiffres clés, hémicycle, vue par groupe avec les députés. */
export default function FicheScrutin() {
  const c = useTheme();
  const { numero } = useLocalSearchParams<{ numero: string }>();
  const { data } = useData();
  const f = useFichier<DetailScrutin>(`scrutins/${numero}.json`);
  // Pas encore dans les données d'Hémicycle (vote de quelques minutes) : lu sur la page officielle.
  const live = useDetailLive(Number(numero), !f.chargement && !f.donnees);
  const s = f.donnees ?? live.detail;
  const chargement = f.chargement || live.chargement;
  const erreur = !s ? f.erreur : null;
  const [groupe, setGroupe] = useState<string | null>(null);
  const [vote, setVote] = useState<'pours' | 'contres' | 'abstentions' | null>(null);
  const seuil = useSeuilCensure();
  const nbDeputes = data.deputes.length;
  if (chargement) return <Screen back><ActivityIndicator /></Screen>;
  if (!s || erreur) return (
    <Screen back>
      <Empty>Le détail de ce scrutin n’est pas encore publié dans Hémicycle (seuls les 600 derniers scrutins et les votes sur l’ensemble des textes le sont).</Empty>
      <Pressable onPress={() => WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/scrutins/${numero}`)}><Text style={{ fontFamily: F.ui8, color: c.acc }}>Voir le scrutin officiel →</Text></Pressable>
    </Screen>
  );

  const [nature, explication] = NATURES[s.categorie] ?? NATURES.autre;
  const t = data.textes.find((x) => x.id === s.dossier);
  const groupes = s.groupes.map((g) => {
    const info = data.groupes.find((x) => x.id === g.groupe);
    return { id: g.groupe, abrege: info?.abrege || info?.nom || g.groupe, nom: info?.nom ?? g.groupe, couleur: info?.couleur ?? '#999', sieges: g.membres || g.pour + g.contre + g.abstention + g.nonVotants, votes: { pour: g.pour, contre: g.contre, abstention: g.abstention, nonVotant: g.nonVotants }, brut: g };
  });
  const sel = groupes.find((g) => g.id === groupe);
  const adopte = s.resultat === 'Adopté';
  const nom = (id: string) => data.deputes.find((d) => d.id === id)?.nom ?? id;
  const aPlaces = data.deputes.filter((d) => d.place).length > 500;

  return (
    <Screen back>
      <Section gap={6}>
        <Kicker>{`${nature} · ${dateLongue(s.date)}`}</Kicker>
        <Title size={24}>{s.objet.charAt(0).toUpperCase() + s.objet.slice(1)}</Title>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Pill tone={adopte ? 'done' : 'contre'}>{s.categorie === 'censure' ? (adopte ? 'Censure adoptée' : 'Censure rejetée') : adopte ? 'Adopté' : 'Rejeté'}</Pill>
          <T3>{`Scrutin public n° ${s.numero}${!f.donnees ? ' · lu en direct sur le site de l’Assemblée' : ''}`}</T3>
        </View>
        <T2>{explication}</T2>
      </Section>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([['pours', s.pour, 'Pour', '#1E8449'], ['contres', s.contre, 'Contre', '#C0392B'], ['abstentions', s.abstention, 'Abstentions', '#B7950B']] as const).map(([k, n, l, col]) => (
          <View key={k} style={{ flex: 1, borderRadius: 18, borderWidth: vote === k ? 2 : 0, borderColor: col }}>
            <Stat value={String(n)} label={`${l} ${vote === k ? '▲' : '▼'}`} color={col} onPress={n ? () => setVote(vote === k ? null : k) : undefined} />
          </View>
        ))}
      </View>
      {vote ? (
        <Card style={{ padding: 14, gap: 12 }}>
          <Kicker>{`${vote === 'pours' ? 'Ont voté pour' : vote === 'contres' ? 'Ont voté contre' : 'Se sont abstenus'} · ${groupes.reduce((a, g) => a + g.brut[vote].length, 0)} députés`}</Kicker>
          {groupes.filter((g) => g.brut[vote].length).sort((a, b) => b.brut[vote].length - a.brut[vote].length).map((g) => (
            <View key={g.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: g.couleur }} />
                <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{`${g.nom} · ${g.brut[vote].length}`}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[...g.brut[vote]].sort((a, b) => nom(a).localeCompare(nom(b), 'fr')).map((id) => (
                  <Pressable key={id} accessibilityRole="link" onPress={() => go(`/depute/${id}`)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: c.bg, borderWidth: 1, borderColor: c.line }}>
                    <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.acc }}>{nom(id)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
          <T3>Délégations de vote comprises. Touchez un nom pour ouvrir la fiche du député.</T3>
        </Card>
      ) : <T3>Touchez « Pour », « Contre » ou « Abstentions » pour voir la liste des députés.</T3>}
      <T3>{s.categorie === 'censure' ? `Majorité requise : ${s.requis || seuil} voix (majorité absolue des membres de l’Assemblée${s.requis ? ', chiffre officiel du scrutin' : `, soit ${nbDeputes} députés en exercice`}).` : `${s.votants} votants, ${s.exprimes} suffrages exprimés ; majorité requise : ${s.requis}. Les abstentions ne comptent pas dans les suffrages exprimés.`}</T3>

      <Section>
        <H2>Qui a voté quoi</H2>
        <Card style={{ padding: 12 }}>
          <HemicycleReel nominatifs={votesDepuisDetail(s)} selection={groupe} date={s.date} />
          <Hemicycle groupes={groupes} onGroupe={(id) => setGroupe(groupe === id ? null : id)} selection={groupe} legendeSeule={aPlaces} />
        </Card>
        <T3>{aPlaces ? 'Chaque point est un siège de l’hémicycle, à sa place réelle, coloré selon le vote du député qui l’occupe : vert pour, rouge contre, jaune abstention, gris non-votant, clair n’a pas voté. Touchez un groupe pour le mettre en évidence.' : 'Chaque point est un député, coloré selon son vote : vert pour, rouge contre, jaune abstention, gris non-votant, clair n’a pas voté. Schéma par groupe : les places réelles ne sont pas encore disponibles pour ce scrutin. Touchez un groupe pour le détail.'}</T3>
      </Section>

      {sel ? (
        <Section>
          <H2>{sel.nom}</H2>
          <BarreVotes votes={sel.votes} total={sel.sieges} />
          <T2>{`Position majoritaire du groupe : ${sel.brut.position || 'non indiquée'}.`}{(() => { const v = [sel.brut.pour, sel.brut.contre, sel.brut.abstention].sort((a, b) => b - a); return v[1] > 0 && v[1] >= 0.1 * (v[0] + v[1]) ? ' Le groupe s’est divisé sur ce vote.' : ''; })()}</T2>
          {(['pours', 'contres', 'abstentions', 'nonVotantsListe'] as const).map((k) => {
            const ids = sel.brut[k]; if (!ids.length) return null;
            const cle: CleVote = k === 'pours' ? 'pour' : k === 'contres' ? 'contre' : k === 'abstentions' ? 'abstention' : 'nonVotant';
            return (
              <View key={k} style={{ gap: 6 }}>
                <Kicker>{`${LIBELLES_VOTE[cle]} (${ids.length})`}</Kicker>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {ids.map((id) => (
                    <Pressable key={id} accessibilityRole="link" onPress={() => go(`/depute/${id}`)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: c.card, borderWidth: 1, borderColor: c.line }}>
                      <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.acc }}>{nom(id)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })}
          <T3>Arguments et déclarations officielles des groupes : pas encore collectés automatiquement ; seuls les votes constatés sont présentés.</T3>
        </Section>
      ) : null}

      {t ? (
        <Section>
          <H2>Le texte</H2>
          <Card><TexteRow t={t} last /></Card>
        </Section>
      ) : s.titreDossier ? <T2>{`Texte : ${s.titreDossier}`}</T2> : null}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <BoutonEnClair cle={s.categorie === 'censure' ? 'motion-censure' : s.categorie === 'amendement' ? 'amendement' : s.categorie === 'motion' ? 'motion-rejet' : 'scrutin-public'} />
      </View>
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(s.url)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Scrutin officiel sur assemblee-nationale.fr →</Text></Pressable>
      {s.demandeur ? <T3>{`Scrutin demandé par : ${s.demandeur}`}</T3> : null}
      <T3>Source : Assemblée nationale, résultats officiels des scrutins publics.</T3>
    </Screen>
  );
}

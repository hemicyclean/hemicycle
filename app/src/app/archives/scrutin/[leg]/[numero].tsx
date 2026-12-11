import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Empty, go } from '@/components/items';
import { Card, Chip, H2, Kicker, Pill, Screen, Section, Stat, T1, T2, T3, Title } from '@/components/ui';
import { LEGISLATURES, type IndexScrutins } from '@/data/moteur';
import { dateLongue, useFichier } from '@/data/store';
import { HemicycleReel, votesDepuisArchive } from '@/components/HemicycleReel';
import { F, useTheme } from '@/theme';

const POS: Record<string, string> = { P: 'Pour', C: 'Contre', A: 'Abstention', N: 'Non-votant' };

/** Scrutin public d'une législature passée : chiffres, position de chaque groupe, votes nominatifs. */
export default function ScrutinArchive() {
  const c = useTheme();
  const { leg, numero } = useLocalSearchParams<{ leg: string; numero: string }>();
  const L = Number(leg); const n = Number(numero);
  const f = useFichier<IndexScrutins>(`@index/${L}/scrutins.json`);
  const det = useFichier<Record<string, Record<string, string[]>>>(`@index/${L}/detail/${n}.json`).donnees;
  const acteurs = useFichier<Record<string, string>>('@index/acteurs.json').donnees;
  const organes = useFichier<Record<string, [string, string]>>('@index/organes.json').donnees;
  const [pos, setPos] = useState('C');
  if (f.chargement) return <Screen back><ActivityIndicator /></Screen>;
  const l = f.donnees?.lignes.find((x) => x[1] === n);
  if (!l) return <Screen back><Empty>Scrutin introuvable dans les archives.</Empty></Screen>;
  const [, , date, objet, type, resultat, pour, contre, abst, dossier, titreDossier, demandeur, categorie, groupes = []] = l;
  const nomG = (po: string) => organes?.[po]?.[1] || organes?.[po]?.[0] || po;
  const noms = det ? Object.entries(det).flatMap(([po, d]) => (d[pos] ?? []).map((id) => ({ nom: acteurs?.[`PA${id}`] ?? `PA${id}`, groupe: organes?.[po]?.[0] || nomG(po) }))).sort((a, b) => a.nom.localeCompare(b.nom)) : [];
  return (
    <Screen back>
      <Section gap={8}>
        <Kicker>{`${type || 'Scrutin public'} n° ${n} · ${LEGISLATURES[L]?.nom ?? ''} · ${dateLongue(date)}`}</Kicker>
        <Title size={22}>{objet.charAt(0).toUpperCase() + objet.slice(1)}</Title>
        <Pill tone={/adopt/i.test(resultat) ? 'done' : 'rejet'}>{resultat}</Pill>
        {categorie === 'amendement' ? <T3>Vote sur un amendement, pas sur le texte entier.</T3> : categorie === 'article' ? <T3>Vote sur un article, pas sur le texte entier.</T3> : categorie === 'ensemble' ? <T3>Vote sur l’ensemble du texte.</T3> : null}
        {demandeur ? <T3>{`Scrutin demandé par : ${demandeur}`}</T3> : null}
      </Section>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat value={pour} label="pour" color={c.ok} onPress={() => setPos('P')} /><Stat value={contre} label="contre" color={c.live} onPress={() => setPos('C')} /><Stat value={abst} label="abstention" color={c.warn} onPress={() => setPos('A')} />
      </View>
      {dossier ? <Pressable accessibilityRole="link" onPress={() => go(`/dossier/${dossier}`)}><Card style={{ padding: 14, gap: 4 }}><Kicker>Texte concerné</Kicker><T1>{titreDossier}</T1></Card></Pressable> : null}
      {groupes.length ? (
        <Section>
          <H2>Position des groupes</H2>
          <Card>
            {groupes.map(([po, p, gp, gc, ga, m], i) => (
              <View key={po} style={{ padding: 12, gap: 2, borderBottomWidth: i < groupes.length - 1 ? 1 : 0, borderBottomColor: c.line2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T1 style={{ flex: 1, fontSize: 15 }}>{nomG(po)}</T1>
                  <Pill tone={p === 'P' ? 'done' : p === 'C' ? 'rejet' : 'neutral'}>{POS[p] ?? p}</Pill>
                </View>
                <T3>{`${gp} pour · ${gc} contre · ${ga} abstention · ${m} membres`}</T3>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}
      {det ? (
        <Card style={{ padding: 12 }}>
          <HemicycleReel leg={L} nominatifs={votesDepuisArchive(det)} date={date} />
        </Card>
      ) : null}
      {det ? (
        <Section>
          <H2>Qui a voté quoi</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {['P', 'C', 'A'].map((k) => <Chip key={k} selected={pos === k} onPress={() => setPos(k)}>{POS[k]}</Chip>)}
          </View>
          <Card>
            {noms.length ? noms.map((x, i) => (
              <View key={`${x.nom}${i}`} style={{ paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: i < noms.length - 1 ? 1 : 0, borderBottomColor: c.line2 }}>
                <Text style={{ fontFamily: F.ui7, fontSize: 15, color: c.ink }}>{x.nom}</Text><T3>{x.groupe}</T3>
              </View>
            )) : <View style={{ padding: 14 }}><T2>Personne.</T2></View>}
          </Card>
          <T3>Liste nominative officielle (délégations de vote comprises). Les députés absents n’y figurent pas.</T3>
        </Section>
      ) : null}
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/${L}/scrutins/${n}`)}>
        <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.acc }}>Voir le scrutin officiel →</Text>
      </Pressable>
    </Screen>
  );
}

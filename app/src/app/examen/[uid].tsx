import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Empty, go } from '@/components/items';
import { Card, Chip, H2, Kicker, Screen, Section, T1, T3, Title } from '@/components/ui';
import { useDirect } from '@/data/direct';
import { SORTS_ELIASSE, useAmendementsExamen } from '@/data/journee';
import { F, useTheme, lisible } from '@/theme';

const ETAT: Record<string, string> = { Adopté: 'adopte', Rejeté: 'rejete', Tombé: 'tombe', 'Non soutenu': 'nonSoutenu', Retiré: 'retire' };

/** Amendements d'un texte en séance, filtrables par sort, avec accès à la fiche de chacun. */
export default function ExamenEcran() {
  const c = useTheme();
  const { uid, filtre } = useLocalSearchParams<{ uid: string; filtre?: string }>();
  const direct = useDirect();
  const examen = direct.examensSeance.find((e) => e.uid === uid);
  const { liste, chargement, erreur, synthese } = useAmendementsExamen(uid);
  const [f, setF] = useState(filtre ?? 'tous');
  const vue = liste.filter((a) => f === 'tous' || (f === 'restants' ? !a.sort : a.sort === f));
  const articles = [...new Set(vue.map((a) => a.article))];
  const couleur = (s: string | null) => SORTS_ELIASSE.find(([k]) => k === s)?.[2] ?? '#5D6D7E';
  return (
    <Screen back>
      <Section gap={6}>
        <Kicker>Amendements en séance publique</Kicker>
        <Title size={24}>{examen?.texte.libelle ?? 'Texte en séance'}</Title>
        {examen ? <T3>{`Texte n° ${examen.texte.bibard} · examen ${examen.statut === 'Terminé' ? 'terminé' : 'en cours'}`}</T3> : null}
      </Section>
      {chargement ? <ActivityIndicator /> : erreur ? <Card><Empty>eLiasse ne répond pas pour le moment.</Empty></Card> : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip selected={f === 'tous'} onPress={() => setF('tous')}>{`Tous (${synthese.total})`}</Chip>
            {SORTS_ELIASSE.filter(([k]) => synthese.par[k]).map(([k, pl]) => <Chip key={k} selected={f === k} onPress={() => setF(k)}>{`${pl} (${synthese.par[k]})`}</Chip>)}
            {synthese.restants ? <Chip selected={f === 'restants'} onPress={() => setF('restants')}>{`Pas encore examinés (${synthese.restants})`}</Chip> : null}
          </View>
          {articles.map((art) => (
            <Section key={art}>
              <H2>{art}</H2>
              <Card>
                {vue.filter((a) => a.article === art).map((a, i) => (
                  <Pressable key={a.uid} accessibilityRole="link" onPress={() => go(`/amendement/${a.uid}?${new URLSearchParams({ etat: a.sort ? ETAT[a.sort] ?? 'nonConfirme' : 'aExaminer', raison: a.sort ? '' : 'inscrit-seance', titre: examen?.texte.libelle ?? '' }).toString()}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                    <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink, width: 56 }}>{`n° ${a.numero}`}</Text>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T1 style={{ fontSize: 14 }}>{a.auteur || 'Auteur non indiqué'}</T1>
                      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: lisible(couleur(a.sort), c) }}>{a.sort ?? 'Pas encore examiné'}</Text>
                    </View>
                    <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Lire →</Text>
                  </Pressable>
                ))}
              </Card>
            </Section>
          ))}
          {!vue.length ? <Card><Empty>Aucun amendement dans cette catégorie.</Empty></Card> : null}
          <T3>Sorts publiés en direct par eLiasse, l’outil officiel de suivi des amendements. L’objectif et les raisons de chaque amendement sont sur sa fiche.</T3>
        </>
      )}
    </Screen>
  );
}

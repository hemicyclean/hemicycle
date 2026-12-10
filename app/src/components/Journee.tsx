import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { expliquerTexte, SORTS_ELIASSE, STATUTS_TEXTE, useAmendementsExamen, type StatutTexte, type TexteDuJour } from '@/data/journee';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';
import { go } from './items';
import { Card, T1, T2, T3 } from './ui';

/** Pastille de statut d'un texte : pictogramme, couleur et libellé explicite. */
export function BadgeStatut({ statut, libelle, grand, sombre }: { statut: StatutTexte; libelle?: string; grand?: boolean; sombre?: boolean }) {
  const s = STATUTS_TEXTE[statut];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: grand ? 12 : 9, paddingVertical: grand ? 6 : 4, borderRadius: 10, backgroundColor: sombre ? '#ffffff' : s.couleur + '24', borderLeftWidth: sombre ? 4 : 0, borderLeftColor: s.couleur }}>
      <Text style={{ fontFamily: F.ui8, fontSize: grand ? 15 : 12, color: s.couleur }}>{s.picto}</Text>
      <Text style={{ fontFamily: F.ui8, fontSize: grand ? 15 : 13, color: sombre ? '#14213D' : s.couleur }}>{libelle ?? s.libelle}</Text>
    </View>
  );
}

/** Synthèse cliquable des amendements d'un examen : déposés, examinés, adoptés, rejetés… */
export function SyntheseAmendements({ uidExamen, sombre }: { uidExamen: string; sombre?: boolean }) {
  const c = useTheme();
  const { synthese: s, chargement, erreur } = useAmendementsExamen(uidExamen);
  const encre = sombre ? '#fff' : c.ink, doux = sombre ? '#C9D1E6' : c.mut;
  if (chargement) return <ActivityIndicator color={doux} />;
  if (erreur) return <Text style={{ fontFamily: F.ui6, fontSize: 13, color: doux }}>Amendements indisponibles pour le moment (eLiasse ne répond pas).</Text>;
  if (!s.total) return <Text style={{ fontFamily: F.ui6, fontSize: 13, color: doux }}>Aucun amendement déposé en séance sur ce texte.</Text>;
  const ouvrir = (f: string) => go(`/examen/${encodeURIComponent(uidExamen)}?filtre=${encodeURIComponent(f)}`);
  const chips: [string, number, string, string][] = [
    ...SORTS_ELIASSE.filter(([k]) => s.par[k]).map(([k, pl, col]) => [k, s.par[k], col, s.par[k] > 1 ? pl.toLowerCase() : k.toLowerCase()] as [string, number, string, string]),
    ...(s.restants ? [['restants', s.restants, '#5D6D7E', s.examines ? 'pas encore examinés' : 'à examiner'] as [string, number, string, string]] : []),
  ];
  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="link" onPress={() => ouvrir('tous')} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <Text style={{ fontFamily: F.serifX, fontSize: 22, color: encre }}>{s.total}</Text>
        <Text style={{ fontFamily: F.ui7, fontSize: 14, color: encre }}>{`amendement${s.total > 1 ? 's' : ''} en séance · ${s.examines} examiné${s.examines > 1 ? 's' : ''} →`}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: sombre ? '#ffffff22' : c.soft }}>
        {chips.map(([k, nb, col]) => <View key={k} style={{ flex: nb, backgroundColor: col }} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {chips.map(([k, nb, col, lib]) => (
          <Pressable key={k} accessibilityRole="link" onPress={() => ouvrir(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: col + '88' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col }} />
            <Text style={{ fontFamily: F.ui7, fontSize: 13, color: encre }}>{`${nb} ${lib}`}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Carte d'un texte de la journée : statut, objectif, résultat expliqué, amendements, accès à la fiche. */
export function CarteTexteJour({ t, date, couleur }: { t: TexteDuJour; date: string; couleur?: string }) {
  const c = useTheme();
  const { data } = useData();
  const [ouvert, setOuvert] = useState(false);
  const fiche = data.textes.find((x) => x.id === t.id);
  const e = expliquerTexte(t, date);
  const r = t.resultat;
  return (
    <Card style={{ padding: 14, gap: 10, borderLeftWidth: 5, borderLeftColor: STATUTS_TEXTE[t.statut].couleur, backgroundColor: t.enDirect ? c.soft : c.card }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Text style={{ fontFamily: F.serifX, fontSize: 24, color: couleur ?? c.acc, width: 24 }}>{t.ordre}</Text>
        <View style={{ flex: 1, gap: 6 }}>
          <T1 style={{ fontSize: 16 }}>{t.titre}</T1>
          <T3>{[t.projet ? 'Projet de loi' : 'Proposition de loi', t.lecture, t.origineSenat ? 'déjà adopté par le Sénat' : ''].filter(Boolean).join(' · ')}</T3>
        </View>
      </View>
      {t.resume ? <T2 numberOfLines={3}>{t.resume}</T2> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: ouvert }} onPress={() => setOuvert(!ouvert)} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <BadgeStatut statut={t.statut} libelle={t.libelle} grand />
          {r?.decompte ? <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.ink2 }}>{`${r.decompte[0]} pour · ${r.decompte[1]} contre`}</Text> : null}
          <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>{ouvert ? 'Masquer' : t.statut === 'adopte' || t.statut === 'rejete' ? 'Comprendre ce résultat' : 'Comprendre ce statut'}</Text>
        </View>
      </Pressable>
      {ouvert ? (
        <View style={{ gap: 8, padding: 12, borderRadius: 12, backgroundColor: c.bg }}>
          {[['Ce qui s’est passé', e.quoi], ['Pourquoi', e.pourquoi], ['Et ensuite ?', e.suite]].map(([k, v]) => (
            <View key={k} style={{ gap: 2 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.6, color: c.mut, textTransform: 'uppercase' }}>{k}</Text>
              <T2 style={{ color: c.ink }}>{v}</T2>
            </View>
          ))}
          {r?.scrutin ? (
            <Pressable accessibilityRole="link" onPress={() => (data.scrutins.some((x) => x.numero === r.scrutin) ? go(`/scrutin/${r.scrutin}`) : WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/scrutins/${r.scrutin}`))}>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{`Vote de chaque groupe (scrutin n° ${r.scrutin}) →`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {t.examen ? <SyntheseAmendements uidExamen={t.examen.uid} /> : null}
      <Pressable accessibilityRole="link" onPress={() => (fiche ? go(`/texte/${fiche.id}`) : WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}`))}>
        <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{fiche ? 'Fiche du texte →' : 'Dossier officiel →'}</Text>
      </Pressable>
    </Card>
  );
}

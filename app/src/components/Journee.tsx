import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { expliquerTexte, libelleCompte, SORTS_ELIASSE, STATUTS_TEXTE, useAmendementsExamen, type StatutTexte, type TexteDuJour } from '@/data/journee';
import type { DetailScrutin } from '@/data/scrutins';
import { useData, useFichier } from '@/data/store';
import { F, lisible, useTheme } from '@/theme';
import { titreCourt } from '@/data/titres';
import { go } from './items';
import { Card, Kicker, T1, T2, T3 } from './ui';

/** Pastille de statut d'un texte : pictogramme, couleur et libellé explicite. */
export function BadgeStatut({ statut, libelle, grand, sombre }: { statut: StatutTexte; libelle?: string; grand?: boolean; sombre?: boolean }) {
  const s = STATUTS_TEXTE[statut];
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: grand ? 12 : 9, paddingVertical: grand ? 6 : 4, borderRadius: 10, backgroundColor: sombre ? '#ffffff' : s.couleur + '24', borderLeftWidth: sombre ? 4 : 0, borderLeftColor: s.couleur }}>
      <Text style={{ fontFamily: F.ui8, fontSize: grand ? 15 : 12, color: sombre ? s.couleur : lisible(s.couleur, c) }}>{s.picto}</Text>
      <Text style={{ fontFamily: F.ui8, fontSize: grand ? 15 : 13, color: sombre ? '#14213D' : lisible(s.couleur, c) }}>{libelle ?? s.libelle}</Text>
    </View>
  );
}

const POSITIONS: [string, string, string][] = [['pour', 'Pour', '#1E8449'], ['contre', 'Contre', '#C0392B'], ['abstention', 'Abstention', '#E67E22']];

/** Vote de chaque groupe sur un scrutin public, regroupé par position (visible sans ouvrir le détail). */
export function VotesGroupes({ numero, sombre }: { numero: number; sombre?: boolean }) {
  const c = useTheme();
  const { data } = useData();
  const { donnees: s, chargement } = useFichier<DetailScrutin>(`scrutins/${numero}.json`);
  const encre = sombre ? '#fff' : c.ink, doux = sombre ? '#C9D1E6' : c.mut;
  if (chargement) return <ActivityIndicator color={doux} />;
  if (!s) return (
    <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/scrutins/${numero}`)}>
      <Text style={{ fontFamily: F.ui7, fontSize: 13, color: sombre ? '#8FB3FF' : c.acc }}>{`Vote des groupes : analyse officielle du scrutin n° ${numero} →`}</Text>
    </Pressable>
  );
  const info = (id: string) => data.groupes.find((g) => g.id === id);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.6, color: doux, textTransform: 'uppercase' }}>Vote des groupes</Text>
      {POSITIONS.map(([k, lib, col]) => {
        const gs = s.groupes.filter((g) => g.position === k && info(g.groupe));
        if (!gs.length) return null;
        return (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: lisible(col, c), width: 78, paddingTop: 4 }}>{lib}</Text>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
              {gs.map((g) => { const i = info(g.groupe)!; const n = k === 'pour' ? g.pour : k === 'contre' ? g.contre : g.abstention; return (
                <View key={g.groupe} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, backgroundColor: sombre ? '#ffffff18' : c.soft }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i.couleur }} />
                  <Text style={{ fontFamily: F.ui7, fontSize: 12, color: encre }}>{`${i.abrege || i.nom} ${n}`}</Text>
                </View>
              ); })}
            </View>
          </View>
        );
      })}
      <Pressable accessibilityRole="link" onPress={() => go(`/scrutin/${numero}`)}>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: sombre ? '#8FB3FF' : c.acc }}>{`Hémicycle et vote de chaque député →`}</Text>
      </Pressable>
      {(s as DetailScrutin & { provisoire?: boolean }).provisoire ? <Text style={{ fontFamily: F.ui6, fontSize: 11, color: doux }}>Relevé sur la page officielle du scrutin, en attendant sa publication en open data.</Text> : null}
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
        <Text style={{ fontFamily: F.serifX, fontSize: 24, color: lisible(couleur ?? c.acc, c, c.card), width: 24 }}>{t.ordre}</Text>
        <View style={{ flex: 1, gap: 6 }}>
          <T1 style={{ fontSize: 16 }}>{titreCourt(t.titre).titre}</T1>
          {titreCourt(t.titre).titre.toLowerCase() !== t.titre.toLowerCase().replace(/ pour (\d{4})/, ' $1') ? <T3 numberOfLines={2}>{t.titre}</T3> : null}
          <T3>{[t.projet ? 'Projet de loi' : 'Proposition de loi', t.lecture, t.origineSenat ? 'déjà adopté par le Sénat' : ''].filter(Boolean).join(' · ')}</T3>
        </View>
      </View>
      {t.resume ? <T2 numberOfLines={3}>{t.resume}</T2> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: ouvert }} onPress={() => setOuvert(!ouvert)} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <BadgeStatut statut={t.statut} libelle={t.libelle} grand />
          {r?.decompte ? <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.ink2 }}>{`${r.decompte[0]} pour · ${r.decompte[1]} contre · ${r.decompte[2]} abst.`}</Text> : null}
          <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>{ouvert ? 'Masquer' : t.statut === 'adopte' || t.statut === 'rejete' ? 'Comprendre ce résultat' : 'Comprendre ce statut'}</Text>
        </View>
      </Pressable>
      {r?.scrutin ? <VotesGroupes numero={r.scrutin} /> : (t.statut === 'adopte' || t.statut === 'rejete') && r?.detail !== 'motion-rejet' ? <T3>Vote à main levée : la position de chaque groupe n’est pas enregistrée officiellement (seuls les scrutins publics la publient).</T3> : null}
      {ouvert ? (
        <View style={{ gap: 8, padding: 12, borderRadius: 12, backgroundColor: c.bg }}>
          {[['Ce qui s’est passé', e.quoi], ['Pourquoi', e.pourquoi], ['Et ensuite ?', e.suite]].map(([k, v]) => (
            <View key={k} style={{ gap: 2 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.6, color: c.mut, textTransform: 'uppercase' }}>{k}</Text>
              <T2 style={{ color: c.ink }}>{v}</T2>
            </View>
          ))}
        </View>
      ) : null}
      {t.examen ? <SyntheseAmendements uidExamen={t.examen.uid} /> : null}
      <Pressable accessibilityRole="link" onPress={() => (fiche ? go(`/texte/${fiche.id}`) : WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}`))}>
        <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{fiche ? 'Fiche du texte →' : 'Dossier officiel →'}</Text>
      </Pressable>
    </Card>
  );
}

/** Bilan visuel d'une journée : textes par issue, textes réellement examinés, amendements par sort. */
export function BilanJournee({ textes }: { textes: TexteDuJour[] }) {
  const c = useTheme();
  const total = textes.length;
  if (!total) return null;
  const ordre: StatutTexte[] = ['adopte', 'rejete', 'retire', 'interrompu', 'nonConfirme', 'enCours', 'reporte', 'nonExamine', 'aVenir'];
  const parts = ordre.map((k) => [k, textes.filter((t) => t.statut === k).length] as const).filter(([, n]) => n);
  const examines = textes.filter((t) => ['adopte', 'rejete', 'retire', 'interrompu', 'enCours'].includes(t.statut)).length;
  const sorts: Record<string, number> = {};
  let amTotal = 0;
  for (const t of textes) { amTotal += t.amendements?.total ?? 0; for (const [k, v] of Object.entries(t.amendements?.sorts ?? {})) sorts[k] = (sorts[k] ?? 0) + v; }
  const amExamines = Object.values(sorts).reduce((a, b) => a + b, 0);
  return (
    <Card style={{ padding: 16, gap: 14 }}>
      <Kicker>Bilan de la journée</Kicker>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Chiffre n={`${examines}/${total}`} l="textes examinés (confirmé)" />
        <Chiffre n={String(textes.filter((t) => t.statut === 'adopte').length)} l="adoptés" couleur={STATUTS_TEXTE.adopte.couleur} />
        {amTotal ? <Chiffre n={`${amExamines}/${amTotal}`} l="amendements examinés" /> : null}
      </View>
      <View accessibilityLabel={parts.map(([k, n]) => `${n} ${STATUTS_TEXTE[k].libelle}`).join(', ')} style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: c.line2 }}>
        {parts.map(([k, n]) => <View key={k} style={{ flex: n, backgroundColor: STATUTS_TEXTE[k].couleur }} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {parts.map(([k, n]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: STATUTS_TEXTE[k].couleur }} />
            <Text style={{ fontFamily: F.ui6, fontSize: 13, color: c.ink2 }}>{libelleCompte(k, n)}</Text>
          </View>
        ))}
      </View>
      {amExamines ? (
        <View style={{ gap: 6 }}>
          <T3>Sort des amendements examinés</T3>
          {SORTS_ELIASSE.filter(([s]) => sorts[s]).map(([s, pl, col]) => (
            <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ width: 92, fontFamily: F.ui6, fontSize: 13, color: c.ink2 }}>{pl}</Text>
              <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.line2 }}><View style={{ width: `${(sorts[s] / amExamines) * 100}%`, height: 8, borderRadius: 4, backgroundColor: col }} /></View>
              <Text style={{ width: 34, textAlign: 'right', fontFamily: F.ui8, fontSize: 13, color: c.ink }}>{sorts[s]}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
function Chiffre({ n, l, couleur }: { n: string; l: string; couleur?: string }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, padding: 10, borderRadius: 12, backgroundColor: c.soft, gap: 2 }}>
      <Text style={{ fontFamily: F.serifX, fontSize: 22, color: couleur ? lisible(couleur, c) : c.ink }}>{n}</Text>
      <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>{l}</Text>
    </View>
  );
}

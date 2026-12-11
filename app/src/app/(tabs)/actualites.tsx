import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CarteSeance } from '@/components/Direct';
import { Empty, go } from '@/components/items';
import { BadgeStatut } from '@/components/Journee';
import { Card, Chip, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { Verification } from '@/components/Verification';
import { useActualites, type Evenement } from '@/data/actualites';
import { libelleCompte, STATUTS_TEXTE, useJournee, type StatutTexte } from '@/data/journee';
import { useData, versDate } from '@/data/store';
import { F, useTheme } from '@/theme';

type Vue = 'aujourdhui' | 'hier' | 'semaine' | 'archives';
const VUES: [Vue, string][] = [['aujourdhui', 'Aujourd’hui'], ['hier', 'Hier'], ['semaine', 'Cette semaine'], ['archives', 'Archives']];
const COULEUR: Record<Evenement['type'], string> = { niche: '#8E44AD', censure: '#C0392B', budget: '#1F3A93', seance: '#5D6D7E', '493': '#C0392B' };
const ICONE: Record<Evenement['type'], string> = { niche: 'users', censure: 'bolt', budget: 'doc', seance: 'hemi', '493': 'bolt' };
const ajouter = (iso: string, n: number) => { const d = versDate(iso); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const jourLong = (iso: string) => versDate(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** Actualités : les grands événements parlementaires, jour par jour, retrouvables après coup. */
export default function Actualites() {
  const { data } = useData();
  const [vue, setVue] = useState<Vue>('aujourdhui');
  const { evenements } = useActualites();
  const auj = data.aujourdhui;
  const hier = [...evenements].filter((e) => e.date < auj).map((e) => e.date).sort().pop();
  const debutSemaine = ajouter(auj, -((versDate(auj).getDay() + 6) % 7));
  const liste = vue === 'hier' ? evenements.filter((e) => e.date === hier)
    : vue === 'semaine' ? evenements.filter((e) => e.date >= debutSemaine && e.date <= ajouter(debutSemaine, 6))
    : vue === 'archives' ? evenements.filter((e) => e.date < auj) : [];
  return (
    <Screen>
      <Section gap={6}>
        <Title size={30}>Actualités</Title>
        <T3>Les grands événements de l’Assemblée, expliqués et vérifiés.</T3>
      </Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {VUES.map(([k, l]) => <Chip key={k} selected={vue === k} onPress={() => setVue(k)}>{l}</Chip>)}
      </View>
      {vue === 'aujourdhui' ? <Aujourdhui evenements={evenements} /> : (
        <Section gap={12}>
          {vue === 'hier' && hier ? <Kicker>{`Dernière séance : ${jourLong(hier)}`}</Kicker> : null}
          {liste.length ? liste.map((e) => <CarteEvenement key={e.date} e={e} />) : <Card><Empty>{vue === 'semaine' ? 'Pas de séance publique cette semaine.' : 'Rien à afficher pour l’instant.'}</Empty></Card>}
          {vue === 'archives' ? <T3>Les archives s’enrichissent chaque jour depuis décembre 2026 : chaque journée de séance y est conservée avec ses résultats vérifiés.</T3> : null}
        </Section>
      )}
      <Verification compact />
    </Screen>
  );
}

function Aujourdhui({ evenements }: { evenements: Evenement[] }) {
  const { data } = useData();
  const auj = data.aujourdhui;
  const e = evenements.find((x) => x.date === auj);
  const prochain = [...evenements].filter((x) => x.date > auj).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  return (
    <Section gap={12}>
      <CarteSeance />
      {e ? <CarteEvenement e={e} direct /> : <Card style={{ padding: 16 }}><T2>Pas de séance publique aujourd’hui.</T2></Card>}
      {prochain ? (<><H2>À venir</H2><CarteEvenement e={prochain} /></>) : null}
    </Section>
  );
}

/** Une journée parlementaire : titre court, une phrase, l'issue des textes en un coup d'œil. */
function CarteEvenement({ e, direct }: { e: Evenement; direct?: boolean }) {
  const c = useTheme();
  const { data } = useData();
  const live = useJournee(direct ? e.date : '');
  const textes = live?.textes;
  const comptes = textes
    ? (Object.keys(STATUTS_TEXTE) as StatutTexte[]).map((k) => [k, textes.filter((t) => t.statut === k).length] as const).filter(([, n]) => n)
    : (Object.entries(e.compte) as [string, number][]).map(([k, n]) => [(k === 'enAttente' ? (e.date < data.aujourdhui ? 'nonConfirme' : 'aVenir') : k) as StatutTexte, n] as const).filter(([k]) => k in STATUTS_TEXTE);
  const total = comptes.reduce((a, [, n]) => a + n, 0) || 1;
  const coul = COULEUR[e.type];
  return (
    <Pressable accessibilityRole="link" onPress={() => go(`/journee/${e.date}`)} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
      <Card style={{ padding: 16, gap: 10, borderLeftWidth: 5, borderLeftColor: coul }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={ICONE[e.type]} size={16} color={coul} width={2.2} />
          <Kicker color={coul}>{e.date === data.aujourdhui ? 'Aujourd’hui' : jourLong(e.date)}</Kicker>
        </View>
        <Text style={{ fontFamily: F.serifX, fontSize: 22, lineHeight: 27, color: c.ink }}>{e.titre}</Text>
        {e.phrase ? <T2>{e.phrase}</T2> : null}
        {e.faits?.length ? (
          <View style={{ gap: 6 }}>
            {e.faits.map((f) => (
              <Pressable key={f.id} accessibilityRole="link" onPress={() => go(f.lien)} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 10, borderRadius: 12, backgroundColor: f.type === '493' || f.type === 'depot' ? '#C0392B1A' : c.soft }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 13, color: '#C0392B' }}>⚡</Text>
                <Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, lineHeight: 19, color: c.ink }}>{`${f.titre}${f.heure ? ` · ${f.heure}` : ''}`}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {e.date <= data.aujourdhui && comptes.length ? (
          <>
            <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: c.line2 }}>
              {comptes.map(([k, n]) => <View key={k} style={{ flex: n / total, backgroundColor: STATUTS_TEXTE[k].couleur }} />)}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {comptes.map(([k, n]) => <BadgeStatut key={k} statut={k} libelle={libelleCompte(k, n)} />)}
            </View>
          </>
        ) : null}
        {e.amendements?.examines ? <T3>{`${e.amendements.examines} amendements examinés, dont ${e.amendements.adoptes} adoptés`}</T3> : null}
        <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Bilan et explications →</Text>
      </Card>
    </Pressable>
  );
}

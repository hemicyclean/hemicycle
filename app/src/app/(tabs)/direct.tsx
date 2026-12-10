import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CarteSeance, CommissionsEnDirect, SourceDirect } from '@/components/Direct';
import { DerouleSeance } from '@/components/DerouleSeance';
import { Empty, FlashItem, ReunionItem } from '@/components/items';
import { Card, Chip, Dot, H2, Kicker, Screen, Section, SourceLine, T3, Title } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { formatJour, useData } from '@/data/store';
import type { Flash } from '@/data/types';
import { F, useTheme } from '@/theme';

type Vue = 'seance' | 'commissions';

export default function Direct() {
  const c = useTheme();
  const { data, suit } = useData();
  const [vue, setVue] = useState<Vue>('seance');
  const [mesSuivis, setMesSuivis] = useState(false);
  const [commission, setCommission] = useState<string | null>(null);
  const aujourdhui = maintenantParis().date;
  const seanceDuJour = [...data.agenda].reverse().find((e) => e.organe === 'seance' && e.date === aujourdhui && e.etat !== 'annulee' && Number(e.heure.split('h')[0]) * 60 + Number(e.heure.split('h')[1] || 0) <= maintenantParis().minutes + 60);

  const mine = (f: Flash) => (f.texte && suit('textes', f.texte)) || (f.organe && suit('organes', f.organe));
  const source = vue === 'seance' ? data.fil : (data.filCommissions ?? []);
  const liste = source.filter((f) => (!mesSuivis || mine(f)) && (vue === 'seance' || !commission || f.organe === commission));
  const jours = [...new Set(liste.map((f) => f.date))];
  // Commissions permanentes et commissions mixtes paritaires (elles ont un nom court).
  const reunionsDuJour = data.agenda.filter((e) => e.date === aujourdhui && e.organe !== 'seance' && data.organes[e.organe]?.court);
  const commissionsPresentes = [...new Set((data.filCommissions ?? []).map((f) => f.organe).filter((x): x is string => !!x))];

  return (
    <Screen>
      <Section gap={4}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Dot color={c.live} /><Kicker color={c.live}>En direct</Kicker></View>
        <Title>Le fil parlementaire</Title>
      </Section>

      <View style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 13, padding: 3, gap: 3 }}>
        {([['seance', 'Séance publique'], ['commissions', 'Commissions']] as const).map(([k, l]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: vue === k }} onPress={() => setVue(k)}
            style={{ flex: 1, minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: vue === k ? c.card : 'transparent' }}>
            <Text style={{ fontFamily: vue === k ? F.ui8 : F.ui7, fontSize: 15, color: vue === k ? c.ink : c.ink2 }}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {vue === 'seance' ? <><CarteSeance />{seanceDuJour ? <DerouleSeance date={seanceDuJour.date} heure={seanceDuJour.heure} /> : null}</> : (
        <Section>
          <H2>En cours dans les commissions</H2>
          <CommissionsEnDirect />
          {reunionsDuJour.length ? (
            <>
              <H2>Aujourd’hui en commission et en CMP</H2>
              <Card>{reunionsDuJour.map((e, i) => <ReunionItem key={e.id} e={e} last={i === reunionsDuJour.length - 1} />)}</Card>
            </>
          ) : null}
        </Section>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
        <Chip selected={!mesSuivis && !commission} onPress={() => { setMesSuivis(false); setCommission(null); }}>Tout</Chip>
        <Chip selected={mesSuivis} onPress={() => setMesSuivis(!mesSuivis)}>Mes suivis</Chip>
        {vue === 'commissions' ? commissionsPresentes.map((k) => {
          const o = data.organes[k];
          return <Chip key={k} selected={commission === k} onPress={() => setCommission(commission === k ? null : k)}>{o?.court ?? o?.nom ?? k}</Chip>;
        }) : null}
      </ScrollView>

      {jours.length ? jours.map((d) => {
        const items = liste.filter((f) => f.date === d);
        return (
          <Section key={d}>
            <H2>{formatJour(d, aujourdhui)}</H2>
            <Card>{items.map((f, i) => <FlashItem key={f.id} f={f} last={i === items.length - 1} />)}</Card>
          </Section>
        );
      }) : <Card><Empty>{vue === 'seance' ? 'Rien en séance publique ces derniers jours avec ce filtre.' : 'Aucune réunion de commission avec ce filtre.'}</Empty></Card>}

      <SourceDirect />
      <T3>{`Fil mis à jour à ${data.sources.fil?.actualise ?? data.maintenant} (agenda, scrutins et dossiers officiels).`}</T3>
      <SourceLine jeu="fil" />
    </Screen>
  );
}

import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { ChampRecherche, DeputeRow, useRechercheDeputes } from '@/components/deputes';
import { Card, Chip, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { useData } from '@/data/store';

/** Annuaire : recherche par nom, département ou groupe, filtre par groupe. */
export default function Annuaire() {
  const { data } = useData();
  const [q, setQ] = useState('');
  const [groupe, setGroupe] = useState<string | null>(null);
  const trouves = useRechercheDeputes(q, 600);
  const liste = useMemo(() => {
    const base = q.trim() ? trouves : [...data.deputes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    return base.filter((d) => !groupe || d.groupe === groupe);
  }, [q, trouves, data.deputes, groupe]);
  const affiches = liste.slice(0, 80);
  const groupes = [...data.groupes].sort((a, b) => data.deputes.filter((d) => d.groupe === b.id).length - data.deputes.filter((d) => d.groupe === a.id).length);

  return (
    <Screen back entete={<ChampRecherche value={q} onChange={setQ} placeholder="Nom, prénom, département, circonscription ou groupe" />}>
      <Section gap={4}>
        <Kicker>{`${data.deputes.length} députés en exercice`}</Kicker>
        <Title>Les députés</Title>
      </Section>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
        <Chip selected={!groupe} onPress={() => setGroupe(null)}>Tous</Chip>
        {groupes.map((g) => <Chip key={g.id} selected={groupe === g.id} onPress={() => setGroupe(groupe === g.id ? null : g.id)}>{g.abrege || g.nom}</Chip>)}
      </ScrollView>
      <T2>{`${liste.length} résultat${liste.length > 1 ? 's' : ''}${liste.length > affiches.length ? ` · ${affiches.length} affichés, précisez la recherche` : ''}`}</T2>
      <Card>{affiches.map((d, i) => <DeputeRow key={d.id} d={d} last={i === affiches.length - 1} />)}</Card>
      <T3>Source : Assemblée nationale, open data des députés en exercice.</T3>
    </Screen>
  );
}

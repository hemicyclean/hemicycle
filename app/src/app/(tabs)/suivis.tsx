import { Switch, View } from 'react-native';
import { go } from '@/components/items';
import { Card, Dot, Grow, H2, Icon, Row, Screen, Section, T1, T2, Title } from '@/components/ui';
import { useData } from '@/data/store';
import { useTheme } from '@/theme';

export default function Suivis() {
  const c = useTheme();
  const { data, suit, basculer } = useData();
  return (
    <Screen>
      <Title>Mes suivis</Title>
      <T2 style={{ marginTop: -12 }}>Activez ce que vous voulez suivre. Vos choix restent sur ce téléphone.</T2>

      <Section>
        <H2>Textes</H2>
        <Card>
          {data.textes.map((t, i) => (
            <Row key={t.id} last={i === data.textes.length - 1}>
              <Grow><T1 style={{ fontSize: 15 }}>{t.titre}</T1><T2>{t.statut}</T2></Grow>
              <Switch accessibilityLabel={`Suivre ${t.titre}`} value={suit('textes', t.id)} onValueChange={() => basculer('textes', t.id)} trackColor={{ true: c.acc }} />
            </Row>
          ))}
        </Card>
      </Section>

      <Section>
        <H2>Commissions</H2>
        <Card>
          {Object.entries(data.organes).filter(([k]) => k !== 'seance' && k !== 'cmp').map(([k, o], i, a) => (
            <Row key={k} last={i === a.length - 1}>
              <Dot color={o.couleur} />
              <Grow><T1 style={{ fontSize: 15 }}>{o.nom}</T1></Grow>
              <Switch accessibilityLabel={`Suivre ${o.nom}`} value={suit('organes', k)} onValueChange={() => basculer('organes', k)} trackColor={{ true: c.acc }} />
            </Row>
          ))}
        </Card>
      </Section>

      <Section>
        <H2>Députés</H2>
        <Card>
          {data.deputes.map((d, i) => {
            const g = data.groupes.find((x) => x.id === d.groupe);
            return (
              <Row key={d.id} last={i === data.deputes.length - 1}>
                <Dot color={g?.couleur ?? c.mut} />
                <Grow><T1 style={{ fontSize: 15 }}>{d.nom}</T1><T2>{`${g?.nom} · ${d.circonscription}`}</T2></Grow>
                <Switch accessibilityLabel={`Suivre ${d.nom}`} value={suit('deputes', d.id)} onValueChange={() => basculer('deputes', d.id)} trackColor={{ true: c.acc }} />
              </Row>
            );
          })}
        </Card>
      </Section>

      <Row onPress={() => go('/direct')} label="Voir le fil filtré sur mes suivis" style={{ borderBottomWidth: 0, paddingHorizontal: 0 }}>
        <Icon name="bolt" color={c.acc} />
        <Grow><T1 style={{ color: c.acc }}>Voir le fil en direct</T1></Grow>
        <View><Icon name="next" size={18} /></View>
      </Row>
    </Screen>
  );
}

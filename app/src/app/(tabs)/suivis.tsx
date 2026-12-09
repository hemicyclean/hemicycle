import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { ChampRecherche } from '@/components/deputes';
import { go } from '@/components/items';
import { Card, Chip, Dot, H2, Kicker, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { formatJour, useData, type PrefNotif } from '@/data/store';
import { rechercher, THEMES, useElementsSuivis, type ElementSuivi, type TypeSuivi } from '@/data/suivis';
import { F, useTheme } from '@/theme';

const TYPES: Record<TypeSuivi, string> = { sujets: 'Sujet', textes: 'Texte', organes: 'Commission', deputes: 'Député', groupes: 'Groupe' };
const FILTRES: [TypeSuivi | 'tout', string][] = [['tout', 'Tout'], ['sujets', 'Sujets'], ['textes', 'Textes'], ['organes', 'Commissions et séance'], ['deputes', 'Députés'], ['groupes', 'Groupes']];
const DEFAUT: PrefNotif = { veille: true, direct: true, votes: true };

/**
 * Mes suivis : une seule liste, les nouveautés en premier. On ajoute un suivi par la recherche
 * ou les suggestions ; on gère chaque suivi depuis son menu.
 */
export default function MesSuivis() {
  const c = useTheme();
  const { data, suit, basculer, marquerVu, notifs, reglerNotif } = useData();
  const elements = useElementsSuivis();
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState<TypeSuivi | 'tout'>('tout');
  const [menu, setMenu] = useState<ElementSuivi | null>(null);
  const [ajout, setAjout] = useState(false);
  const resultats = useMemo(() => rechercher(data, q), [data, q]);
  const ouvrir = (e: ElementSuivi) => { marquerVu(e.cle); go(e.lien); };
  const tries = elements.filter((e) => filtre === 'tout' || e.type === filtre)
    .sort((a, b) => b.nouveautes - a.nouveautes || ((a.prochaine?.date ?? '9') < (b.prochaine?.date ?? '9') ? -1 : 1));
  const presents = new Set(elements.map((e) => e.type));
  const Suivre = ({ type, id }: { type: TypeSuivi; id: string }) => {
    const s = suit(type, id);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={s ? 'Ne plus suivre' : 'Suivre'} onPress={() => basculer(type, id)} style={{ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16, backgroundColor: s ? c.soft : c.acc }}>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: s ? c.ink : '#fff' }}>{s ? 'Suivi ✓' : 'Suivre'}</Text>
      </Pressable>
    );
  };
  const Suggestions = () => (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <Kicker>Un sujet</Kicker>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{THEMES.slice(0, 10).map((t) => <Chip key={t.id} selected={suit('sujets', t.id)} onPress={() => basculer('sujets', t.id)}>{(suit('sujets', t.id) ? '✓ ' : '+ ') + t.nom}</Chip>)}</View>
      </View>
      <View style={{ gap: 8 }}>
        <Kicker>La séance ou une commission</Kicker>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip selected={suit('organes', 'seance')} onPress={() => basculer('organes', 'seance')}>{(suit('organes', 'seance') ? '✓ ' : '+ ') + 'Séance publique'}</Chip>
          {Object.entries(data.organes).filter(([, o]) => o.court && o.court !== 'CMP').map(([id, o]) => <Chip key={id} selected={suit('organes', id)} onPress={() => basculer('organes', id)}>{(suit('organes', id) ? '✓ ' : '+ ') + o.court}</Chip>)}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Kicker>Un député ou un texte</Kicker>
        <T2>Tapez son nom dans la recherche en haut, ou ouvrez <Text onPress={() => go('/deputes')} style={{ color: c.acc, fontFamily: F.ui8 }}>l’annuaire des députés</Text>.</T2>
      </View>
    </View>
  );

  return (
    <Screen entete={<ChampRecherche value={q} onChange={setQ} placeholder="Suivre : député, texte, commission, sujet…" />}>
      {q.trim().length >= 2 ? (
        <Section>
          <H2>Ajouter à mes suivis</H2>
          <Card>
            {resultats.map((r, i, l) => (
              <View key={r.type + r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: i === l.length - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
                <Pressable style={{ flex: 1, gap: 2 }} onPress={() => go(r.type === 'deputes' ? `/depute/${r.id}` : r.type === 'textes' ? `/texte/${r.id}` : r.type === 'organes' ? `/organe/${r.id}` : r.type === 'groupes' ? `/groupe/${r.id}` : `/sujet/${encodeURIComponent(r.id)}`)}>
                  <T3>{TYPES[r.type]}</T3>
                  <T1 style={{ fontSize: 15 }} numberOfLines={2}>{r.nom}</T1>
                  <T3>{r.detail}</T3>
                </Pressable>
                <Suivre type={r.type} id={r.id} />
              </View>
            ))}
            {!resultats.length ? <T2 style={{ padding: 16 }}>Aucun résultat.</T2> : null}
          </Card>
          <T3>Toucher le nom ouvre la fiche ; « Suivre » l’ajoute à vos suivis.</T3>
        </Section>
      ) : elements.length ? (
        <>
          <Section gap={4}>
            <Title>Mes suivis</Title>
            <T2>{(() => { const n = elements.reduce((k, e) => k + e.nouveautes, 0); return n ? `${n} nouveauté${n > 1 ? 's' : ''} depuis votre dernière visite.` : 'Rien de nouveau depuis votre dernière visite.'; })()}</T2>
          </Section>
          {presents.size > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
              {FILTRES.filter(([k]) => k === 'tout' || presents.has(k)).map(([k, l]) => <Chip key={k} selected={filtre === k} onPress={() => setFiltre(k)}>{l}</Chip>)}
            </ScrollView>
          ) : null}
          <Card>
            {tries.map((e, i) => (
              <View key={e.cle} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: i === tries.length - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
                <Pressable accessibilityRole="button" onPress={() => ouvrir(e)} style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {e.couleur ? <Dot color={e.couleur} /> : null}
                    <T3>{TYPES[e.type]}</T3>
                    {e.nouveautes ? <View style={{ backgroundColor: c.live, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 1 }}><Text style={{ fontFamily: F.ui8, fontSize: 11, color: '#fff' }}>{`${e.nouveautes} nouveau${e.nouveautes > 1 ? 'x' : ''}`}</Text></View> : null}
                  </View>
                  <T1 style={{ fontSize: 16 }} numberOfLines={2}>{e.nom}</T1>
                  {e.prochaine ? <T2 numberOfLines={1} style={{ color: c.acc }}>{`${formatJour(e.prochaine.date, data.aujourdhui)}${e.prochaine.heure ? ' à ' + e.prochaine.heure : ''} : ${e.prochaine.titre}`}</T2>
                    : e.derniere ? <T2 numberOfLines={1}>{`${formatJour(e.derniere.date, data.aujourdhui)} : ${e.derniere.titre}`}</T2> : <T2>Pas d’actualité récente.</T2>}
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Options pour ${e.nom}`} hitSlop={10} onPress={() => setMenu(e)} style={{ padding: 6 }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 20, color: c.ink2 }}>⋯</Text>
                </Pressable>
              </View>
            ))}
          </Card>
          <Section>
            <Pressable accessibilityRole="button" onPress={() => setAjout(!ajout)}><H2 right={<Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{ajout ? 'Masquer' : 'Afficher'}</Text>}>Ajouter un suivi</H2></Pressable>
            {ajout ? <Suggestions /> : null}
          </Section>
        </>
      ) : (
        <>
          <Section gap={6}>
            <Title>Mes suivis</Title>
            <T2>Choisissez ce qui vous intéresse : Hémicycle vous montrera ses nouveautés, ses prochaines dates et l’ajoutera à votre programme du jour.</T2>
          </Section>
          <Suggestions />
        </>
      )}
      <T3>Le suivi d’un article ou d’un amendement précis arrivera dans une prochaine version.</T3>

      <Modal visible={!!menu} transparent animationType="slide" onRequestClose={() => setMenu(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setMenu(null)} accessibilityLabel="Fermer" />
        {menu ? (
          <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, gap: 14, paddingBottom: 40 }}>
            <T1 style={{ fontSize: 18 }} numberOfLines={2}>{menu.nom}</T1>
            {menu.derniere ? <T2>{`Dernière actualité : ${menu.derniere.titre}`}</T2> : null}
            <Pressable onPress={() => { const m = menu; setMenu(null); ouvrir(m); }}><Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.acc }}>Ouvrir la fiche</Text></Pressable>
            <Kicker>Être averti</Kicker>
            {([['veille', 'Avant chaque réunion ou séance'], ['direct', 'Quand l’examen commence'], ['votes', 'Votes et événements importants']] as const).map(([k, lib]) => {
              const p = notifs[menu.cle] ?? DEFAUT;
              return (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <T2 style={{ flex: 1, color: c.ink }}>{lib}</T2>
                  <Switch value={p[k]} onValueChange={(v) => reglerNotif(menu.cle, { ...p, [k]: v })} trackColor={{ true: c.acc }} accessibilityLabel={lib} />
                </View>
              );
            })}
            <T3>Préférences enregistrées ; l’envoi des notifications arrivera avec la version installable de l’appli. D’ici là, les nouveautés s’affichent ici et dans votre programme du jour.</T3>
            <Pressable onPress={() => { basculer(menu.type, menu.id); setMenu(null); }}><Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.live }}>Ne plus suivre</Text></Pressable>
          </View>
        ) : null}
      </Modal>
    </Screen>
  );
}

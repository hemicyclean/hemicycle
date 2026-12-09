import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { ChampRecherche } from '@/components/deputes';
import { Empty, go } from '@/components/items';
import { Card, Chip, Dot, H2, Kicker, Pill, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { formatJour, useData, type PrefNotif } from '@/data/store';
import { rechercher, THEMES, useElementsSuivis, type ElementSuivi, type TypeSuivi } from '@/data/suivis';
import { F, useTheme } from '@/theme';

const CATEGORIES: { k: string; titre: string; type?: TypeSuivi; filtre?: (e: ElementSuivi) => boolean; aVenir?: string }[] = [
  { k: 'sujets', titre: 'Mes sujets', type: 'sujets' },
  { k: 'textes', titre: 'Mes textes législatifs', type: 'textes' },
  { k: 'articles', titre: 'Mes articles', aVenir: 'Le suivi d’un article précis d’un texte arrive dans une prochaine version : il demande de collecter les articles et amendements, beaucoup plus volumineux.' },
  { k: 'commissions', titre: 'Mes commissions', type: 'organes', filtre: (e) => e.id !== 'seance' },
  { k: 'seance', titre: 'Mes séances publiques', type: 'organes', filtre: (e) => e.id === 'seance' },
  { k: 'deputes', titre: 'Mes députés', type: 'deputes' },
  { k: 'groupes', titre: 'Mes groupes parlementaires', type: 'groupes' },
  { k: 'amendements', titre: 'Mes amendements', aVenir: 'Le suivi d’un amendement par son numéro arrive dans une prochaine version. En attendant, le direct affiche l’amendement en discussion en séance et en commission.' },
];
const DEFAUT: PrefNotif = { veille: true, direct: true, votes: true };

export default function MesSuivis() {
  const c = useTheme();
  const { data, suit, basculer, marquerVu, notifs, reglerNotif } = useData();
  const elements = useElementsSuivis();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [reglages, setReglages] = useState<ElementSuivi | null>(null);
  const resultats = useMemo(() => rechercher(data, q), [data, q]);
  const ouvrir = (e: ElementSuivi) => { marquerVu(e.cle); go(e.lien); };

  return (
    <Screen entete={<ChampRecherche value={q} onChange={setQ} placeholder="Rechercher : commission, texte, député, sujet…" />}>
      {q.trim().length >= 2 ? (
        <Section>
          <H2>{`${resultats.length} résultat${resultats.length > 1 ? 's' : ''}`}</H2>
          <Card>
            {resultats.length ? resultats.map((r, i) => {
              const s = suit(r.type, r.id);
              return (
                <View key={r.type + r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: i === resultats.length - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T1 style={{ fontSize: 15 }} numberOfLines={2}>{r.nom}</T1>
                    <T3>{r.detail}</T3>
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => basculer(r.type, r.id)} style={{ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16, backgroundColor: s ? c.soft : c.acc }}>
                    <Text style={{ fontFamily: F.ui8, fontSize: 13, color: s ? c.ink : '#fff' }}>{s ? 'Suivi ✓' : 'Suivre'}</Text>
                  </Pressable>
                </View>
              );
            }) : <Empty>Aucun résultat.</Empty>}
          </Card>
          <T3>Un numéro d’amendement ou un article précis ne peut pas encore être suivi (prochaine version).</T3>
        </Section>
      ) : (
        <>
          <Section gap={4}>
            <Kicker>{`${elements.length} élément${elements.length > 1 ? 's' : ''} suivi${elements.length > 1 ? 's' : ''}`}</Kicker>
            <Title>Mes suivis</Title>
          </Section>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
            <Chip selected={!cat} onPress={() => setCat(null)}>Tout</Chip>
            {CATEGORIES.map((k) => <Chip key={k.k} selected={cat === k.k} onPress={() => setCat(cat === k.k ? null : k.k)}>{k.titre.replace('Mes ', '').replace(/^./, (x) => x.toUpperCase())}</Chip>)}
          </ScrollView>

          {CATEGORIES.filter((k) => !cat || cat === k.k).map((k) => {
            const liste = k.type ? elements.filter((e) => e.type === k.type && (!k.filtre || k.filtre(e))) : [];
            if (!cat && !liste.length && !k.aVenir) return null;
            if (!cat && k.aVenir) return null;
            return (
              <Section key={k.k}>
                <H2>{k.titre}</H2>
                {k.aVenir ? <Card style={{ padding: 16 }}><T2>{k.aVenir}</T2></Card> : liste.length ? liste.map((e) => (
                  <Card key={e.cle} style={{ padding: 14, gap: 8 }}>
                    <Pressable accessibilityRole="button" onPress={() => ouvrir(e)} style={{ gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {e.couleur ? <Dot color={e.couleur} /> : null}
                        <T1 style={{ flex: 1, fontSize: 16 }} numberOfLines={2}>{e.nom}</T1>
                        {e.nouveautes ? <Pill tone="live">{`${e.nouveautes} nouveau${e.nouveautes > 1 ? 'x' : ''}`}</Pill> : null}
                      </View>
                      {e.statut ? <T3>{e.statut}</T3> : null}
                      <T2 numberOfLines={2}>{e.derniere ? `Dernière actualité, ${formatJour(e.derniere.date, data.aujourdhui).toLowerCase()} : ${e.derniere.titre}` : 'Pas d’actualité récente.'}</T2>
                      <T2 numberOfLines={2} style={{ color: e.prochaine ? c.acc : c.mut }}>{e.prochaine ? `Prochaine échéance, ${formatJour(e.prochaine.date, data.aujourdhui).toLowerCase()}${e.prochaine.heure ? ' à ' + e.prochaine.heure : ''} : ${e.prochaine.titre}` : 'Aucune échéance annoncée.'}</T2>
                    </Pressable>
                    <View style={{ flexDirection: 'row', gap: 14 }}>
                      <Pressable onPress={() => ouvrir(e)}><Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Voir</Text></Pressable>
                      <Pressable onPress={() => setReglages(e)}><Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink2 }}>Notifications</Text></Pressable>
                      <Pressable onPress={() => basculer(e.type, e.id)}><Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.live }}>Ne plus suivre</Text></Pressable>
                    </View>
                  </Card>
                )) : <Card><Empty>Rien pour l’instant. Utilisez la recherche ou les suggestions ci-dessous.</Empty></Card>}
              </Section>
            );
          })}

          {!elements.length ? <Card style={{ padding: 16 }}><T2>Vous ne suivez encore rien. Recherchez un élément en haut de l’écran, ou choisissez parmi les suggestions.</T2></Card> : null}

          <Section>
            <H2>Suggestions de sujets</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {THEMES.map((t) => <Chip key={t.id} selected={suit('sujets', t.id)} onPress={() => basculer('sujets', t.id)}>{(suit('sujets', t.id) ? '✓ ' : '+ ') + t.nom}</Chip>)}
            </View>
          </Section>
          <Section>
            <H2>Séance et commissions</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip selected={suit('organes', 'seance')} onPress={() => basculer('organes', 'seance')}>{(suit('organes', 'seance') ? '✓ ' : '+ ') + 'Séance publique'}</Chip>
              {Object.entries(data.organes).filter(([, o]) => o.court && o.court !== 'CMP').map(([id, o]) => <Chip key={id} selected={suit('organes', id)} onPress={() => basculer('organes', id)}>{(suit('organes', id) ? '✓ ' : '+ ') + o.court}</Chip>)}
            </View>
          </Section>
          <Section>
            <H2>Groupes politiques</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {data.groupes.map((g) => <Chip key={g.id} selected={suit('groupes', g.id)} onPress={() => basculer('groupes', g.id)}>{(suit('groupes', g.id) ? '✓ ' : '+ ') + (g.abrege || g.nom)}</Chip>)}
            </View>
          </Section>
          <T3>Les nouveautés sont comptées depuis votre dernière ouverture de chaque élément.</T3>
        </>
      )}

      <Modal visible={!!reglages} transparent animationType="slide" onRequestClose={() => setReglages(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setReglages(null)} accessibilityLabel="Fermer" />
        {reglages ? (
          <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, gap: 12, paddingBottom: 40 }}>
            <T1 style={{ fontSize: 18 }} numberOfLines={2}>{`Notifications : ${reglages.nom}`}</T1>
            {([['veille', 'Rappel avant chaque réunion ou séance (1 h avant une séance, 2 h avant une commission)'], ['direct', 'Quand l’examen commence en direct'], ['votes', 'Résultats des votes et événements importants (49.3, censure, CMP)']] as const).map(([k, lib]) => {
              const p = notifs[reglages.cle] ?? DEFAUT;
              return (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <T2 style={{ flex: 1, color: c.ink }}>{lib}</T2>
                  <Switch value={p[k]} onValueChange={(v) => reglerNotif(reglages.cle, { ...p, [k]: v })} trackColor={{ true: c.acc }} accessibilityLabel={lib} />
                </View>
              );
            })}
            <T3>Vos préférences sont enregistrées sur ce téléphone. L’envoi des notifications n’est pas encore en service : il arrivera dans une prochaine étape, avec la version installable de l’appli. En attendant, les rappels peuvent passer par votre agenda (bouton « Ajouter à mon agenda » sur chaque réunion, rappel inclus).</T3>
          </View>
        ) : null}
      </Modal>
    </Screen>
  );
}

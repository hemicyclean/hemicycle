import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChampRecherche, DeputeRow } from '@/components/deputes';
import { go } from '@/components/items';
import { Card, Chip, H2, Icon, Kicker, Screen, Section, T1, T2, T3 } from '@/components/ui';
import { EXEMPLES, rechercher } from '@/data/recherche';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';

/** Recherche globale : questions comprises, résultats par catégorie. */
export default function Recherche({ onglet }: { onglet?: boolean } = {}) {
  const c = useTheme();
  const { data } = useData();
  const [q, setQ] = useState('');
  const r = useMemo(() => rechercher(data, q), [data, q]);
  const rien = q.trim().length >= 2 && !r.intention && !r.deputes.length && !r.textes.length && !r.commissions.length && !r.scrutins.length && !r.actualites.length && !r.notions.length;
  const Lien = ({ titre, detail, lien }: { titre: string; detail?: string; lien: string }) => (
    <Pressable accessibilityRole="link" onPress={() => go(lien)} style={{ padding: 14, gap: 3, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
      <T1 style={{ fontSize: 15 }} numberOfLines={3}>{titre}</T1>
      {detail ? <T3>{detail}</T3> : null}
    </Pressable>
  );

  return (
    <Screen back={!onglet} entete={<ChampRecherche value={q} onChange={setQ} autoFocus={!onglet} placeholder="Député, texte, commission, question…" />}>
      {q.trim().length < 2 ? (
        <>
          <Section>
            <H2>Essayez</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{EXEMPLES.map((e) => <Chip key={e} onPress={() => setQ(e)}>{e}</Chip>)}</View>
          </Section>
          <Section>
            <H2>Accès directs</H2>
            <Card>
              {[['Annuaire des députés', 'Par nom, département, groupe, commission ou fonction', '/deputes'], ['Annuaire des commissions', 'Rôle, membres, réunions, replays', '/commissions'], ['Toutes les notions en clair', '49.3, CMP, navette…', '/comprendre/seance-publique']].map(([t, d, l]) => (
                <Pressable key={l} accessibilityRole="link" onPress={() => go(l)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
                  <View style={{ flex: 1 }}><T1 style={{ fontSize: 15 }}>{t}</T1><T3>{d}</T3></View><Icon name="next" size={16} />
                </Pressable>
              ))}
            </Card>
          </Section>
          <T3>Vous pouvez poser une question : « textes sur lesquels tel député a voté contre », « dernières questions écrites de tel député », « prochaine réunion de la commission des lois »… Les fautes de frappe, les accents et les sigles (PLF, PLFSS, CMP, QAG) sont compris.</T3>
        </>
      ) : null}

      {r.intention ? (
        <Pressable accessibilityRole="button" onPress={() => go(r.intention!.lien)}>
          <Card style={{ padding: 16, gap: 6, borderColor: c.acc, borderWidth: 2 }}>
            <Kicker color={c.acc}>Réponse</Kicker>
            <Text style={{ fontFamily: F.serifX, fontSize: 20, lineHeight: 24, color: c.ink }}>{r.intention.titre}</Text>
            {r.intention.detail ? <T2>{r.intention.detail}</T2> : null}
            <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{`${r.intention.action} →`}</Text>
          </Card>
        </Pressable>
      ) : null}

      {r.deputes.length ? <Section><H2>Députés</H2><Card>{r.deputes.map((d, i) => <DeputeRow key={d.id} d={d} last={i === r.deputes.length - 1} />)}</Card></Section> : null}
      {r.textes.length ? <Section><H2>Textes</H2><Card>{r.textes.map((t) => <Lien key={t.id} titre={t.titre} detail={t.detail} lien={`/texte/${t.id}`} />)}</Card></Section> : null}
      {r.commissions.length ? <Section><H2>Commissions</H2><Card>{r.commissions.map((o) => <Lien key={o.id} titre={o.nom} lien={`/organe/${o.id}`} />)}</Card></Section> : null}
      {r.scrutins.length ? <Section><H2>Scrutins récents</H2><Card>{r.scrutins.map((s) => <Lien key={s.numero} titre={s.objet.charAt(0).toUpperCase() + s.objet.slice(1)} detail={s.date.split('-').reverse().join('/')} lien={`/scrutin/${s.numero}`} />)}</Card></Section> : null}
      {r.actualites.length ? <Section><H2>Actualités</H2><Card>{r.actualites.map((f) => <Lien key={f.id} titre={f.titre} detail={f.date.split('-').reverse().join('/')} lien={`/evenement/${f.id}`} />)}</Card></Section> : null}
      {r.notions.length ? <Section><H2>En clair</H2><Card>{r.notions.map((n) => <Lien key={n.cle} titre={n.titre} lien={`/comprendre/${n.cle}`} />)}</Card></Section> : null}
      {rien ? <Card style={{ padding: 16 }}><T2>Aucun résultat. Essayez un nom de député, un mot du titre d’un texte ou le nom d’une commission. Les amendements et questions se consultent depuis la fiche de leur auteur.</T2></Card> : null}
    </Screen>
  );
}

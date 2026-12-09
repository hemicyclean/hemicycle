import { EnClair } from '@/components/comprendre';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Empty, ReunionItem } from '@/components/items';
import { Button, Card, Chip, Dot, Grow, H2, Icon, Kicker, Pill, Row, Screen, Section, SourceLine, Stat, T1, T2, T3, Title, VoteBar } from '@/components/ui';
import { ETAPES, THEME_COULEUR } from '@/data/demo';
import { formatJour, useData } from '@/data/store';
import type { Texte } from '@/data/types';
import { F, HEMI, useTheme } from '@/theme';

const dateLongue = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const ilYa = (iso: string) => { const j = Math.round((Date.now() - new Date(iso + 'T12:00:00').getTime()) / 86400000); return j <= 0 ? ' (aujourd’hui)' : j === 1 ? ' (hier)' : ` (il y a ${j} jours)`; };

const ONGLETS = [['apercu', 'Vue d’ensemble'], ['parcours', 'Parcours'], ['votes', 'Votes'], ['positions', 'Positions']] as const;
type Onglet = (typeof ONGLETS)[number][0];

export default function FicheTexte() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, suit, basculer } = useData();
  const [onglet, setOnglet] = useState<Onglet>('apercu');
  const t = data.textes.find((x) => x.id === id);
  if (!t) return <Screen back><Empty>Texte introuvable.</Empty></Screen>;
  const suivi = suit('textes', t.id);

  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('textes', t.id)}>{suivi ? 'Suivi' : 'Suivre ce texte'}</Button>}>
      <Section gap={10}>
        <Kicker color={THEME_COULEUR[t.theme] ?? undefined}>{t.theme === 'Législation' ? t.type : `${t.theme} · ${t.type}`}</Kicker>
        <Title size={30}>{t.titre}</Title>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Pill tone={t.tone}>{t.statut}</Pill>
          <T3>{`Étape ${t.etape + 1} sur 6 · ${ETAPES[t.etape]}`}</T3>
        </View>
        <SourceLine jeu="textes" />
      </Section>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {ONGLETS.map(([k, l]) => <Chip key={k} selected={onglet === k} onPress={() => setOnglet(k)}>{l}</Chip>)}
      </ScrollView>
      <EnClair texte={`${t.type} ${t.statut} ${t.derniereEtape?.libelle ?? ''}`} ia={`texte:${t.id}`} />
      {onglet === 'apercu' ? <Apercu t={t} onParcours={() => setOnglet('parcours')} /> : null}
      {onglet === 'parcours' ? <Parcours t={t} /> : null}
      {onglet === 'votes' ? <Votes t={t} /> : null}
      {onglet === 'positions' ? <Positions t={t} /> : null}
      {t.source ? <Button ghost small icon="doc" onPress={() => Linking.openURL(t.source!)}>Dossier sur le site de l’Assemblée</Button> : null}
      <T3>Texte intégral, articles et amendements arrivent dans une prochaine version.</T3>
    </Screen>
  );
}

function Apercu({ t, onParcours }: { t: Texte; onParcours: () => void }) {
  const c = useTheme();
  const { data } = useData();
  const prochaines = data.agenda.filter((e) => e.texte === t.id && e.date >= data.aujourdhui);
  return (
    <>
      {t.voteFinal ? (
        <Card style={{ padding: 18, gap: 10 }}>
          <Kicker>Vote solennel</Kicker>
          <Text style={{ fontFamily: F.serifX, fontSize: 30, color: c.ok }}>Adopté</Text>
          <VoteBar n={t.voteFinal} />
        </Card>
      ) : null}
      {t.amendements ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat value={t.amendements.toLocaleString('fr-FR')} label="amendements" color="#2E86C1" />
          {t.articles ? <Stat value={t.articles} label="articles" color="#E67E22" /> : null}
        </View>
      ) : null}
      {t.heuresDebat || t.prochainVote ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {t.heuresDebat ? <Stat value={t.heuresDebat} label="de débat prévues" color="#7D3C98" /> : null}
          {t.prochainVote ? <Stat value={t.prochainVote} label="prochaine étape" color="#C0392B" /> : null}
        </View>
      ) : null}
      {t.resume ? (
        <Section>
          <H2>En 30 secondes</H2>
          <Card style={{ padding: 18 }}><Text style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 25, color: c.ink }}>{t.resume}</Text></Card>
        </Section>
      ) : null}
      {t.objectifs.length ? <Section>
        <H2>Objectifs</H2>
        <Card>{t.objectifs.map((o, i) => (
          <Row key={o} last={i === t.objectifs.length - 1}>
            <Text style={{ fontFamily: F.ui8, fontSize: 24, width: 24, color: HEMI[i + 1] }}>{i + 1}</Text>
            <Grow><T1 style={{ fontSize: 15 }}>{o}</T1></Grow>
          </Row>
        ))}</Card>
      </Section> : null}
      {t.mesures.length ? <Section>
        <H2>Principales mesures</H2>
        <Card>{t.mesures.map((m, i) => {
          const [qui, quoi] = m.split(' : ');
          return <Row key={m} last={i === t.mesures.length - 1}><Grow><Kicker>{qui}</Kicker><T1 style={{ fontSize: 15 }}>{quoi}</T1></Grow></Row>;
        })}</Card>
      </Section> : null}
      <Section>
        <H2 right={<Chip onPress={onParcours}>Détail</Chip>}>État d’avancement</H2>
        <Card style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2, backgroundColor: c.soft }}>
            {ETAPES.map((e, i) => <View key={e} style={{ flex: 1, backgroundColor: i < t.etape ? c.ok : i === t.etape ? c.live : 'transparent' }} />)}
          </View>
          <T1>{`Étape actuelle : ${ETAPES[t.etape]}`}</T1>
          {t.derniereEtape ? <T2>{`Dernière étape franchie : ${t.derniereEtape.libelle.toLowerCase()}, le ${dateLongue(t.derniereEtape.date)}${ilYa(t.derniereEtape.date)}`}</T2> : <T2>{t.dates[t.etape] ? `Depuis le ${t.dates[t.etape]}` : ''}</T2>}
          <T1 style={{ fontSize: 15, color: t.prochainVote ? c.acc : c.mut }}>{t.prochainVote ? `Prochaine étape : ${t.prochainVote.charAt(0).toLowerCase() + t.prochainVote.slice(1)}` : 'Prochaine étape : pas encore annoncée'}</T1>
        </Card>
      </Section>
      <Section>
        <H2>Prochaines échéances</H2>
        {prochaines.length ? <Card>{prochaines.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === prochaines.length - 1} />)}</Card> : null}
        {t.delais ? <Delais t={t} /> : null}
        {!prochaines.length && !t.delais ? <Card><Empty>Aucune échéance annoncée pour l’instant.</Empty></Card> : null}
      </Section>
    </>
  );
}

function Delais({ t }: { t: Texte }) {
  if (!t.delais) return null;
  return (
    <Card>
      <Row><Grow><T1 style={{ fontSize: 15 }}>Amendements en commission</T1><T2>{t.delais.commission}</T2></Grow><Pill>{t.delais.commissionOuvert ? 'Ouvert' : 'Clos'}</Pill></Row>
      <Row last><Grow><T1 style={{ fontSize: 15 }}>Amendements en séance</T1><T2>{t.delais.seance}</T2></Grow><Pill>{t.delais.seanceOuvert ? 'Ouvert' : 'Clos'}</Pill></Row>
    </Card>
  );
}

function Parcours({ t }: { t: Texte }) {
  const c = useTheme();
  const { data } = useData();
  return (
    <>
      <Card style={{ padding: 16, paddingBottom: 4 }}>
        {ETAPES.map((e, i) => {
          const etat = i < t.etape ? 'ok' : i === t.etape ? 'now' : 'todo';
          return (
            <View key={e} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: etat === 'now' ? 6 : 2, borderColor: etat === 'ok' ? c.ok : etat === 'now' ? c.live : c.line, backgroundColor: etat === 'ok' ? c.ok : c.card, alignItems: 'center', justifyContent: 'center' }}>
                  {etat === 'ok' ? <Icon name="check" size={12} color="#fff" width={3} /> : null}
                </View>
                {i < ETAPES.length - 1 ? <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: etat === 'ok' ? c.ok : c.line }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: 16, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T1 style={{ fontSize: 15, color: etat === 'todo' ? c.mut : c.ink, flexShrink: 1 }}>{e}</T1>
                  <T3 color={etat === 'now' ? c.live : undefined}>{t.dates[i] ? (etat === 'now' ? `depuis le ${t.dates[i]}` : `le ${t.dates[i]}`) : ''}</T3>
                </View>
                {etat === 'now' && t.prochainVote ? <T2>{`Prochaine étape : ${t.prochainVote.charAt(0).toLowerCase() + t.prochainVote.slice(1)}`}</T2> : null}
                {i === 1 ? <Pill>{t.commissionResultat.resultat}</Pill> : null}
                {i === 1 ? <T3 color={c.acc}>{data.organes[t.commission]?.nom}</T3> : null}
              </View>
            </View>
          );
        })}
      </Card>
      {t.chronologie?.length ? (
        <Section>
          <H2>Chronologie officielle</H2>
          <Card>
            {[...t.chronologie].reverse().map((a, i, l) => (
              <View key={a.date + a.code + i} style={{ flexDirection: 'row', gap: 12, padding: 12, borderBottomWidth: i === l.length - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
                <Text style={{ width: 92, fontFamily: F.ui7, fontSize: 13, color: c.ink2 }}>{new Date(a.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <T1 style={{ fontSize: 14 }}>{(/^SN/.test(a.code) ? 'Sénat · ' : /^CMP/.test(a.code) ? 'CMP · ' : /^AN/.test(a.code) ? 'Assemblée · ' : '') + (a.libelle || a.code)}</T1>
                  {a.statut ? <T3>{a.statut}</T3> : null}
                </View>
              </View>
            ))}
          </Card>
          <T3>Actes du dossier législatif officiel, à l’Assemblée et au Sénat.</T3>
        </Section>
      ) : null}
      <Section>
        <H2>Délais de dépôt des amendements</H2>
        {t.delais ? <Delais t={t} /> : <Card><Empty>Pas encore annoncés.</Empty></Card>}
        <T3>Règle générale : jusqu’au 3e jour ouvrable avant le début de l’examen, à 17h, en commission comme en séance. Les textes budgétaires ont leurs propres délais.</T3>
      </Section>
    </>
  );
}

function Votes({ t }: { t: Texte }) {
  const c = useTheme();
  const { data } = useData();
  const sc = data.scrutins.filter((s) => s.texte === t.id);
  return (
    <>
      <SourceLine jeu="votes" />
      <Section>
        <H2>Scrutins publics</H2>
        {sc.length ? sc.map((s) => (
          <Card key={s.id} style={{ padding: 18, gap: 12 }}>
            <Kicker>{formatJour(s.date, data.aujourdhui)}</Kicker>
            <T1 style={{ fontSize: 18 }}>{s.objet}</T1>
            <Text style={{ fontFamily: F.serifX, fontSize: 30, color: s.resultat === 'Adopté' ? c.ok : c.live }}>{s.resultat}</Text>
            <VoteBar n={s.decompte} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
              {data.groupes.filter((g) => s.groupes[g.id]).map((g) => (
                <View key={g.id} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 }}>
                  <Dot color={g.couleur} /><Text numberOfLines={1} style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, color: c.ink2 }}>{g.abrege || g.nom}</Text>
                  <Pill>{s.groupes[g.id] === 'Partagé' ? 'Abstention' : s.groupes[g.id] ?? '—'}</Pill>
                </View>
              ))}
            </View>
          </Card>
        )) : <Card><Empty>Aucun scrutin public sur ce texte pour l’instant.</Empty></Card>}
      </Section>
      <Section>
        <H2>Vote en commission</H2>
        <Card style={{ padding: 18, gap: 8 }}>
          <T2>{`${data.organes[t.commission]?.nom} · ${t.commissionResultat.date}`}</T2>
          <Text style={{ fontFamily: F.serifX, fontSize: 24, color: t.commissionResultat.resultat === 'Rejeté' ? c.live : t.commissionResultat.resultat === 'En cours' ? c.acc : c.ok }}>
            {t.commissionResultat.resultat === 'En cours' ? 'Examen en cours' : t.commissionResultat.resultat}
          </Text>
        </Card>
      </Section>
    </>
  );
}

function Positions({ t }: { t: Texte }) {
  const { data } = useData();
  return (
    <Section>
      <H2>Positions politiques</H2>
      <T3>{t.voteFinal ? 'D’après le scrutin public' : 'D’après la discussion générale, les motions et les amendements déposés'}</T3>
      {!Object.keys(t.positions).length ? <Card><Empty>Pas encore de vote public sur ce texte : les positions apparaîtront après le premier scrutin.</Empty></Card> : null}
      {data.groupes.filter((g) => t.positions[g.id]).map((g) => {
        const [p, n] = t.positions[g.id];
        return (
          <Card key={g.id} style={{ padding: 16, gap: 8, borderTopWidth: 4, borderTopColor: g.couleur }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T1>{g.nom}</T1><Pill>{p}</Pill></View>
            <T2 style={{ fontSize: 15 }}>{n}</T2>
          </Card>
        );
      })}
    </Section>
  );
}


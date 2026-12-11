import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CarteTermine, CarteUne, LigneDossier, LigneInfo } from '@/components/Actu';
import { go } from '@/components/items';
import { BadgeStatut } from '@/components/Journee';
import { Card, Chip, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { Verification } from '@/components/Verification';
import { useActualites, type Evenement } from '@/data/actualites';
import { libelleCompte, STATUTS_TEXTE, useJournee, type StatutTexte } from '@/data/journee';
import { useData, versDate } from '@/data/store';
import { maintenantParis } from '@/data/direct';
import { useDossiersActu } from '@/data/useDossiersActu';
import { useElementsSuivis } from '@/data/suivis';
import { F, useTheme } from '@/theme';

const COULEUR: Record<Evenement['type'], string> = { niche: '#8E44AD', censure: '#C0392B', budget: '#1F3A93', seance: '#5D6D7E', '493': '#C0392B' };
const ICONE: Record<Evenement['type'], string> = { niche: 'users', censure: 'bolt', budget: 'doc', seance: 'hemi', '493': 'bolt' };
const jourLong = (iso: string) => versDate(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Actualités, hiérarchisées automatiquement (data/dossiersActu.ts) :
 * À la une (1 à 3 sujets) · Aujourd’hui · À venir · Les jours précédents.
 * Aucun sujet n'apparaît dans deux rubriques.
 */
export default function Actualites() {
  const { data, profil } = useData();
  const auj = maintenantParis().date;
  const { une, enCours, infos, tous, plusTot } = useDossiersActu();
  const { evenements } = useActualites();
  const [tout, setTout] = useState(false);
  // Pour un député ou un collaborateur : ce qui touche ses textes suivis, à part de l'actualité générale.
  const suivis = useElementsSuivis().filter((e) => e.type === 'textes');
  const idsSuivis = new Set(suivis.map((e) => e.id));
  const pro = profil?.type === 'depute' || profil?.type === 'collaborateur';
  const pourVous = pro ? [...une, ...enCours].filter((d) => d.texteId && idsSuivis.has(d.texteId)) : [];
  const enCoursAffiches = enCours.filter((d) => !pourVous.includes(d));
  const infosJour = infos.filter((x) => x.date === auj);
  const infosAvant = infos.filter((x) => x.date < auj);
  const precedentes = evenements.filter((e) => e.date < auj);
  // La journée d'aujourd'hui n'est pas répétée en carte quand ses motions de censure sont déjà présentées.
  const jourAujourdhui = evenements.find((e) => e.date === auj && !((e.type === 'censure' || e.type === '493') && plusTot.length));
  const aVenir = evenements.filter((e) => e.date > auj).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 3);
  return (
    <Screen>
      <Section gap={4}>
        <Title size={30}>Actualités</Title>
        <T3>Classées par importance, puis par date. Chaque sujet n’apparaît qu’une fois.</T3>
      </Section>

      <Section gap={12}>
        <H2>À la une</H2>
        {une.length ? une.map((d, k) => <CarteUne key={d.id} d={d} auj={auj} premiere={k === 0} enfants={tous.filter((x) => d.enfants?.includes(x.id))} />) : <Card style={{ padding: 16 }}><T2>Pas d’événement majeur en ce moment.</T2></Card>}
      </Section>

      {plusTot.length ? (
        <Section gap={10}>
          <H2>Plus tôt dans la journée</H2>
          {plusTot.map((t) => <CarteTermine key={t.id} t={t} />)}
        </Section>
      ) : null}

      {pourVous.length ? (
        <Section gap={0}>
          <H2>Pour votre activité</H2>
          <T3 style={{ marginBottom: 4 }}>Vos textes suivis qui font l’actualité.</T3>
          <Card style={{ paddingHorizontal: 16, paddingVertical: 4 }}>{pourVous.map((d, k) => <LigneDossier key={d.id} d={d} auj={auj} derniere={k === pourVous.length - 1} />)}</Card>
        </Section>
      ) : null}

      {infosJour.length || jourAujourdhui || !plusTot.length ? <Section gap={10}>
        <H2>Aujourd’hui</H2>
        {infosJour.length ? <Card style={{ paddingHorizontal: 16, paddingVertical: 2 }}>{infosJour.map((x, k) => <LigneInfo key={x.id} i={x} auj={auj} derniere={k === infosJour.length - 1} />)}</Card> : null}
        {jourAujourdhui ? <CarteEvenement e={jourAujourdhui} /> : !infosJour.length && !plusTot.length ? <Card style={{ padding: 16 }}><T2>Pas d’autre événement aujourd’hui.</T2></Card> : null}
      </Section> : null}

      {aVenir.length || enCoursAffiches.length ? (
        <Section gap={10}>
          <H2>À venir</H2>
          {enCoursAffiches.length ? <Card style={{ paddingHorizontal: 16, paddingVertical: 2 }}>{enCoursAffiches.map((d, k) => <LigneDossier key={d.id} d={d} auj={auj} derniere={k === enCoursAffiches.length - 1} />)}</Card> : null}
          {aVenir.map((e) => <CarteEvenement key={e.date} e={e} />)}
        </Section>
      ) : null}

      <Section gap={10}>
        <H2>Les jours précédents</H2>
        {infosAvant.length ? <Card style={{ paddingHorizontal: 16, paddingVertical: 2 }}>{infosAvant.slice(0, 8).map((x, k, l) => <LigneInfo key={x.id} i={x} auj={auj} derniere={k === l.length - 1} />)}</Card> : null}
        {(tout ? precedentes : precedentes.slice(0, 5)).map((e) => <CarteEvenement key={e.date} e={e} />)}
        {precedentes.length > 5 ? <Chip selected={false} onPress={() => setTout(!tout)}>{tout ? 'Réduire' : `Toutes les archives (${precedentes.length} journées)`}</Chip> : null}
      </Section>
      <Verification compact />
    </Screen>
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
        <Text style={{ fontFamily: F.serifX, fontSize: 19, lineHeight: 24, color: c.ink }}>{e.titre}</Text>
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

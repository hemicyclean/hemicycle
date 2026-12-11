/**
 * Un dossier d'actualité : l'essentiel en haut, les questions qu'on se pose, la frise,
 * chaque recours au 49.3 avec ses propres motions, et les sources.
 */
import { useSeuilCensure } from '@/data/useSeuil';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Frise, LigneSousDossier, PastilleEtat, PastilleMotion } from '@/components/Actu';
import { Empty, go } from '@/components/items';
import { Card, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { jourEnClair, STATUTS_MOTION } from '@/data/dossiersActu';
import { NOTIONS } from '@/data/glossaire';
import { useDossiersActu } from '@/data/useDossiersActu';
import { derniereSynchro } from '@/data/veille';
import { F, useTheme } from '@/theme';

const RANG = (n: number) => (n === 1 ? '1er' : `${n}e`);
const ISSUE: Record<string, string> = {
  'depot-annonce': 'Motions annoncées, dépôt officiel pas encore publié',
  'delai-depot': 'Délai de dépôt des motions (24 h)', 'motions-deposees': 'Motion déposée, vote à fixer', 'motions-a-voter': 'Motions à voter',
  'votes-en-cours': 'Votes en cours', 'resultat-attendu': 'Résultat pas encore publié', rejetees: 'Motions rejetées', adoptee: 'Motion adoptée', 'sans-motion': 'Pas de motion',
};

export default function DossierActu() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tous } = useDossiersActu();
  const auj = maintenantParis().date;
  const [ouverte, setOuverte] = useState<number | null>(null);
  const seuil = useSeuilCensure();
  const d = tous.find((x) => x.id === id);
  if (!d) return <Screen back><Empty>Ce dossier n’est plus d’actualité. Retrouvez-le dans les actualités précédentes.</Empty></Screen>;
  const notions = d.notions.map((k) => NOTIONS.find((n) => n.cle === k)).filter((n): n is NonNullable<typeof n> => !!n);
  return (
    <Screen back>
      <Section gap={8}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <PastilleEtat etat={d.etat} libelle={d.statut} />
          <Kicker style={{ flex: 1 }}>{d.nom}</Kicker>
        </View>
        <Title size={26}>{d.titre}</Title>
        <T2>{d.resume}</T2>
      </Section>

      {d.prochaine ? (
        <Card style={{ padding: 16, gap: 4, backgroundColor: '#14213D', borderColor: '#14213D' }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 11, letterSpacing: 1.2, color: '#C9CFDD' }}>PROCHAINE ÉTAPE</Text>
          <Text style={{ fontFamily: F.serifX, fontSize: 20, lineHeight: 25, color: '#FFFFFF' }}>{`${jourEnClair(d.prochaine.date, auj).replace(/^./, (x) => x.toUpperCase())}${d.prochaine.heure ? `, ${d.prochaine.heure.replace('h00', ' h')}` : ''}`}</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 15, color: '#F4F2EC' }}>{d.prochaine.libelle}</Text>
        </Card>
      ) : null}

      {d.enfants?.length ? (
        <Section gap={8}>
          <H2>Le détail, texte par texte</H2>
          {tous.filter((x) => d.enfants!.includes(x.id)).map((e) => <LigneSousDossier key={e.id} d={e} />)}
        </Section>
      ) : null}

      {d.questions.length > 1 ? (
        <Section gap={0}>
          <H2>Vos questions</H2>
          <Card style={{ paddingHorizontal: 16, paddingVertical: 2 }}>
            {d.questions.slice(1).map((q, k, l) => (
              <Pressable key={q.q} accessibilityRole="button" accessibilityState={{ expanded: ouverte === k }} onPress={() => setOuverte(ouverte === k ? null : k)}
                style={{ paddingVertical: 13, gap: 6, borderBottomWidth: k === l.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ flex: 1, fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{q.q}</Text>
                  <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.acc }}>{ouverte === k ? '−' : '+'}</Text>
                </View>
                {ouverte === k ? <T2>{q.r}</T2> : null}
              </Pressable>
            ))}
          </Card>
        </Section>
      ) : null}

      {d.frise.length ? (
        <Section gap={10}>
          <H2>La chronologie</H2>
          <Card style={{ padding: 16 }}><Frise etapes={d.frise} auj={auj} /></Card>
        </Section>
      ) : null}

      {d.recours.length ? (
        <Section gap={10}>
          <H2>{d.recours.length > 1 ? `Les ${d.recours.length} recours au 49.3` : 'Le recours au 49.3'}</H2>
          {[...d.recours].reverse().map((r) => (
            <Card key={r.rang} style={{ padding: 14, gap: 6 }}>
              <Kicker>{`${RANG(r.rang)} recours${r.lecture ? ` · ${r.lecture}` : ''}`}</Kicker>
              <Text style={{ fontFamily: F.ui8, fontSize: 16, color: c.ink }}>{`${r.objet ? r.objet.replace(/^./, (x) => x.toUpperCase()) : 'Objet précis non publié dans l’ordre du jour'}`}</Text>
              <T3>{`${r.engagement ? `Engagé ${jourEnClair(r.engagement.date, auj, true)}${r.engagement.source === 'annonce' ? ' (annoncé en séance)' : ''}` : 'Date d’engagement pas encore publiée'} · ${ISSUE[r.issue]}`}</T3>
              {r.motions.map((m) => (
                <Pressable key={m.id} accessibilityRole="link" onPress={() => go(`/motion/${encodeURIComponent(m.id)}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.soft }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.ink }}>{m.auteurs ? `Motion de ${m.auteurs}` : `Motion n° ${m.rang} · auteurs pas encore publiés`}</Text>
                    {m.groupes?.length || m.signataires ? <T3>{[m.groupes?.join(', '), m.signataires ? `${m.signataires} signataires` : ''].filter(Boolean).join(' · ')}</T3> : null}
                    <PastilleMotion statut={m.statut} />
                  </View>
                  {m.scrutin ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: m.scrutin.adoptee ? '#1E8449' : '#C0392B' }}>{`${m.scrutin.pour} / ${seuil}`}</Text> : <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.acc }}>›</Text>}
                </Pressable>
              ))}
              {r.motions[0] && !r.motions[0].scrutin ? <T3>{STATUTS_MOTION[r.motions[0].statut].explication}</T3> : null}
            </Card>
          ))}
        </Section>
      ) : null}

      {notions.length ? (
        <Section gap={8}>
          <H2>Comprendre</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {notions.map((n) => (
              <Pressable key={n.cle} accessibilityRole="link" onPress={() => go(`/comprendre/${n.cle}`)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.acc }}>
                <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc }}>{n.titre}</Text>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}

      {d.sources.length ? (
        <Section gap={8}>
          <H2>Sources officielles</H2>
          <Card>
            {d.sources.map((s, k) => (
              <Pressable key={s.url} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(s.url)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderBottomWidth: k === d.sources.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
                <Icon name="doc" size={18} color={c.acc} />
                <Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, color: c.acc }}>{s.titre}</Text>
              </Pressable>
            ))}
          </Card>
          {(() => {
            const r = d.recours[d.recours.length - 1];
            const h = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ') : null);
            return r ? (
              <Card style={{ padding: 14, gap: 4 }}>
                <Kicker>Provenance des informations</Kicker>
                <T3>{`Événement : ${r.engagement ? `${jourEnClair(r.engagement.date, auj, true)}${r.engagement.moment ? `, ${r.engagement.moment}` : ''} (heure exacte non publiée)` : 'date non publiée'}`}</T3>
                <T3>{`Partie du texte : ${r.objet ?? 'non publiée'}${r.sourceObjet ? ` (source : ${r.sourceObjet})` : ''}`}</T3>
                <T3>Publication officielle : heure non indiquée par l’Assemblée.</T3>
                <T3>{`Lu par Hémicycle : ${h(r.recupereLe) ?? 'non enregistré'}`}</T3>
                <T3>{`Dernière synchronisation de l’appli : ${h(derniereSynchro?.toISOString()) ?? 'pas encore'}`}</T3>
              </Card>
            ) : null;
          })()}
          {d.controles?.length ? <Card style={{ padding: 14, gap: 4 }}><Kicker>Contrôles automatiques</Kicker>{d.controles.map((x) => <T3 key={x}>{`• ${x}`}</T3>)}</Card> : null}
          <T3>Titre, résumé et ordre des sujets sont calculés automatiquement à partir de ces sources. Rien n’est ajouté qui n’y figure pas.</T3>
        </Section>
      ) : null}
    </Screen>
  );
}

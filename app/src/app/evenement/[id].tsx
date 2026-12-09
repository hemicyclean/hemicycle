import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { BoutonEnClair, ExplicationComplete } from '@/components/comprendre';
import { TexteExplique } from '@/components/Terme';
import { BoutonVideo, Empty, go, TexteRow } from '@/components/items';
import { Card, Dot, H2, Icon, Kicker, Pill, Row, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { useExplication } from '@/data/explications';
import { notionsDans } from '@/data/glossaire';
import { dateLongue, useData } from '@/data/store';
import type { Scrutin } from '@/data/types';
import { F, useTheme } from '@/theme';

/**
 * Fiche pédagogique d'un événement du fil (49.3, motion de censure, vote, séance…).
 * Avec l'IA activée : décryptage complet rédigé à partir des données officielles.
 * Sans IA : la fiche est construite uniquement à partir des faits officiels et des
 * explications de procédure, et dit clairement ce qui n'est pas disponible.
 */
export default function FicheEvenement() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useData();
  const f = [...data.fil, ...(data.filCommissions ?? [])].find((x) => x.id === id);
  const { explication } = useExplication(f ? `evt:${f.id}` : null);
  if (!f) return <Screen back><Empty>Cet événement n’est plus dans le fil.</Empty></Screen>;

  const t = f.texte ? data.textes.find((x) => x.id === f.texte) : undefined;
  const scrutinDuVote = f.id.startsWith('v') ? data.scrutins.find((s) => 'v' + s.id === f.id) : undefined;
  const scrutin: Scrutin | undefined = scrutinDuVote ?? (t ? data.scrutins.find((s) => s.texte === t.id) : undefined);
  const notions = notionsDans(f.titre + ' ' + (t?.titre ?? ''), 4);
  const reunion = f.reunion ? data.agenda.find((e) => e.uid === f.reunion) : undefined;
  const genre = /^49\.3/.test(f.titre) ? '49.3' : /censure/i.test(f.titre) ? 'Motion de censure' : f.type === 'vote' ? 'Vote' : f.type === 'seance' ? 'Séance publique' : 'Commission';

  return (
    <Screen back>
      <Section gap={6}>
        <Kicker color={f.important ? c.live : c.acc}>{`${genre} · ${dateLongue(f.date)}${f.heure ? ' à ' + f.heure : ''}`}</Kicker>
        <Title size={26}>{f.titre}</Title>
      </Section>

      {explication ? (
        <ExplicationComplete e={explication} contexte={`evt:${f.id}`} />
      ) : (
        <>
          <Section>
            <H2>Ce qui vient de se passer</H2>
            <TexteExplique texte={`${dateLongue(f.date)} : ${f.titre}.`} style={{ fontSize: 16, lineHeight: 23 }} />
          </Section>

          {notions.length ? (
            <Section>
              <H2>La procédure en clair</H2>
              {notions.slice(0, 2).map((n) => (
                <Card key={n.cle} style={{ padding: 16, gap: 8 }}>
                  <T1 style={{ fontSize: 16 }}>{n.titre}</T1>
                  <T2 style={{ fontSize: 15, lineHeight: 22, color: c.ink }}>{n.express}</T2>
                  <BoutonEnClair cle={n.cle} libelle="En savoir plus" />
                </Card>
              ))}
            </Section>
          ) : null}
        </>
      )}

      {t ? (
        <Section>
          <H2>Sur quel texte ?</H2>
          <Card><TexteRow t={t} last /></Card>
          <T2>{`Où en est-on : ${t.statut.toLowerCase()}${t.derniereEtape ? `, dernière étape le ${dateLongue(t.derniereEtape.date)} (${t.derniereEtape.libelle.toLowerCase()})` : ''}.`}</T2>
        </Section>
      ) : null}

      {!explication ? (
        <Section>
          <H2>Qui défend quoi ?</H2>
          {scrutin ? (
            <>
              <T2>{`Votes constatés lors du scrutin public du ${dateLongue(scrutin.date)} : ${scrutin.objet.charAt(0).toLowerCase() + scrutin.objet.slice(1)} (${scrutin.resultat.toLowerCase()}, ${scrutin.decompte[0]} pour, ${scrutin.decompte[1]} contre, ${scrutin.decompte[2]} abstentions).`}</T2>
              <Card>
                {data.groupes.map((g, i) => {
                  const p = scrutin.groupes[g.id];
                  return (
                    <Row key={g.id} last={i === data.groupes.length - 1}>
                      <Dot color={g.couleur} size={11} />
                      <Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 15, color: c.ink }}>{g.nom}</Text>
                      {p ? <Pill tone={p === 'Pour' ? 'pour' : p === 'Contre' ? 'contre' : 'part'}>{p === 'Partagé' ? 'Abstention / partagé' : p}</Pill> : <T3>Pas de position majoritaire</T3>}
                    </Row>
                  );
                })}
              </Card>
            </>
          ) : <T2>Aucun vote public n’a encore été enregistré sur ce sujet.</T2>}
          {scrutin?.numero ? <Pressable accessibilityRole="link" onPress={() => go(`/scrutin/${scrutin.numero}`)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Voir l’hémicycle et le vote de chaque député →</Text></Pressable> : null}
          <T3>Ces positions sont celles constatées dans les votes (position majoritaire de chaque groupe). Les déclarations et intentions de vote des groupes ne sont pas encore collectées automatiquement : aucune n’est présentée ici.</T3>
        </Section>
      ) : null}

      {!explication ? (
        <Section>
          <H2>Et maintenant ?</H2>
          <T2 style={{ fontSize: 15, lineHeight: 22, color: c.ink }}>
            {t?.prochainVote ? `Prochaine étape annoncée : ${t.prochainVote.charAt(0).toLowerCase() + t.prochainVote.slice(1)}${t.prochainVote.endsWith('.') ? '' : '.'}` : 'Aucune prochaine étape n’est encore annoncée dans l’agenda officiel.'}
            {genre === '49.3' ? ' Après un 49.3, les députés disposent de 24 heures pour déposer une motion de censure, votée au plus tôt 48 heures après son dépôt. Si aucune motion n’est adoptée, le texte est considéré comme adopté à cette lecture.' : ''}
            {genre === 'Motion de censure' ? (/adoptée/.test(f.titre) ? ' Une motion de censure adoptée oblige le Premier ministre à remettre la démission du Gouvernement.' : / rejetée/.test(f.titre) ? ' La motion ayant été rejetée, le Gouvernement reste en place ; si elle suivait un 49.3, le texte est considéré comme adopté à cette lecture.' : '') : ''}
          </T2>
          <T3>Les conséquences concrètes pour les Français seront détaillées par les décryptages automatiques, dès leur activation. Elles dépendent du texte finalement adopté et de ses décrets d’application.</T3>
        </Section>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        {f.videoUrl ? <BoutonVideo etat="replay" url={f.videoUrl} /> : null}
        {reunion ? <Pressable onPress={() => go(`/reunion/${reunion.uid}`)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Détail de la séance →</Text></Pressable> : null}
      </View>

      <Section>
        <H2>Sources officielles</H2>
        <Card>
          {[
            t ? ['Dossier législatif (Assemblée nationale)', t.source ?? `https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}`] : null,
            scrutin?.numero ? [`Scrutin public n° ${scrutin.numero} du ${dateLongue(scrutin.date)}`, `https://www.assemblee-nationale.fr/dyn/17/scrutins/${scrutin.numero}`] : null,
            f.videoUrl ? ['Vidéo officielle', f.videoUrl] : null,
          ].filter((x): x is string[] => !!x).map(([lib, url], i, a) => (
            <Pressable key={url} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(url)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderBottomWidth: i === a.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
              <Icon name="doc" size={18} color={c.acc} />
              <Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, color: c.acc }}>{lib}</Text>
            </Pressable>
          ))}
        </Card>
        <T3>{`Données officielles de l’Assemblée nationale, mises à jour à ${data.maintenant}.`}</T3>
      </Section>
    </Screen>
  );
}

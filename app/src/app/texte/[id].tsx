import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { situationTexte } from '@/data/situation';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { BoutonEnClair, MentionIA } from '@/components/comprendre';
import { Portrait } from '@/components/deputes';
import { BarreVotes, Hemicycle } from '@/components/Hemicycle';
import { Empty, go } from '@/components/items';
import { TexteExplique } from '@/components/Terme';
import { Button, Card, H2, Icon, Kicker, Pill, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { useDirect } from '@/data/direct';
import { useExplication } from '@/data/explications';
import { etapesDuTexte, quandVote, type Etape } from '@/data/parcours';
import { useEstimationSeance } from '@/components/DerouleSeance';

const hmEst = (m: number) => `${Math.floor(m / 60) % 24}h${String(Math.round(m % 60)).padStart(2, '0')}`;
import { normaliser, useData, useFichier } from '@/data/store';
import { F, useTheme, lisible } from '@/theme';
import { NATURES, type DetailScrutin } from '@/data/scrutins';
import { HemicycleReel, votesDepuisDetail } from '@/components/HemicycleReel';

interface FichierScrutins { colonnes: string[]; lignes: (string | number)[][] }
const COULEUR_LIEU: Record<string, string> = { AN: '#1F3A93', SN: '#C0392B', CMP: '#7D3C98', CC: '#5D6D7E', JO: '#1E8449', '': '#5D6D7E' };
const fr = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Fiche d'un texte de loi, dans l'ordre : statut, résumé, prochaine échéance, parcours,
 * mesures, conséquences, qui défend quoi, votes, sources.
 */
export default function FicheTexte() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, suit, basculer, reglerNotif, notifs } = useData();
  const direct = useDirect();
  const t = data.textes.find((x) => x.id === id);
  const { explication } = useExplication(t ? `texte:${t.id}` : null);
  const hist = useFichier<FichierScrutins>('scrutins.json');
  const [etapeOuverte, setEtapeOuverte] = useState<Etape | null>(null);

  const scrutins = useMemo(() => {
    if (!t || !hist.donnees) return [];
    const k = Object.fromEntries(hist.donnees.colonnes.map((x, i) => [x, i]));
    const nn = (x: string) => normaliser(x).replace(/[^a-z0-9]+/g, ' ').trim();
    const nt = nn(t.titre);
    return hist.donnees.lignes.filter((l) => l[k.dossier] === t.id || (String(l[k.titreDossier] ?? '') && nn(String(l[k.titreDossier])) === nt)).map((l) => ({ numero: Number(l[k.numero]), date: String(l[k.date]), objet: String(l[k.objet]), resultat: String(l[k.resultat]), categorie: String(l[k.categorie] ?? 'autre') }));
  }, [t, hist.donnees]);
  const voteRef = scrutins.find((s) => s.categorie === 'ensemble') ?? scrutins[0];
  const detail = useFichier<DetailScrutin>(voteRef ? `scrutins/${voteRef.numero}.json` : null);

  const est = useEstimationSeance();
  const expose = useFichier<{ extrait: string; source: string }>(t?.texteInitial ? `memoire/exposes/${t.texteInitial}.json` : null).donnees;
  if (!t) return <Screen back><Empty>Ce texte n’est pas dans Hémicycle (seuls les textes actifs ces 90 derniers jours y figurent).</Empty></Screen>;
  const suivi = suit('textes', t.id);
  const enDirect = !!direct.seance?.examenEnCours && direct.seance.dossier === t.id;
  const q = quandVote(t, data, enDirect);
  // Estimation du jour (dérouleur) : heure de début et de fin probable de l'examen de ce texte.
  const estT = est?.textes.find((x) => x.dossier === t.id);
  const etapes = etapesDuTexte(t, data);
  const section = (re: RegExp) => explication?.sections.find((s) => re.test(s.titre))?.texte;
  const aVerti = suivi && (notifs[`textes:${t.id}`]?.votes ?? true);
  const auteurs = (t.origine?.auteurs ?? []).map((a) => data.deputes.find((d) => d.id === a)).filter((d): d is NonNullable<typeof d> => !!d);
  const promulgue = (t.chronologie ?? []).some((a) => a.code.startsWith('PROM'));
  const sit = situationTexte(t, data.journees ?? []);
  const retire = /^Retiré/.test(sit.ou);
  const NonDispo = ({ quoi }: { quoi: string }) => <T3>{`${quoi} : analyse non encore disponible. Elle sera rédigée automatiquement à partir du texte officiel dès l’activation des décryptages ; en attendant, consultez le dossier officiel.`}</T3>;

  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('textes', t.id)}>{suivi ? 'Suivi' : 'Suivre'}</Button>}>
      {/* 1. Titre et statut */}
      <Section gap={8}>
        <Kicker>{t.type}{t.procedureAcceleree ? ' · procédure accélérée' : ''}</Kicker>
        <Title size={27}>{t.titre}</Title>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Pill tone={retire ? 'neutral' : t.tone}>{retire ? 'Retiré de l’ordre du jour' : t.statut}</Pill>
          <Pill tone={promulgue ? 'done' : sit.niveau === 'definitif' ? 'live' : 'neutral'}>{promulgue ? 'Loi promulguée' : sit.niveau === 'definitif' ? 'Adopté définitivement · pas encore promulgué' : 'Pas encore applicable'}</Pill>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <T3>À l’origine :</T3>
          {t.origine?.gouvernement ? <T2>le Gouvernement (projet de loi)</T2> : auteurs.length ? auteurs.map((d) => (
            <Pressable key={d.id} accessibilityRole="link" onPress={() => go(`/depute/${d.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Portrait d={d} size={22} /><Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc }}>{d.nom}</Text>
            </Pressable>
          )) : <T2>{/proposition/i.test(t.type) ? 'un ou plusieurs parlementaires' : 'non précisé'}</T2>}
        </View>
      </Section>

      {/* L'essentiel, en trois questions */}
      <Card style={{ padding: 16, gap: 10 }}>
        {[['Où en est-il ?', sit.ou], ['Qu’est-ce qui a été voté ?', sit.vote], ['Est-il applicable ?', sit.applicable]].map(([q, r]) => (
          <View key={q} style={{ gap: 2 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.mut }}>{q}</Text>
            <T1 style={{ fontSize: 15, lineHeight: 21 }}>{r}</T1>
          </View>
        ))}
      </Card>

      {/* 2. Résumé */}
      <Section>
        <H2>De quoi parle ce texte ?</H2>
        {explication ? (
          <Card style={{ padding: 16, gap: 8 }}>
            <T1 style={{ fontSize: 16, lineHeight: 23 }}>{explication.express}</T1>
            {section(/pourquoi/i) ? <T2 style={{ color: c.ink }}>{section(/pourquoi/i)}</T2> : null}
            <MentionIA e={explication} />
          </Card>
        ) : expose?.extrait ? (
          <Card style={{ padding: 16, gap: 8 }}>
            <Kicker>Pourquoi est-il proposé ? · selon ses auteurs</Kicker>
            <TexteExplique texte={expose.extrait} />
            <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(expose.source)}><Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Extrait de l’exposé des motifs officiel ↗</Text></Pressable>
            <T3>Ce sont les arguments des auteurs du texte, pas une analyse neutre. Le résumé neutre rédigé par l’IA s’affichera ici quand les décryptages seront activés.</T3>
          </Card>
        ) : <Card style={{ padding: 16, gap: 6 }}><T2>{`${t.type}${t.origine?.gouvernement ? ' présenté par le Gouvernement' : ''}. ${sit.ou}`}</T2><NonDispo quoi="Résumé en langage courant" /></Card>}
      </Section>

      {/* 3. Prochaine échéance : quand sera-t-il voté ? */}
      <Section>
        <H2>Quand sera-t-il voté ?</H2>
        <Pressable disabled={!q.reunion} onPress={() => q.reunion?.uid && go(`/reunion/${q.reunion.uid}`)}>
          <Card style={{ padding: 16, gap: 8, borderLeftWidth: 5, borderLeftColor: q.certitude === 'confirme' ? c.acc : q.certitude === 'acquis' ? c.ok : q.certitude === 'previsionnel' ? '#E67E22' : c.line }}>
            <Kicker color={q.certitude === 'confirme' ? c.acc : q.certitude === 'previsionnel' ? '#B9770E' : c.mut}>{{ confirme: 'Confirmé par l’ordre du jour', previsionnel: 'Prévisionnel', inconnu: 'Pas encore annoncé', acquis: 'Acquis' }[q.certitude]}</Kicker>
            {q.etape ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink2 }}>{`Étape en cours : ${q.etape}`}</Text> : null}
            <Text style={{ fontFamily: F.serifX, fontSize: 22, lineHeight: 26, color: c.ink }}>{q.titre}</Text>
            {q.estimation && q.certitude !== 'confirme' || (q.estimation && q.estimation.date !== q.quand?.date) ? (
              <View style={{ backgroundColor: c.soft, borderRadius: 12, padding: 10, gap: 2 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.6, color: c.mut, textTransform: 'uppercase' }}>Estimation du vote en séance</Text>
                <Text style={{ fontFamily: F.ui8, fontSize: 16, color: c.ink }}>{new Date(q.estimation!.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
                <T3>{q.estimation!.texte}</T3>
              </View>
            ) : null}
            <T2 style={{ color: c.ink }}>{q.detail}</T2>
            {q.nature || q.institution ? <T3>{[q.nature, q.institution].filter(Boolean).join(' · ')}</T3> : null}
            {q.reunion && !(q.calendrier && q.calendrier.length > 1) ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Voir la réunion →</Text> : null}
          </Card>
        </Pressable>
        {q.calendrier && q.calendrier.length > 1 ? (
          <Card>
            {q.calendrier.map((r, i) => (
              <Pressable key={r.reunion.uid ?? i} accessibilityRole="link" onPress={() => go(`/reunion/${r.reunion.uid}`)} style={{ flexDirection: 'row', gap: 12, padding: 13, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                <View style={{ width: 86 }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink, textTransform: 'capitalize' }}>{new Date(r.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                  <T3>{r.heure}</T3>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 13, color: r.lieu === 'Séance publique' ? lisible('#C0392B', c) : c.acc }}>{`${r.lieu}${r.eventuel ? ' · éventuellement' : ''}`}</Text>
                  <T2 numberOfLines={3}>{r.libelle}</T2>
                </View>
              </Pressable>
            ))}
          </Card>
        ) : null}
        {estT && estT.etat !== 'fini' ? (
          <Card style={{ padding: 16, gap: 8, borderLeftWidth: 5, borderLeftColor: c.live }}>
            <Kicker color={c.live}>{estT.etat === 'encours' ? 'En discussion · estimation' : 'Aujourd’hui · estimation'}</Kicker>
            {estT.fin === Infinity ? (
              <Text style={{ fontFamily: F.serifX, fontSize: 21, lineHeight: 26, color: c.ink }}>{`Examen probablement pas terminé avant ${hmEst(est!.FIN)}`}</Text>
            ) : (
              <Text style={{ fontFamily: F.serifX, fontSize: 21, lineHeight: 26, color: c.ink }}>{`${estT.etat === 'encours' ? 'Fin des débats' : `Début ≈ ${hmEst(estT.debut)} · fin`} vers ${hmEst(estT.fin)}`}</Text>
            )}
            <T2 style={{ color: c.ink }}>{estT.fin === Infinity
              ? (est!.niche ? 'La journée réservée s’arrête à minuit : si la discussion n’est pas terminée, le texte ne sera pas voté aujourd’hui.' : 'La séance pourrait être prolongée, ou la discussion reprendre lors d’une prochaine séance.')
              : `Le vote sur l’ensemble aurait lieu vers ${hmEst(estT.fin)}${estT.scrutin ? ', par scrutin public' : ''}, si les débats suivent le rythme prévu.`}</T2>
            <T3>{`Estimation Hémicycle : temps de parole publiés dans la feuille jaune, environ 2 minutes par amendement (${estT.amendements} sur ce texte), suspensions entre séances et fin de séance à minuit. Recalculée en direct.`}</T3>
          </Card>
        ) : null}
        {q.certitude !== 'acquis' ? (
          aVerti ? <T3 color={c.acc}>{'✓ Texte suivi : la date apparaîtra dans Mes suivis dès qu’elle sera publiée. (Les notifications sur le téléphone arrivent dans une prochaine étape.)'}</T3>
            : <Button small icon="mark" onPress={() => { if (!suivi) basculer('textes', t.id); reglerNotif(`textes:${t.id}`, { veille: true, direct: true, votes: true }); }}>{q.certitude === 'inconnu' ? 'M’avertir dès que la date est connue' : 'M’avertir avant le vote'}</Button>
        ) : null}
      </Section>

      {/* 4. Parcours législatif */}
      <Section>
        <H2>Son parcours</H2>
        <Card style={{ padding: 14 }}>
          {etapes.map((e, i) => <EtapeFrise key={e.cle} e={e} derniere={i === etapes.length - 1} onPress={() => setEtapeOuverte(e)} />)}
        </Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {[['Terminée', c.ok, 'solid'], ['En cours', c.live, 'solid'], ['Annoncée', c.acc, 'solid'], ['Éventuelle', c.mut, 'dashed']].map(([l, col, st]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: col, borderStyle: st as 'solid', backgroundColor: st === 'solid' && l !== 'Annoncée' ? col : 'transparent' }} /><T3>{l}</T3></View>
          ))}
        </View>
        <T3>Étapes reconstituées à partir des actes officiels du dossier. Touchez une étape pour l’explication.</T3>
      </Section>

      {/* 5 et 6. Mesures et conséquences */}
      <Section>
        <H2>Principales mesures</H2>
        {section(/prévoit|mesures/i) ? <Card style={{ padding: 16 }}><T2 style={{ color: c.ink, fontSize: 15, lineHeight: 22 }}>{section(/prévoit|mesures/i)}</T2></Card> : <NonDispo quoi="Principales mesures" />}
      </Section>
      <Section>
        <H2>Ce que cela changerait concrètement</H2>
        {section(/concrètement/i) ? (
          <Card style={{ padding: 16, gap: 8 }}>
            <T2 style={{ color: c.ink, fontSize: 15, lineHeight: 22 }}>{section(/concrètement/i)}</T2>
            <T3>{promulgue ? 'Le texte est une loi promulguée ; certaines mesures peuvent attendre leurs décrets.' : 'Mesures proposées : rien ne change tant que le texte n’est pas définitivement adopté et promulgué.'}</T3>
          </Card>
        ) : <NonDispo quoi="Conséquences concrètes" />}
      </Section>

      {/* 7. Qui défend quoi */}
      <Section>
        <H2>Qui défend quoi ?</H2>
        {voteRef && detail.donnees ? (
          <Pressable onPress={() => go(`/scrutin/${voteRef.numero}`)}>
            <Card style={{ padding: 14, gap: 10 }}>
              <Kicker>{`Vote constaté · ${(NATURES[detail.donnees.categorie] ?? NATURES.autre)[0]} · ${fr(detail.donnees.date)}`}</Kicker>
              <T1 style={{ fontSize: 15 }} numberOfLines={3}>{detail.donnees.objet.charAt(0).toUpperCase() + detail.donnees.objet.slice(1)}</T1>
              <HemicycleReel taille={300} nominatifs={votesDepuisDetail(detail.donnees)} date={detail.donnees.date} />
              {data.deputes.filter((d) => d.place).length > 500 ? null : <Hemicycle taille={300} groupes={detail.donnees.groupes.map((g) => { const i = data.groupes.find((x) => x.id === g.groupe); return { id: g.groupe, abrege: i?.abrege || g.groupe, nom: i?.nom ?? g.groupe, couleur: i?.couleur ?? '#999', sieges: g.membres || g.pour + g.contre + g.abstention + g.nonVotants, votes: { pour: g.pour, contre: g.contre, abstention: g.abstention, nonVotant: g.nonVotants } }; })} />}
              <BarreVotes votes={{ pour: detail.donnees.pour, contre: detail.donnees.contre, abstention: detail.donnees.abstention }} total={detail.donnees.pour + detail.donnees.contre + detail.donnees.abstention} />
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{`${detail.donnees.resultat} · voir le détail par groupe et par député →`}</Text>
            </Card>
          </Pressable>
        ) : <Card style={{ padding: 16 }}><T2>{hist.chargement ? 'Chargement des votes…' : 'Aucun vote public n’a encore eu lieu sur ce texte.'}</T2></Card>}
        <T3>Seules les positions constatées dans des votes sont présentées. Les positions annoncées par les groupes avant un vote ne sont pas encore collectées : aucune n’est inventée.</T3>
      </Section>

      {/* 8. Articles, amendements et scrutins */}
      <Section>
        <H2>Articles, amendements et scrutins</H2>
        <Card>
          {scrutins.length ? scrutins.slice(0, 8).map((s, i) => (
            <Pressable key={s.numero} accessibilityRole="link" onPress={() => go(`/scrutin/${s.numero}`)} style={{ padding: 12, gap: 3, borderBottomWidth: i === Math.min(8, scrutins.length) - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
              <T3>{`${fr(s.date)} · ${(NATURES[s.categorie] ?? NATURES.autre)[0].toLowerCase()} · ${s.resultat.toLowerCase()}`}</T3>
              <T1 style={{ fontSize: 14 }} numberOfLines={2}>{s.objet.charAt(0).toUpperCase() + s.objet.slice(1)}</T1>
            </Pressable>
          )) : <Empty>Pas de scrutin public sur ce texte.</Empty>}
        </Card>
        {scrutins.length > 8 ? <T3>{`${scrutins.length} scrutins publics au total sur ce texte.`}</T3> : null}
        {t.amendements ? <T2>{`${t.amendements.toLocaleString('fr-FR')} amendements déposés.`}</T2> : null}
        <T3>La lecture article par article et la liste des amendements de chaque texte arrivent dans une prochaine version.</T3>
      </Section>

      {/* 9. Sources */}
      <Section>
        <H2>Sources officielles</H2>
        <Card>
          <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(t.source ?? `https://www.assemblee-nationale.fr/dyn/17/dossiers/${t.id}`)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14 }}>
            <Icon name="doc" size={18} color={c.acc} /><Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, color: c.acc }}>Dossier législatif (Assemblée nationale) : texte, rapports, comptes rendus</Text>
          </Pressable>
        </Card>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <BoutonEnClair cle="navette" libelle="Comment une loi est votée" />
          {t.procedureAcceleree ? <BoutonEnClair cle="procedure-acceleree" /> : null}
        </View>
        <T3>{`Données officielles de l’Assemblée nationale, mises à jour à ${data.maintenant}.`}</T3>
      </Section>

      <Modal visible={!!etapeOuverte} transparent animationType="slide" onRequestClose={() => setEtapeOuverte(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setEtapeOuverte(null)} accessibilityLabel="Fermer" />
        {etapeOuverte ? (
          <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '80%' }}>
            <ScrollView contentContainerStyle={{ padding: 18, gap: 10, paddingBottom: 36 }}>
              <Kicker color={COULEUR_LIEU[etapeOuverte.lieu]}>{{ faite: 'Étape terminée', actuelle: 'Étape en cours', confirmee: 'Étape annoncée', eventuelle: 'Étape éventuelle' }[etapeOuverte.etat]}</Kicker>
              <Text style={{ fontFamily: F.serifX, fontSize: 22, color: c.ink }}>{etapeOuverte.titre}</Text>
              <T2 style={{ color: c.ink, fontSize: 15 }}>{etapeOuverte.explication}</T2>
              {etapeOuverte.actes.length ? (
                <View style={{ gap: 4 }}>
                  <Kicker>Ce qui s’est passé</Kicker>
                  {etapeOuverte.actes.map((a, i) => <T2 key={i}>{`${fr(a.date)} : ${a.libelle}${a.statut ? ` (${a.statut})` : ''}`}</T2>)}
                </View>
              ) : null}
              {etapeOuverte.reunion ? <Pressable onPress={() => { const u = etapeOuverte.reunion?.uid; setEtapeOuverte(null); if (u) go(`/reunion/${u}`); }}><Text style={{ fontFamily: F.ui8, color: c.acc }}>{`Prochaine réunion : ${fr(etapeOuverte.reunion.date)} à ${etapeOuverte.reunion.heure} →`}</Text></Pressable> : null}
              {(() => { const i = etapes.findIndex((x) => x.cle === etapeOuverte.cle); const n = etapes[i + 1]; return n ? <View style={{ gap: 4 }}><Kicker>Et ensuite ?</Kicker><T2>{`${n.titre} : ${n.explication}`}</T2></View> : null; })()}
              {etapeOuverte.notion ? <BoutonEnClair cle={etapeOuverte.notion} libelle="Comprendre cette étape" /> : null}
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </Screen>
  );
}

function EtapeFrise({ e, derniere, onPress }: { e: Etape; derniere: boolean; onPress: () => void }) {
  const c = useTheme();
  const { data } = useData();
  const couleur = e.etat === 'faite' ? c.ok : e.etat === 'actuelle' ? c.live : e.etat === 'confirmee' ? c.acc : c.mut;
  const plein = e.etat === 'faite' || e.etat === 'actuelle';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${e.titre}, ${e.etat}`} onPress={onPress} style={{ flexDirection: 'row', gap: 12, minHeight: 54 }}>
      <View style={{ alignItems: 'center', width: 22 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: couleur, borderStyle: e.etat === 'eventuelle' ? 'dashed' : 'solid', backgroundColor: plein ? couleur : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {e.etat === 'faite' ? <Icon name="check" size={11} color="#fff" width={3} /> : null}
        </View>
        {!derniere ? <View style={{ flex: 1, width: 2, backgroundColor: e.etat === 'faite' ? c.ok : c.line, marginVertical: 2 }} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: 12, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {e.lieu ? <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, backgroundColor: COULEUR_LIEU[e.lieu] + '22' }}><Text style={{ fontFamily: F.ui8, fontSize: 10, color: lisible(COULEUR_LIEU[e.lieu], c) }}>{{ AN: 'ASSEMBLÉE', SN: 'SÉNAT', CMP: 'CMP', CC: 'CONSEIL CONST.', JO: 'JOURNAL OFFICIEL', '': '' }[e.lieu]}</Text></View> : null}
          {e.etat === 'actuelle' ? <Text style={{ fontFamily: F.ui8, fontSize: 11, color: c.live }}>{e.sousEtat ? `EN COURS · ${e.sousEtat.toUpperCase()}` : 'EN COURS'}</Text> : null}
        </View>
        <Text style={{ fontFamily: e.etat === 'eventuelle' ? F.ui6 : F.ui8, fontSize: 15, color: e.etat === 'eventuelle' ? c.ink2 : c.ink }}>{e.titre}</Text>
        <T3>{e.debut ? (e.fin && e.fin !== e.debut ? `du ${fr(e.debut)} au ${fr(e.fin)}` : (e.etat === 'confirmee' ? 'annoncée le ' : e.etat === 'actuelle' ? 'depuis le ' : 'le ') + fr(e.debut)) : e.etat === 'eventuelle' ? 'si la procédure le prévoit' : ''}</T3>
        {e.etat === 'actuelle' && e.reunion ? <T3 color={c.acc}>{`Prochaine réunion : ${fr(e.reunion.date)} à ${e.reunion.heure} · ${e.reunion.organe === 'seance' ? 'séance publique' : data.organes[e.reunion.organe]?.court ?? 'commission'}`}</T3> : null}
      </View>
    </Pressable>
  );
}

import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { AmendementsADefendre } from '@/components/AmendementsADefendre';
import { DeputeRow, Portrait } from '@/components/deputes';
import { go, ReunionItem } from '@/components/items';
import { SCHEMAS } from '@/components/Schemas';
import { BoutonNotion, TexteExplique } from '@/components/Terme';
import { Card, Chip, H2, Icon, Kicker, Pill, Screen, Section, T1, T2, T3 } from '@/components/ui';
import { demanderIA, useIADisponible, type BlocIA, type EchangeIA } from '@/data/ia';
import { EXEMPLES, LEGISLATURES, type Comprehension, type Element, type Resultats } from '@/data/moteur';
import { quandVote } from '@/data/parcours';
import { useRecherche, type Filtres } from '@/data/recherche';
import { rechercher as rechercherSuivis } from '@/data/suivis';
import { BoutonSuivre } from '@/components/Suivre';
import { dateLongue, useData } from '@/data/store';
import { F, useTheme } from '@/theme';

const fr = (iso?: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
const ouvrir = (lien: string) => (/^https?:/.test(lien) ? WebBrowser.openBrowserAsync(lien) : go(lien));

/**
 * « Rechercher » : une seule barre pour retrouver une information précise ou poser une question.
 * La présentation s'adapte à ce qui est demandé ; l'IA rédige une réponse sourcée quand c'est utile.
 */
export default function Recherche({ onglet }: { onglet?: boolean } = {}) {
  const c = useTheme();
  const { profil } = useData();
  const params = useLocalSearchParams<{ q?: string }>();
  const [saisie, setSaisie] = useState(params.q ?? '');
  const [requete, setRequete] = useState(params.q ?? '');
  const [filtres, setFiltres] = useState<Filtres>({});
  const [echanges, setEchanges] = useState<EchangeIA[]>([]);
  const ia = useIADisponible();
  const champ = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Résultats instantanés pendant la saisie (après une courte pause).
  useEffect(() => { const t = setTimeout(() => { setRequete(saisie); setFiltres({}); }, 280); return () => clearTimeout(t); }, [saisie]);
  const { comp, resultats, votes, positions, chargement, couverture } = useRecherche(requete, filtres);

  const poser = (question: string, suite = false) => {
    const precedent = suite ? echanges.filter((e) => e.reponse) : [];
    const liste: EchangeIA[] = [...precedent, { question, chargement: true }];
    setEchanges(liste);
    demanderIA(liste, profil ? { type: profil.type, deputes: profil.deputes } : null).then((r) => {
      setEchanges((x) => x.map((e, i) => (i === x.length - 1 && e.question === question ? { ...e, ...r, chargement: false } : e)));
    });
  };
  const valider = (texte = saisie) => {
    const q = texte.trim(); if (!q) return;
    Keyboard.dismiss();
    setSaisie(q); setRequete(q); setFiltres({});
    setEchanges([]);
    // Une question ouverte reçoit directement une réponse rédigée, si l'IA est activée.
    const cp = comp.brut === q ? comp : null;
    if (ia && (cp ? cp.question : /\?$/.test(q) || /^(comment|pourquoi|qu|quel|quand|que|explique)/i.test(q))) poser(q);
  };
  const essayer = (q: string) => { setSaisie(q); setRequete(q); setFiltres({}); setEchanges([]); Keyboard.dismiss(); if (ia && /\?$/.test(q)) poser(q); };

  const vide = !requete.trim();
  const pro = profil?.type === 'depute' || profil?.type === 'collaborateur';

  return (
    <Screen back={!onglet} entete={
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 14, borderRadius: 18, borderWidth: 2, borderColor: c.acc, backgroundColor: c.card }}>
          <Icon name="search" size={20} color={c.acc} width={2.2} />
          <TextInput ref={champ} value={saisie} onChangeText={setSaisie} onSubmitEditing={() => valider()} returnKeyType="search"
            placeholder="Recherchez ou posez une question sur l’Assemblée nationale…" placeholderTextColor={c.mut} multiline submitBehavior="blurAndSubmit"
            accessibilityLabel="Recherchez ou posez une question sur l’Assemblée nationale" autoCorrect={false}
            style={{ flex: 1, fontFamily: F.ui6, fontSize: 16, lineHeight: 21, color: c.ink, paddingVertical: 10, maxHeight: 130 }} />
          {saisie ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Effacer" hitSlop={10} onPress={() => { setSaisie(''); setRequete(''); setEchanges([]); champ.current?.focus(); }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.mut }}>×</Text>
            </Pressable>
          ) : null}
        </View>
        {!vide && comp.compris.length > 1 && comp.intention.type === 'recherche' ? <T3>{`Compris : ${comp.compris.join(' · ')}`}</T3> : null}
      </View>
    }>
      {vide ? <Accueil essayer={essayer} pro={pro} ia={ia} couverture={couverture?.legislatures ? Object.keys(couverture.legislatures).length : 0} /> : (
        <>
          <Intention comp={comp} votes={votes} positions={positions} chargement={chargement} />
          {comp.intention.type !== 'notion' ? <ASuivre requete={requete} /> : null}
          {comp.intention.type === 'recherche' ? <ResultatsRecherche r={resultats} chargement={chargement} filtres={filtres} setFiltres={setFiltres} comp={comp} limites={couverture?.limites ?? []} /> : null}
          <BlocIA ia={ia} echanges={echanges} poser={poser} requete={requete} question={comp.question} />
        </>
      )}
    </Screen>
  );
}

/* ---------- Écran d'accueil de la recherche ---------- */
function Accueil({ essayer, pro, ia, couverture }: { essayer: (q: string) => void; pro: boolean; ia: boolean | null; couverture: number }) {
  const c = useTheme();
  const acces: [string, string, () => void][] = [
    ['Députés', 'user', () => go('/deputes')],
    ['Commissions', 'users', () => go('/commissions')],
    ['Textes législatifs', 'doc', () => essayer('Textes en discussion')],
    ['Amendements', 'doc', () => essayer(pro ? 'Amendements de mon député' : 'Amendements adoptés depuis septembre')],
    ['Votes', 'hemi', () => essayer('Votes sur l’ensemble des textes depuis septembre')],
    ['Questions parlementaires', 'search', () => essayer('Questions écrites depuis septembre')],
    ['Séances publiques', 'cal', () => go('/agenda')],
  ];
  return (
    <>
      <Section gap={10}>
        <Kicker>Accès rapides</Kicker>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {acces.map(([l, i, f]) => (
            <Pressable key={l} accessibilityRole="button" onPress={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: 13, borderRadius: 21, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
              <Icon name={i} size={16} color={c.acc} />
              <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.ink }}>{l}</Text>
            </Pressable>
          ))}
        </View>
      </Section>
      <Section gap={10}>
        <Kicker>Essayez par exemple</Kicker>
        <Card>
          {(pro ? [...EXEMPLES.pro, ...EXEMPLES.citoyen.slice(0, 2)] : EXEMPLES.citoyen).map((e, i, a) => (
            <Pressable key={e} accessibilityRole="button" onPress={() => essayer(e)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: i < a.length - 1 ? 1 : 0, borderBottomColor: c.line2 }}>
              <Icon name={/\?$/.test(e) ? 'spark' : 'search'} size={16} color={c.acc} />
              <Text style={{ flex: 1, fontFamily: F.ui6, fontSize: 15, color: c.ink }}>{e}</Text>
            </Pressable>
          ))}
        </Card>
      </Section>
      <Card style={{ padding: 14, gap: 6 }}>
        <Kicker>Ce que couvre la recherche</Kicker>
        <T2>{`Textes et dossiers législatifs, scrutins publics, questions écrites${couverture ? ' de 2012 à aujourd’hui (législatures XIV à XVII)' : ''}, députés en fonction, commissions, agenda et amendements de la législature en cours. Données officielles de l’Assemblée nationale, actualisées automatiquement.`}</T2>
        <T3>{ia ? 'Les questions ouvertes reçoivent aussi une réponse rédigée par l’IA, appuyée sur ces données et sourcée.' : ia === false ? 'Les réponses rédigées par l’IA ne sont pas encore activées : les questions ouvertes reçoivent les fiches vérifiées du guide.' : ''}</T3>
        <T3>Pas besoin de connaître le vocabulaire : écrivez comme vous parlez, les fautes et les sigles (PLF, CMP, comdef…) sont compris.</T3>
      </Card>
    </>
  );
}

/* ---------- Réponse adaptée à l'intention ---------- */
function Intention({ comp, votes, positions, chargement }: { comp: Comprehension; votes: Element[] | null; positions: Element[] | null; chargement: boolean }) {
  const c = useTheme();
  const { data } = useData();
  const i = comp.intention;
  if (i.type === 'depute') {
    const d = i.depute; const g = data.groupes.find((x) => x.id === d.groupe);
    return (
      <Section gap={8}>
        <Pressable accessibilityRole="link" onPress={() => go(`/depute/${d.id}`)}>
          <Card style={{ padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center', borderColor: c.acc, borderWidth: 2 }}>
            <Portrait d={d} size={64} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontFamily: F.serifX, fontSize: 22, color: c.ink }}>{d.nom}</Text>
              <T2>{`${g?.nom ?? ''}`}</T2>
              <T3>{`${d.circonscription} · ${data.organes[d.commission]?.court ?? data.organes[d.commission]?.nom ?? ''}`}</T3>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Voir sa fiche →</Text>
            </View>
            <BoutonSuivre type="deputes" id={d.id} />
          </Card>
        </Pressable>
        {i.autres.length ? <Card>{i.autres.map((x, k) => <DeputeRow key={x.id} d={x} last={k === i.autres.length - 1} />)}</Card> : null}
      </Section>
    );
  }
  if (i.type === 'groupe') {
    const g = data.groupes.find((x) => x.id === i.groupe)!;
    const membres = data.deputes.filter((d) => d.groupe === i.groupe).length;
    const pos = i.position ? ({ C: 'contre', P: 'pour', A: 'abstention' } as Record<string, string>)[i.position] : '';
    return (
      <Section gap={10}>
        <Card style={{ padding: 16, gap: 6, borderColor: g.couleur ?? c.acc, borderWidth: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable accessibilityRole="link" onPress={() => go(`/groupe/${g.id}`)} style={{ flex: 1, gap: 2 }}>
              <Kicker color={g.couleur}>Groupe politique</Kicker>
              <Text style={{ fontFamily: F.serifX, fontSize: 22, lineHeight: 27, color: c.ink }}>{g.nom}</Text>
              <T3>{`${membres} députés · voir la fiche →`}</T3>
            </Pressable>
            <BoutonSuivre type="groupes" id={g.id} />
          </View>
        </Card>
        {i.positions ? (
          <>
            <H2>{`Ses positions${pos ? ` · ${pos}` : ''}${i.nature === 'ensemble' ? ' · textes entiers' : i.nature === 'amendement' ? ' · amendements' : ''}`}</H2>
            {chargement || !positions ? <ActivityIndicator /> : positions.length ? <ListeElements elements={positions.slice(0, 30)} /> : <T2>Aucun scrutin public ne correspond.</T2>}
            {positions ? <T3>{`${positions.length} vote${positions.length > 1 ? 's' : ''} trouvé${positions.length > 1 ? 's' : ''} depuis juillet 2024. Position majoritaire du groupe à chaque scrutin public ; les votes à main levée ne sont pas nominatifs.`}</T3> : null}
          </>
        ) : null}
        <Lien onPress={() => go(`/groupe/${g.id}${comp.criteres.mots.length || comp.criteres.sujets.length ? `?q=${encodeURIComponent([...comp.criteres.mots].join(' '))}` : ''}`)}>Toutes ses positions, filtrables</Lien>
      </Section>
    );
  }
  if (i.type === 'lieu') return (
    <Section gap={8}>
      <Kicker>{i.deputes.length === 1 ? `Député de ${i.lieu}` : `Députés pour ${i.lieu}`}</Kicker>
      <Card>{i.deputes.map((d, k) => <DeputeRow key={d.id} d={d} last={k === i.deputes.length - 1} />)}</Card>
      <T3>{i.deputes.length > 1 ? 'Cette commune ou ce code postal est partagé entre plusieurs circonscriptions : la vôtre dépend de votre adresse.' : 'D’après la table officielle des communes et des circonscriptions législatives.'}</T3>
    </Section>
  );
  if (i.type === 'collaborateur') return (
    <Section gap={8}>
      <Kicker>Collaborateur parlementaire</Kicker>
      <T1>{`${i.nom} travaille pour :`}</T1>
      <Card>{i.deputes.map((d, k) => <DeputeRow key={d.id} d={d} last={k === i.deputes.length - 1} />)}</Card>
      <T3>Source : rubrique « Collaborateurs » de la fiche officielle du député sur le site de l’Assemblée nationale, relevée chaque semaine.</T3>
    </Section>
  );
  if (i.type === 'commission') return <CarteCommission id={i.organe} />;
  if (i.type === 'agenda') {
    const r = data.agenda.filter((x) => x.organe === i.organe && x.date >= data.aujourdhui && x.etat !== 'annulee').slice(0, 8);
    return (
      <Section gap={8}>
        <Kicker>{`Prochaines réunions · ${i.libelle}`}</Kicker>
        {r.length ? <Card>{r.map((e, k) => <ReunionItem key={e.id} e={e} withDate last={k === r.length - 1} />)}</Card> : <Card style={{ padding: 14 }}><T2>Aucune réunion annoncée : l’ordre du jour officiel n’est publié que quelques semaines à l’avance.</T2></Card>}
        {i.organe !== 'seance' ? <Lien onPress={() => go(`/organe/${i.organe}`)}>Fiche de la commission</Lien> : <Lien onPress={() => go('/agenda')}>Tout l’agenda</Lien>}
      </Section>
    );
  }
  if (i.type === 'quand-vote') {
    const qv = quandVote(i.texte, data);
    return (
      <Pressable accessibilityRole="link" onPress={() => go(`/texte/${i.texte.id}`)}>
        <Card style={{ padding: 16, gap: 6, borderColor: c.acc, borderWidth: 2 }}>
          <Kicker color={c.acc}>{i.texte.titre}</Kicker>
          <Text style={{ fontFamily: F.serifX, fontSize: 21, lineHeight: 26, color: c.ink }}>{qv.titre}</Text>
          <T2>{qv.detail}</T2>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Voir le parcours du texte →</Text>
        </Card>
      </Pressable>
    );
  }
  if (i.type === 'notion') return (
    <Section gap={10}>
      {i.notions.length ? i.notions.slice(0, 2).map((n) => {
        const Schema = SCHEMAS[n.cle];
        return (
          <Card key={n.cle} style={{ padding: 16, gap: 8 }}>
            <Kicker>Fiche vérifiée du guide</Kicker>
            <Text style={{ fontFamily: F.serifX, fontSize: 21, color: c.ink }}>{n.titre}</Text>
            <TexteExplique texte={n.express} style={{ fontSize: 16, lineHeight: 23 }} />
            {n.detail.map((p, k) => <TexteExplique key={k} texte={p} />)}
            {Schema ? <Schema /> : null}
            <T3>{`Sources : ${n.sources.map((s) => s.titre).join(' ; ')}`}</T3>
            <Lien onPress={() => go(`/comprendre/${n.cle}`)}>Ouvrir la fiche</Lien>
          </Card>
        );
      }) : null}
      {i.notions.length > 2 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{i.notions.slice(2).map((n) => <BoutonNotion key={n.cle} cle={n.cle} />)}</View> : null}
    </Section>
  );
  if (i.type === 'votes-depute') {
    const pos = i.position ? ({ C: 'contre', P: 'pour', A: 'en s’abstenant' } as Record<string, string>)[i.position] : '';
    return (
      <Section gap={8}>
        <Kicker>{`Votes de ${i.depute.nom}${pos ? ` · ${pos}` : ''}${i.nature === 'ensemble' ? ' · textes entiers' : ''}`}</Kicker>
        {chargement || !votes ? <ActivityIndicator /> : (
          <>
            <T2>{`${votes.length} scrutin${votes.length > 1 ? 's' : ''} public${votes.length > 1 ? 's' : ''} ${comp.criteres.periode.du ? comp.criteres.periode.libelle : 'depuis juillet 2024'}.`}</T2>
            <ListeElements elements={votes} />
            <T3>{i.nature === 'ensemble' ? 'Votes sur l’ensemble d’un texte uniquement (ni amendements ni articles).' : 'Tous les scrutins publics, y compris sur des amendements et des articles.'} Les votes à main levée ne sont pas nominatifs.</T3>
          </>
        )}
        <Lien onPress={() => go(`/depute/${i.depute.id}/votes?${new URLSearchParams({ ...(i.nature === 'ensemble' ? { natures: 'ensemble' } : {}), ...(i.position ? { position: i.position } : {}) })}`)}>Tous ses votes, filtrables</Lien>
      </Section>
    );
  }
  if (i.type === 'a-defendre') return (
    <Section gap={8}>
      {i.deputes.map((id) => {
        const d = data.deputes.find((x) => x.id === id);
        return d ? <View key={id} style={{ gap: 6 }}><T1>{d.nom}</T1><AmendementsADefendre id={id} ouvrir={(q) => go(`/depute/${id}/activite?${q}`)} /></View> : null;
      })}
    </Section>
  );
  if (i.type === 'prochains-votes') {
    const r = data.agenda.filter((x) => x.organe === 'seance' && x.date >= data.aujourdhui && x.etat !== 'annulee' && (x.genres ?? []).some((g) => ['vote-solennel', 'censure', 'declaration'].includes(g)));
    return (
      <Section gap={8}>
        <Kicker>Prochains votes solennels et motions</Kicker>
        {r.length ? <Card>{r.map((e, k) => <ReunionItem key={e.id} e={e} withDate last={k === r.length - 1} />)}</Card> : <Card style={{ padding: 14 }}><T2>Aucun vote solennel n’est inscrit à l’ordre du jour publié.</T2></Card>}
        <T3>D’après l’ordre du jour officiel de la séance publique, publié quelques semaines à l’avance.</T3>
      </Section>
    );
  }
  return null;
}

function CarteCommission({ id }: { id: string }) {
  const c = useTheme();
  const { data } = useData();
  const o = data.organes[id];
  const membres = data.deputes.filter((d) => d.commission === id);
  const pres = membres.find((d) => /^pr[ée]sident/i.test(d.qualiteCommission ?? ''));
  const reunions = data.agenda.filter((x) => x.organe === id && x.date >= data.aujourdhui && x.etat !== 'annulee').slice(0, 3);
  const textes = data.textes.filter((t) => t.commission === id && t.etape <= 1).slice(0, 4);
  return (
    <Section gap={10}>
      <Pressable accessibilityRole="link" onPress={() => go(`/organe/${id}`)}>
        <Card style={{ padding: 16, gap: 6, borderColor: o?.couleur ?? c.acc, borderWidth: 2 }}>
          <Kicker color={o?.couleur}>Commission permanente</Kicker>
          <Text style={{ fontFamily: F.serifX, fontSize: 22, lineHeight: 27, color: c.ink }}>{o?.nom}</Text>
          <T2>{`${membres.length} membres${pres ? ` · présidée par ${pres.nom}` : ''}`}</T2>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Fiche, membres et travaux →</Text>
          <View style={{ alignSelf: 'flex-start' }}><BoutonSuivre type="organes" id={id} /></View>
        </Card>
      </Pressable>
      <H2>Prochaines réunions</H2>
      {reunions.length ? <Card>{reunions.map((e, k) => <ReunionItem key={e.id} e={e} withDate last={k === reunions.length - 1} />)}</Card> : <T3>Aucune réunion annoncée pour l’instant.</T3>}
      {textes.length ? (<><H2>Textes en cours d’examen</H2><Card>{textes.map((t, k) => <LigneElement key={t.id} e={{ id: t.id, titre: t.titre, detail: `${t.type} · ${t.statut}`, lien: `/texte/${t.id}`, score: 0 }} last={k === textes.length - 1} />)}</Card></>) : null}
    </Section>
  );
}

/* ---------- Recherche documentaire ---------- */
const CIBLES: [Filtres['cible'], string, keyof Resultats['total'] | null][] = [['textes', 'Textes', 'textes'], ['scrutins', 'Votes', 'scrutins'], ['questions', 'Questions', 'questions'], ['amendements', 'Amendements', 'amendements']];
const STATUTS: [Filtres['statut'], string][] = [['tous', 'Tous'], ['seance', 'Passés en séance'], ['promulgue', 'Devenus lois'], ['adopte', 'Adoptés'], ['rejete', 'Rejetés'], ['non-examine', 'Jamais examinés'], ['en-discussion', 'En discussion']];

function ResultatsRecherche({ r, chargement, filtres, setFiltres, comp, limites }: { r: Resultats | null; chargement: boolean; filtres: Filtres; setFiltres: (f: Filtres) => void; comp: Comprehension; limites: string[] }) {
  const c = useTheme();
  const [plus, setPlus] = useState<Record<string, number>>({});
  if (!r) return chargement ? <ActivityIndicator /> : null;
  const cible = filtres.cible ?? comp.criteres.cible;
  const total = r.total.textes + r.total.questions + r.total.scrutins + r.total.amendements;
  const sections: [string, keyof Resultats['total'], Element[]][] = [['Textes et dossiers', 'textes', r.textes], ['Votes (scrutins publics)', 'scrutins', r.scrutins], ['Questions écrites', 'questions', r.questions], ['Amendements', 'amendements', r.amendements]];
  const statut = filtres.statut ?? comp.criteres.statut ?? 'tous';
  return (
    <Section gap={14}>
      {/* Synthèse */}
      <Card style={{ padding: 16, gap: 8 }}>
        <Kicker>Synthèse</Kicker>
        {chargement ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ActivityIndicator /><T3>Interrogation des archives…</T3></View> : null}
        <Text style={{ fontFamily: F.serifX, fontSize: 20, lineHeight: 25, color: c.ink }}>
          {total ? [r.total.textes && `${r.total.textes} texte${r.total.textes > 1 ? 's' : ''}`, r.total.scrutins && `${r.total.scrutins} scrutin${r.total.scrutins > 1 ? 's' : ''}`, r.total.questions && `${r.total.questions} question${r.total.questions > 1 ? 's' : ''}`, r.total.amendements && `${r.total.amendements} amendement${r.total.amendements > 1 ? 's' : ''}`].filter(Boolean).join(', ') : chargement ? 'Recherche en cours' : 'Aucun résultat'}
        </Text>
        {r.couverture ? <T3>{`Période couverte : ${r.couverture}${comp.criteres.periode.du || comp.criteres.periode.au ? ` · filtre : ${comp.criteres.periode.libelle}` : ''}.`}</T3> : null}
        {r.parIssue.length > 1 && r.total.textes > 2 ? <Barres titre="Issue des textes" valeurs={r.parIssue.slice(0, 6).map((x) => ({ libelle: x.libelle, valeur: x.n, tone: x.tone }))} /> : null}
        {r.parAnnee.length > 2 && r.total.textes > 4 ? <Annees valeurs={r.parAnnee} /> : null}
        {[...r.limites, ...(total && /XIV/.test(r.couverture) ? limites.slice(0, 1) : [])].map((l) => <T3 key={l}>{l}</T3>)}
        <T3>Cette liste n’est pas garantie exhaustive.</T3>
      </Card>

      {/* Affiner */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {CIBLES.map(([k, l, t]) => <Chip key={k} selected={cible === k} onPress={() => setFiltres({ ...filtres, cible: cible === k ? 'tout' : k })}>{`${l}${t && r.total[t] ? ` · ${r.total[t]}` : ''}`}</Chip>)}
        </View>
        {cible === 'textes' || cible === 'tout' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {STATUTS.map(([k, l]) => <Chip key={k} selected={statut === k} onPress={() => setFiltres({ ...filtres, statut: k })}>{l}</Chip>)}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip selected={!filtres.leg && !comp.criteres.legislatures} onPress={() => setFiltres({ ...filtres, leg: undefined })}>Toutes périodes</Chip>
          {[17, 16, 15, 14].map((l) => <Chip key={l} selected={(filtres.leg ?? comp.criteres.legislatures?.[0]) === l} onPress={() => setFiltres({ ...filtres, leg: l })}>{`${['XIV', 'XV', 'XVI', 'XVII'][l - 14]} · ${LEGISLATURES[l].du.slice(0, 4)}`}</Chip>)}
        </View>
      </View>

      {comp.criteres.cible === 'scrutins' && /quels? (deputes|groupes)|qui a vote/.test(comp.q) && r.scrutins.length ? <T3>Touchez un scrutin pour voir la position de chaque groupe et la liste nominative des députés.</T3> : null}
      {sections.filter(([, k, l]) => l.length && (cible === 'tout' || cible === k)).map(([titre, k, l]) => {
        const n = plus[k] ?? 20;
        return (
          <Section key={k} gap={8}>
            <H2>{`${titre} · ${r.total[k]}`}</H2>
            <ListeElements elements={l.slice(0, n)} />
            {l.length > n ? <Lien onPress={() => setPlus({ ...plus, [k]: n + 20 })}>{`Afficher ${Math.min(20, l.length - n)} de plus`}</Lien> : null}
            {r.total[k] > l.length && n >= l.length ? <T3>{`Seuls les ${l.length} plus pertinents sont affichés : précisez la recherche.`}</T3> : null}
          </Section>
        );
      })}
    </Section>
  );
}

function ListeElements({ elements }: { elements: Element[] }) {
  return <Card>{elements.map((e, k) => <LigneElement key={`${e.id}${k}`} e={e} last={k === elements.length - 1} />)}</Card>;
}
function LigneElement({ e, last }: { e: Element; last?: boolean }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={() => ouvrir(e.lien)} style={({ pressed }) => ({ padding: 13, gap: 4, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line2, opacity: pressed ? 0.7 : 1 })}>
      <Text numberOfLines={3} style={{ fontFamily: F.ui7, fontSize: 15, lineHeight: 20, color: c.ink }}>{e.titre}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        {e.statut ? <Pill tone={e.statut.tone}>{e.statut.libelle}</Pill> : null}
        <Text style={{ flexShrink: 1, fontFamily: F.ui6, fontSize: 13, color: c.mut }}>{[e.date ? fr(e.date) : '', e.detail].filter(Boolean).join(' · ')}{e.externe ? ' ↗' : ''}</Text>
      </View>
    </Pressable>
  );
}

/* ---------- Petits graphiques ---------- */
function Barres({ titre, valeurs }: { titre?: string; valeurs: { libelle: string; valeur: number; tone?: string }[] }) {
  const c = useTheme();
  const max = Math.max(...valeurs.map((v) => v.valeur), 1);
  const couleur = (t?: string) => (t === 'done' ? c.ok : t === 'rejet' ? c.live : t === 'live' || t === 'com' ? c.acc : t === 'part' ? c.warn : c.mut);
  return (
    <View style={{ gap: 6, marginTop: 4 }}>
      {titre ? <T3>{titre}</T3> : null}
      {valeurs.map((v) => (
        <View key={v.libelle} style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ flex: 1, fontFamily: F.ui6, fontSize: 13, color: c.ink2 }}>{v.libelle}</Text>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink }}>{v.valeur.toLocaleString('fr-FR')}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line2 }}>
            <View style={{ width: `${Math.max(2, (v.valeur / max) * 100)}%`, height: 8, borderRadius: 4, backgroundColor: couleur(v.tone) }} />
          </View>
        </View>
      ))}
    </View>
  );
}
function Annees({ valeurs }: { valeurs: { annee: string; n: number }[] }) {
  const c = useTheme();
  const max = Math.max(...valeurs.map((v) => v.n), 1);
  return (
    <View style={{ gap: 4, marginTop: 6 }}>
      <T3>Par année</T3>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 70 }} accessibilityLabel={valeurs.map((v) => `${v.annee} : ${v.n}`).join(', ')}>
        {valeurs.map((v) => <View key={v.annee} style={{ flex: 1, height: Math.max(3, (v.n / max) * 64), borderRadius: 3, backgroundColor: c.acc }} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T3>{valeurs[0].annee}</T3><T3>{valeurs[valeurs.length - 1].annee}</T3></View>
    </View>
  );
}

/* ---------- Réponse rédigée par l'IA ---------- */
function BlocIA({ ia, echanges, poser, requete, question }: { ia: boolean | null; echanges: EchangeIA[]; poser: (q: string, suite?: boolean) => void; requete: string; question: boolean }) {
  const c = useTheme();
  const [suite, setSuite] = useState('');
  if (ia === false) return question ? (
    <Card style={{ padding: 14, gap: 4 }}>
      <Kicker>Réponse rédigée par l’IA</Kicker>
      <T3>Pas encore activée sur Hémicycle. Ce qui s’affiche ici provient directement des données officielles et du guide vérifié de l’application.</T3>
    </Card>
  ) : null;
  if (!ia) return null;
  if (!echanges.length) return (
    <Pressable accessibilityRole="button" onPress={() => poser(requete)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: c.acc, backgroundColor: c.accBg }}>
      <Icon name="spark" size={18} color={c.acc} />
      <View style={{ flex: 1 }}><T1 style={{ color: c.acc }}>Obtenir une réponse rédigée</T1><T3>L’IA interroge les données officielles et cite ses sources.</T3></View>
    </Pressable>
  );
  const dernier = echanges[echanges.length - 1];
  return (
    <Section gap={12}>
      {echanges.map((e, k) => (
        <View key={k} style={{ gap: 10 }}>
          {k > 0 ? <View style={{ alignSelf: 'flex-end', maxWidth: '85%', padding: 10, borderRadius: 14, backgroundColor: c.accBg }}><Text style={{ fontFamily: F.ui7, fontSize: 15, color: c.acc }}>{e.question}</Text></View> : null}
          <ReponseIA e={e} poser={(q) => poser(q, true)} />
        </View>
      ))}
      {dernier?.reponse ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <TextInput value={suite} onChangeText={setSuite} placeholder="Poser une question complémentaire…" placeholderTextColor={c.mut} returnKeyType="send"
            onSubmitEditing={() => { if (suite.trim()) { poser(suite.trim(), true); setSuite(''); Keyboard.dismiss(); } }}
            style={{ flex: 1, fontFamily: F.ui6, fontSize: 15, color: c.ink, paddingVertical: 12 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Envoyer" disabled={!suite.trim()} onPress={() => { poser(suite.trim(), true); setSuite(''); Keyboard.dismiss(); }}>
            <Icon name="next" size={20} color={suite.trim() ? c.acc : c.mut} width={2.4} />
          </Pressable>
        </View>
      ) : null}
    </Section>
  );
}

function ReponseIA({ e, poser }: { e: EchangeIA; poser: (q: string) => void }) {
  const c = useTheme();
  if (e.chargement) return <Card style={{ padding: 16, flexDirection: 'row', gap: 10, alignItems: 'center' }}><ActivityIndicator /><T2>L’IA consulte les données officielles…</T2></Card>;
  if (e.erreur || !e.reponse) return <Card style={{ padding: 14 }}><T2>{e.erreur ?? 'Pas de réponse.'}</T2></Card>;
  const r = e.reponse;
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="spark" size={15} color={c.acc} />
        <Kicker color={c.acc}>{`Réponse rédigée par l’IA${r.nature === 'explication' ? ' · explication' : r.nature === 'faits' ? ' · faits vérifiés dans les données' : ''}`}</Kicker>
      </View>
      <TexteExplique texte={r.resume} style={{ fontFamily: F.serif, fontSize: 18, lineHeight: 25 }} />
      {r.blocs.map((b, k) => <BlocReponse key={k} b={b} />)}
      {r.notions?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{r.notions.map((n) => <BoutonNotion key={n} cle={n} />)}</View> : null}
      {r.sources?.length ? (
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: c.line2, paddingTop: 10 }}>
          <T3>Sources</T3>
          {r.sources.map((s) => <Pressable key={s.url} accessibilityRole="link" onPress={() => ouvrir(s.url)}><Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.acc }}>{`${s.titre} ↗`}</Text></Pressable>)}
        </View>
      ) : null}
      <T3>{`Données de l’Assemblée nationale${e.majLe ? ` mises à jour le ${dateLongue(e.majLe)} à ${new Date(e.majLe).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}. Une IA peut se tromper : vérifiez les points importants dans les sources.`}</T3>
      {r.relances?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{r.relances.slice(0, 3).map((q) => <Chip key={q} onPress={() => poser(q)}>{q}</Chip>)}</View> : null}
    </Card>
  );
}

function BlocReponse({ b }: { b: BlocIA }) {
  const c = useTheme();
  const titre = b.titre ? <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{b.titre}</Text> : null;
  if (b.type === 'texte') return <View style={{ gap: 4 }}>{titre}<TexteExplique texte={b.contenu ?? ''} /></View>;
  if (b.type === 'incertitude') return <View style={{ padding: 12, borderRadius: 12, backgroundColor: c.warnBg, gap: 4 }}><Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.warn }}>{b.titre ?? 'À savoir'}</Text><T2>{b.contenu ?? ''}</T2></View>;
  if (b.type === 'liste' || b.type === 'etapes') return (
    <View style={{ gap: 6 }}>{titre}
      {(b.elements ?? []).map((x, k) => (
        <View key={k} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc, minWidth: 18 }}>{b.type === 'etapes' ? `${k + 1}.` : '•'}</Text>
          <View style={{ flex: 1 }}><TexteExplique texte={x} /></View>
        </View>
      ))}
    </View>
  );
  if (b.type === 'frise') return (
    <View style={{ gap: 0 }}>{titre}
      {(b.frise ?? []).map((x, k, a) => (
        <View key={k} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ alignItems: 'center', width: 14 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.acc, marginTop: 4 }} />
            {k < a.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: c.line }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 12, gap: 1 }}>
            {x.date ? <Text style={{ fontFamily: F.ui8, fontSize: 12, color: c.mut }}>{x.date}</Text> : null}
            <Text style={{ fontFamily: F.ui7, fontSize: 15, color: c.ink }}>{x.libelle}</Text>
            {x.detail ? <T3>{x.detail}</T3> : null}
          </View>
        </View>
      ))}
    </View>
  );
  if (b.type === 'chiffres') return <Barres titre={b.titre} valeurs={(b.chiffres ?? []).map((x) => ({ libelle: x.libelle, valeur: x.valeur }))} />;
  if (b.type === 'schema') { const S = b.schema ? SCHEMAS[b.schema === 'censure' ? 'motion-censure' : b.schema] : undefined; return S ? <View style={{ gap: 4 }}>{titre}<S /></View> : null; }
  if (b.type === 'resultats') return (
    <View style={{ gap: 6 }}>{titre}
      <Card>{(b.resultats ?? []).map((x, k, a) => <LigneElement key={k} e={{ id: String(k), titre: x.titre, detail: x.detail, lien: x.lien ?? '', score: 0, externe: /^https?:/.test(x.lien ?? '') }} last={k === a.length - 1} />)}</Card>
    </View>
  );
  return null;
}

function Lien({ children, onPress }: { children: string; onPress: () => void }) {
  const c = useTheme();
  return <Pressable accessibilityRole="link" onPress={onPress} hitSlop={6}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>{`${children} →`}</Text></Pressable>;
}

/** Ce que l'on peut suivre parmi les résultats : la recherche sert aussi à ajouter des suivis. */
function ASuivre({ requete }: { requete: string }) {
  const c = useTheme();
  const { data } = useData();
  const [tout, setTout] = useState(false);
  const r = useMemo(() => rechercherSuivis(data, requete).filter((x) => !(x.type === 'sujets' && x.id.startsWith('mot:'))), [data, requete]);
  const mot = requete.trim().length >= 3 && requete.trim().split(/\s+/).length <= 3 ? `mot:${requete.trim()}` : null;
  if (!r.length && !mot) return null;
  const liste = tout ? r : r.slice(0, 4);
  return (
    <Section gap={8}>
      <Kicker>Suivre</Kicker>
      <Card>
        {liste.map((x, i) => (
          <View key={x.type + x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
            <Pressable style={{ flex: 1, gap: 1 }} onPress={() => go(x.type === 'deputes' ? `/depute/${x.id}` : x.type === 'textes' ? `/texte/${x.id}` : x.type === 'organes' ? `/organe/${x.id}` : x.type === 'groupes' ? `/groupe/${x.id}` : `/sujet/${encodeURIComponent(x.id)}`)}>
              <T1 style={{ fontSize: 15 }} numberOfLines={2}>{x.nom}</T1>
              <T3 numberOfLines={1}>{x.detail}</T3>
            </Pressable>
            <BoutonSuivre type={x.type} id={x.id} />
          </View>
        ))}
        {mot ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: liste.length ? 1 : 0, borderTopColor: c.line2 }}>
            <View style={{ flex: 1 }}><T1 style={{ fontSize: 15 }}>{`Le mot « ${requete.trim()} »`}</T1><T3>Être averti quand il apparaît dans un texte, l’agenda ou le fil</T3></View>
            <BoutonSuivre type="sujets" id={mot} />
          </View>
        ) : null}
      </Card>
      {r.length > 4 ? <Lien onPress={() => setTout(!tout)}>{tout ? 'Réduire' : `Voir les ${r.length} éléments à suivre`}</Lien> : null}
    </Section>
  );
}

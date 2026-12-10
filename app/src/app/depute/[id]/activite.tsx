import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { ChampRecherche, Portrait } from '@/components/deputes';
import { Empty, go } from '@/components/items';
import { Card, Chip, Kicker, Pill, Row, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { themeDe, TYPES_QUESTION, useActivite, useQuestions, type EtatAmdt, type Question } from '@/data/activite';
import { ListeAmendements } from '@/components/ListeAmendements';
import { normaliser, useData } from '@/data/store';
import { F, useTheme } from '@/theme';

type Vue = 'amendements' | 'questions' | 'propositions';
const PAGE = 30;
const fr = (iso: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Listes de l'activité d'un député : amendements, questions, propositions de loi, filtrables. */
export default function ActiviteDepute() {
  const c = useTheme();
  const p = useLocalSearchParams<{ id: string; vue?: string; role?: string; etat?: string; type?: string; theme?: string; groupe?: string }>();
  const { data } = useData();
  const d = data.deputes.find((x) => x.id === p.id);
  const act = useActivite(p.id);
  const qs = useQuestions(p.id);
  const [vue, setVue] = useState<Vue>(p.vue === 'questions' || p.vue === 'propositions' ? p.vue : 'amendements');
  const [role, setRole] = useState<'A' | 'C' | null>(p.role === 'A' || p.role === 'C' ? p.role : null);
  const [etat, setEtat] = useState<EtatAmdt | null>((p.etat as EtatAmdt) ?? null);
  const [type, setType] = useState<Question['type'] | null>((p.type as Question['type']) ?? null);
  const [reponse, setReponse] = useState<'oui' | 'non' | null>(null);
  const [theme, setTheme] = useState<string | null>(p.theme ?? null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const mots = normaliser(q).split(/\s+/).filter(Boolean);
  const ok = (s: string) => !mots.length || mots.every((m) => normaliser(s).includes(m));

  const questions = useMemo(() => (qs.donnees?.questions ?? []).filter((x) => (!type || x.type === type) && (!reponse || (reponse === 'oui' ? !!x.reponse : !x.reponse))
    && (!theme || themeDe(`${x.rubrique} ${x.analyse}`) === theme) && ok(`${x.rubrique} ${x.analyse} ${x.ministere} ${x.texte}`)), [qs.donnees, type, reponse, theme, q]);
  const propositions = (act.donnees?.propositions ?? []).filter((x) => (!theme || themeDe(x.titre) === theme) && ok(x.titre));

  if (!d) return <Screen back><Empty>Député introuvable.</Empty></Screen>;
  const chargement = act.chargement || (vue === 'questions' && qs.chargement);
  const Ligne = ({ children }: { children: React.ReactNode }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>{children}</ScrollView>;
  const reset = () => setPage(1);

  return (
    <Screen back entete={vue === 'amendements' ? undefined : <ChampRecherche value={q} onChange={(x) => { setQ(x); reset(); }} placeholder={vue === 'questions' ? 'Rechercher : sujet, ministère…' : 'Rechercher une proposition'} />}>
      <Row onPress={() => go(`/depute/${d.id}`)} label={d.nom}><Portrait d={d} size={40} /><T1>{d.nom}</T1></Row>
      <Title size={26}>Son activité</Title>
      <View style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 13, padding: 3, gap: 3 }}>
        {([['amendements', 'Amendements'], ['questions', 'Questions'], ['propositions', 'Propositions']] as const).map(([k, l]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: vue === k }} onPress={() => { setVue(k); reset(); }} style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: vue === k ? c.card : 'transparent' }}>
            <Text style={{ fontFamily: vue === k ? F.ui8 : F.ui7, fontSize: 14, color: vue === k ? c.ink : c.ink2 }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {vue !== 'amendements' ? <Ligne>
        <Chip selected={!theme} onPress={() => { setTheme(null); reset(); }}>Tous les sujets</Chip>
        {(act.donnees?.themes ?? []).map((t) => <Chip key={t.theme} selected={theme === t.theme} onPress={() => { setTheme(theme === t.theme ? null : t.theme); reset(); }}>{t.nom}</Chip>)}
      </Ligne> : null}

      {vue === 'amendements' ? (
        <ListeAmendements id={d.id} initial={{ role: p.role === 'C' ? 'C' : p.role === 'tous' ? null : 'A', etat: (p.etat as EtatAmdt) ?? null, theme, groupe: p.groupe }} />
      ) : chargement ? <ActivityIndicator /> : act.erreur ? <Card><Empty>L’activité de ce député n’est pas encore publiée.</Empty></Card> : vue === 'questions' ? (
        <Section>
          <Ligne>
            {(['QE', 'QG', 'QOSD'] as const).map((k) => <Chip key={k} selected={type === k} onPress={() => { setType(type === k ? null : k); reset(); }}>{`${TYPES_QUESTION[k]}s`}</Chip>)}
            <Chip selected={reponse === 'oui'} onPress={() => setReponse(reponse === 'oui' ? null : 'oui')}>Avec réponse</Chip>
            <Chip selected={reponse === 'non'} onPress={() => setReponse(reponse === 'non' ? null : 'non')}>Sans réponse</Chip>
          </Ligne>
          <T3>{`${questions.length} question${questions.length > 1 ? 's' : ''}`}</T3>
          <Card>
            {questions.slice(0, page * PAGE).map((x, i, l) => (
              <Pressable key={x.uid} accessibilityRole="button" onPress={() => setOuverte(ouverte === x.uid ? null : x.uid)} style={{ padding: 14, gap: 5, borderBottomWidth: i === l.length - 1 ? 0 : 1, borderBottomColor: c.line2 }}>
                <T3>{`${fr(x.date)} · ${TYPES_QUESTION[x.type]} n° ${x.numero}${x.ministere ? ' · ' + x.ministere : ''}`}</T3>
                <T1 style={{ fontSize: 15 }}>{x.analyse || x.rubrique}</T1>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {x.rubrique ? <Pill tone="neutral">{x.rubrique}</Pill> : null}
                  {x.type === 'QE' ? <Pill tone={x.reponse ? 'done' : 'neutral'}>{x.reponse ? `Réponse le ${fr(x.dateReponse)}` : x.retiree ? 'Retirée ou caduque' : 'En attente de réponse'}</Pill> : null}
                </View>
                {ouverte === x.uid ? (
                  <View style={{ gap: 8, marginTop: 6 }}>
                    {x.texte ? <><Kicker>La question</Kicker><T2 style={{ color: c.ink }}>{x.texte}</T2></> : null}
                    {x.reponse ? <><Kicker>{x.type === 'QE' ? 'La réponse du Gouvernement' : 'L’échange en séance'}</Kicker><T2 style={{ color: c.ink }}>{x.reponse}</T2></> : null}
                    <T3>Synthèse pédagogique : disponible avec l’activation des décryptages automatiques.</T3>
                    <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(x.url)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Texte officiel →</Text></Pressable>
                  </View>
                ) : <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.acc }}>Lire la question et la réponse</Text>}
              </Pressable>
            ))}
            {!questions.length ? <Empty>Aucune question avec ces critères.</Empty> : null}
          </Card>
        </Section>
      ) : (
        <Section>
          <Card>
            {propositions.map((x, i) => {
              const t = data.textes.find((y) => y.id === x.dossier);
              return (
                <Row key={x.dossier} last={i === propositions.length - 1} onPress={() => (t ? go(`/texte/${t.id}`) : WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/dossiers/${x.dossier}`))} label={x.titre}>
                  <View style={{ flex: 1, gap: 3 }}><T3>{fr(x.date)}</T3><T1 style={{ fontSize: 15 }}>{x.titre}</T1></View>
                </Row>
              );
            })}
            {!propositions.length ? <Empty>Aucune proposition de loi en premier signataire.</Empty> : null}
          </Card>
        </Section>
      )}
      {(vue === 'questions' ? questions.length : 0) > page * PAGE ? (
        <Pressable accessibilityRole="button" onPress={() => setPage(page + 1)} style={{ alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>Afficher plus</Text>
        </Pressable>
      ) : null}
      <T3>Source : Assemblée nationale, open data des amendements et des questions (17e législature).</T3>
    </Screen>
  );
}

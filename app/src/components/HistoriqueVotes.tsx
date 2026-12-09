import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { NATURES } from '@/data/scrutins';
import { useFichier, useData } from '@/data/store';
import type { Depute } from '@/data/types';
import { F, useTheme } from '@/theme';
import { ChampRecherche } from './deputes';
import { Empty, go } from './items';
import { Card, Chip, Grow, Kicker, Pill, Row, Stat, T1, T2, T3 } from './ui';

interface FichierScrutins { nombre: number; du: string; au: string; colonnes: string[]; lignes: (string | number)[][] }
interface FichierVotes { id: string; debutMandat: string; votes: string }

const POSITIONS: Record<string, [string, string]> = {
  P: ['Pour', 'pour'], C: ['Contre', 'contre'], A: ['Abstention', 'part'],
  p: ['Pour (par délégation)', 'pour'], c: ['Contre (par délégation)', 'contre'], a: ['Abstention (par délégation)', 'part'],
  N: ['Non-votant', 'neutral'], '-': ['Pas de vote enregistré', 'neutral'],
};
type Filtre = { annee: string | null; periode: '30j' | '6m' | '1a' | null; type: string | null; position: string | null; resultat: string | null; q: string; natures: string[]; origine: 'projet' | 'proposition' | null };
const NATURES_COURTES: [string, string][] = [['ensemble', 'Ensemble des textes'], ['article', 'Articles'], ['amendement', 'Amendements'], ['motion', 'Motions de procédure'], ['censure', 'Motions de censure'], ['autre', 'Autres votes']];
const PAR_PAGE = 30;
const jours = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/**
 * Tous les scrutins publics de la législature depuis le début du mandat du député,
 * avec filtres, recherche, chargement progressif et statistiques recalculées sur la sélection.
 */
export function HistoriqueVotes({ d, initial }: { d: Depute; initial?: Partial<Filtre> }) {
  const c = useTheme();
  const { data } = useData();
  const sc = useFichier<FichierScrutins>('scrutins.json');
  const vo = useFichier<FichierVotes>(`votes/${d.id}.json`);
  const [f, setF] = useState<Filtre>({ annee: null, periode: null, type: null, position: null, resultat: null, q: '', natures: [], origine: null, ...initial });
  const [page, setPage] = useState(1);
  const maj = (p: Partial<Filtre>) => { setF((x) => ({ ...x, ...p })); setPage(1); };

  const lignes = useMemo(() => {
    if (!sc.donnees || !vo.donnees) return [];
    const col = Object.fromEntries(sc.donnees.colonnes.map((k, i) => [k, i]));
    return sc.donnees.lignes.map((l, i) => ({
      id: String(l[col.id]), numero: Number(l[col.numero]), date: String(l[col.date]), objet: String(l[col.objet]), type: String(l[col.type]),
      resultat: String(l[col.resultat]), pour: Number(l[col.pour]), contre: Number(l[col.contre]), abstention: Number(l[col.abstention]),
      dossier: String(l[col.dossier] ?? ''), titreDossier: String(l[col.titreDossier] ?? ''), vote: vo.donnees!.votes[i] ?? '-', categorie: String(l[col.categorie] ?? 'autre'),
    })).filter((x) => x.vote !== '.');
  }, [sc.donnees, vo.donnees]);

  const annees = [...new Set(lignes.map((l) => l.date.slice(0, 4)))];
  const types = [...new Set(lignes.map((l) => l.type))];
  const mots = f.q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
  const correspondPosition = (l: { vote: string }) => !f.position || (f.position === 'P' ? /[Pp]/.test(l.vote) : f.position === 'C' ? /[Cc]/.test(l.vote) : f.position === 'A' ? /[Aa]/.test(l.vote) : f.position === 'N' ? l.vote === 'N' : l.vote === '-');
  // Base des statistiques : tous les filtres sauf la position (sinon « 100 % » quand on filtre « Contre »).
  const base = lignes.filter((l) =>
    (!f.annee || l.date.startsWith(f.annee)) &&
    (!f.periode || l.date >= jours(f.periode === '30j' ? 30 : f.periode === '6m' ? 182 : 365)) &&
    (!f.type || l.type === f.type) && (!f.resultat || l.resultat === f.resultat) &&
    (!f.natures.length || f.natures.includes(l.categorie)) &&
    (!f.origine || (f.origine === 'projet' ? /projet de loi/i : /proposition de loi/i).test(l.objet + ' ' + l.titreDossier)) &&
    (!mots.length || mots.every((m) => (l.objet + ' ' + l.titreDossier).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(m))));

  const sel = base.filter(correspondPosition);
  if (sc.chargement || vo.chargement) return <View style={{ padding: 20, alignItems: 'center', gap: 8 }}><ActivityIndicator /><T3>Chargement de l’historique complet des scrutins…</T3></View>;
  if (sc.erreur || vo.erreur || !lignes.length) return <Card><Empty>L’historique complet des votes n’est pas encore disponible : il sera publié lors de la prochaine mise à jour des données.</Empty></Card>;

  const compte = (re: RegExp) => base.filter((l) => re.test(l.vote)).length;
  const exprimes = compte(/[PCApca]/);
  const nonVotant = compte(/^N$/);
  const delegations = compte(/[pca]/);
  const participation = base.length ? Math.round((exprimes / base.length) * 1000) / 10 : 0;
  const du = base[base.length - 1]?.date, au = base[0]?.date;
  const fmt = (iso?: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const visibles = sel.slice(0, page * PAR_PAGE);
  const filtresActifs = !!(f.annee || f.periode || f.type || f.position || f.resultat || f.q || f.natures.length || f.origine);

  const Ligne = ({ children }: { children: React.ReactNode }) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  );

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat value={`${participation} %`} label="Participation aux scrutins" color={c.acc} />
        <Stat value={String(base.length)} label="Scrutins pris en compte" color={c.ink} />
      </View>
      <T3>{`Période : du ${fmt(du)} au ${fmt(au)}${vo.donnees?.debutMandat ? ` (mandat depuis le ${fmt(vo.donnees.debutMandat)})` : ''}. Méthode : votes exprimés (pour, contre, abstention, délégations comprises) divisés par le nombre de scrutins publics de la période pendant le mandat. ${exprimes} votes exprimés, dont ${delegations} par délégation ; ${nonVotant} fois non-votant (par exemple en présidant la séance).`}</T3>
      <T3>Attention : ne pas voter à un scrutin public ne signifie pas être absent de l’Assemblée (travail en commission, en circonscription, autre réunion). Ce taux ne mesure pas la présence.</T3>

      <ChampRecherche value={f.q} onChange={(q) => maj({ q })} placeholder="Rechercher un scrutin : mot-clé, texte, article…" />
      <Ligne>
        {NATURES_COURTES.map(([k, lib]) => <Chip key={k} selected={f.natures.includes(k)} onPress={() => maj({ natures: f.natures.includes(k) ? f.natures.filter((x) => x !== k) : [...f.natures, k] })}>{`${lib} (${lignes.filter((l) => l.categorie === k).length})`}</Chip>)}
      </Ligne>
      <Ligne>
        <Chip selected={f.origine === 'projet'} onPress={() => maj({ origine: f.origine === 'projet' ? null : 'projet' })}>Projets de loi</Chip>
        <Chip selected={f.origine === 'proposition'} onPress={() => maj({ origine: f.origine === 'proposition' ? null : 'proposition' })}>Propositions de loi</Chip>
      </Ligne>
      <Ligne>
        <Chip selected={!f.periode && !f.annee} onPress={() => maj({ periode: null, annee: null })}>Tout le mandat</Chip>
        <Chip selected={f.periode === '30j'} onPress={() => maj({ periode: '30j', annee: null })}>30 jours</Chip>
        <Chip selected={f.periode === '6m'} onPress={() => maj({ periode: '6m', annee: null })}>6 mois</Chip>
        <Chip selected={f.periode === '1a'} onPress={() => maj({ periode: '1a', annee: null })}>1 an</Chip>
        {annees.map((a) => <Chip key={a} selected={f.annee === a} onPress={() => maj({ annee: f.annee === a ? null : a, periode: null })}>{a}</Chip>)}
      </Ligne>
      <Ligne>
        {(['P', 'C', 'A', 'N', '-'] as const).map((p) => <Chip key={p} selected={f.position === p} onPress={() => maj({ position: f.position === p ? null : p })}>{`${POSITIONS[p][0]} (${compte(p === 'P' ? /[Pp]/ : p === 'C' ? /[Cc]/ : p === 'A' ? /[Aa]/ : p === 'N' ? /^N$/ : /^-$/)})`}</Chip>)}
      </Ligne>
      <Ligne>
        {types.map((t) => <Chip key={t} selected={f.type === t} onPress={() => maj({ type: f.type === t ? null : t })}>{t}</Chip>)}
        <Chip selected={f.resultat === 'Adopté'} onPress={() => maj({ resultat: f.resultat === 'Adopté' ? null : 'Adopté' })}>Adoptés</Chip>
        <Chip selected={f.resultat === 'Rejeté'} onPress={() => maj({ resultat: f.resultat === 'Rejeté' ? null : 'Rejeté' })}>Rejetés</Chip>
      </Ligne>
      {filtresActifs ? <Pressable onPress={() => maj({ annee: null, periode: null, type: null, position: null, resultat: null, q: '', natures: [], origine: null })}><Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Effacer les filtres</Text></Pressable> : null}

      <Card>
        {visibles.length ? visibles.map((l, i) => {
          const [lib, ton] = POSITIONS[l.vote] ?? POSITIONS['-'];
          const t = data.textes.find((x) => x.id === l.dossier);
          return (
            <Row key={l.id} last={i === visibles.length - 1} style={{ alignItems: 'flex-start' }} label={l.objet}
              onPress={() => go(`/scrutin/${l.numero}`)}>
              <Grow gap={5}>
                <T3>{`${fmt(l.date)} · ${(NATURES[l.categorie] ?? NATURES.autre)[0].toLowerCase()} · n° ${l.numero}`}</T3>
                <T1 style={{ fontSize: 15 }} numberOfLines={4}>{l.objet}</T1>
                {l.titreDossier && !l.objet.toLowerCase().includes(l.titreDossier.toLowerCase().slice(0, 40)) ? <T2 numberOfLines={2}>{`Texte : ${l.titreDossier}`}</T2> : null}
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Pill tone={ton}>{lib}</Pill>
                  <Pill tone={l.resultat === 'Adopté' ? 'done' : 'neutral'}>{`${l.resultat} · ${l.pour} pour, ${l.contre} contre, ${l.abstention} abst.`}</Pill>
                </View>
                <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/scrutins/${l.numero}`)}>
                  <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.acc }}>Scrutin officiel →</Text>
                </Pressable>
              </Grow>
            </Row>
          );
        }) : <Empty>Aucun scrutin ne correspond à ces filtres.</Empty>}
      </Card>
      {sel.length > visibles.length ? (
        <Pressable accessibilityRole="button" onPress={() => setPage(page + 1)} style={{ alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{`Afficher plus (${sel.length - visibles.length} restants)`}</Text>
        </Pressable>
      ) : null}
      <Kicker>{`Source : Assemblée nationale, ${sc.donnees?.nombre ?? 0} scrutins publics de la 17e législature`}</Kicker>
    </View>
  );
}

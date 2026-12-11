import { Pressable, ScrollView, Text, View } from 'react-native';
import { maintenantParis } from '@/data/direct';
import { useAmendements } from '@/data/activite';
import { STATUTS_TEXTE, useJournee } from '@/data/journee';
import { correspondInterets, useFocusCollaborateur } from '@/data/profil';
import { formatJour, minutes, useData } from '@/data/store';
import type { Depute, Reunion } from '@/data/types';
import { F, lisible, useTheme } from '@/theme';
import { AmendementsADefendre } from './AmendementsADefendre';
import { Portrait } from './deputes';
import { BadgeStatut } from './Journee';
import { Empty, go, ReunionItem, TexteRow } from './items';
import { Card, Chip, H2, Kicker, T1, T2, T3, Title } from './ui';

/** « Bonjour Romain Baubry », « Bonjour Emma »… et une phrase qui dit ce que montre l'accueil. */
export function Salutation() {
  const { data, profil } = useData();
  const n = maintenantParis();
  const moi = profil?.type === 'depute' ? data.deputes.find((d) => d.id === profil.deputes[0]) : undefined;
  const nom = moi?.nom ?? profil?.prenom;
  const jour = new Date(n.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const sous = profil?.type === 'depute' ? 'Votre journée parlementaire en un coup d’œil.'
    : profil?.type === 'collaborateur' ? 'L’essentiel de la journée de vos députés.'
    : 'Ce qui se joue aujourd’hui à l’Assemblée nationale, expliqué simplement.';
  return (
    <View style={{ gap: 4 }}>
      <Kicker>{jour}</Kicker>
      <Title>{nom ? `Bonjour ${nom}` : 'Ce qui se joue à l’Assemblée'}</Title>
      <T2>{sous}</T2>
    </View>
  );
}

/** Réunions à venir d'un organe (aujourd'hui puis prochains jours), sans présumer de la présence de quiconque. */
function prochainesReunions(agenda: Reunion[], organe: string | undefined, n: { date: string; minutes: number }, max = 3) {
  if (!organe) return [];
  return agenda.filter((e) => e.organe === organe && e.etat !== 'annulee' && (e.date > n.date || (e.date === n.date && minutes(e.heure) >= n.minutes - 120))).slice(0, max);
}

/** Espace du député : sa commission, la séance du jour, ses amendements à défendre. */
export function EspaceDepute({ d }: { d: Depute }) {
  const c = useTheme();
  const { data } = useData();
  const n = maintenantParis();
  const com = data.organes[d.commission];
  const reunions = prochainesReunions(data.agenda, d.commission, n);
  return (
    <View style={{ gap: 12 }}>
      <Pressable accessibilityRole="link" onPress={() => go(`/depute/${d.id}`)}>
        <Card style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Portrait d={d} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <T1>{d.nom}</T1>
            <T3>{[data.groupes.find((g) => g.id === d.groupe)?.abrege, d.circonscription].filter(Boolean).join(' · ')}</T3>
            {com ? <T3 color={com.couleur}>{com.nom}</T3> : null}
          </View>
          <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Ma fiche →</Text>
        </Card>
      </Pressable>
      <Section2 titre={com ? `Ma commission · ${com.court ?? com.nom}` : 'Ma commission'} lien={d.commission ? `/organe/${d.commission}` : undefined}>
        {reunions.length ? <Card>{reunions.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === reunions.length - 1} />)}</Card> : <Card><Empty>Aucune réunion annoncée pour votre commission.</Empty></Card>}
      </Section2>
      <AmendementsADefendre id={d.id} ouvrir={(q) => go(`/depute/${d.id}/activite?${q}`)} />
      <TableauPro d={d} />
    </View>
  );
}

const plusJours = (iso: string, n: number) => { const [y, m, j] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, j + n)).toISOString().slice(0, 10); };
/** L'essentiel pour gagner du temps : votes annoncés, textes suivis, résultats récents, changements d'ordre du jour. */
function TableauPro({ d }: { d: Depute }) {
  const c = useTheme();
  const { data, suivis } = useData();
  const n = maintenantParis();
  const { lignes, titres } = useAmendements(d.id);
  const fin = plusJours(n.date, 7);
  const aVenir = (e: Reunion) => e.date > n.date || (e.date === n.date && minutes(e.heure) > n.minutes);
  const votes = data.agenda.filter((e) => e.organe === 'seance' && aVenir(e) && e.date <= fin && e.etat !== 'annulee' && ((e.genres ?? []).some((g) => ['vote-solennel', 'censure'].includes(g)) || (e.points ?? []).some((p) => /^vote|explications de vote/i.test(p)))).slice(0, 3);
  const textesSuivis = data.textes.filter((t) => suivis.textes.includes(t.id)).sort((a, b) => ((a.derniereActivite ?? '') < (b.derniereActivite ?? '') ? 1 : -1)).slice(0, 3);
  const recents = lignes.filter((l) => l.role === 'A' && l.etat === 'adopte' && l.dateEtat >= plusJours(n.date, -14)).sort((a, b) => (a.dateEtat < b.dateEtat ? 1 : -1));
  const changements = data.agenda.filter((e) => e.date >= n.date && e.date <= fin && (e.etat === 'annulee' || e.etat === 'reportee') && (e.organe === d.commission || e.organe === 'seance'));
  return (
    <>
      {votes.length ? (
        <Section2 titre="Prochains votes annoncés" lien="/agenda">
          <Card>{votes.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === votes.length - 1} />)}</Card>
        </Section2>
      ) : null}
      {textesSuivis.length ? (
        <Section2 titre="Mes textes suivis" lien="/suivis">
          <Card>{textesSuivis.map((t, i) => <TexteRow key={t.id} t={t} last={i === textesSuivis.length - 1} />)}</Card>
        </Section2>
      ) : null}
      {recents.length ? (
        <Section2 titre={`Résultats récents · ${recents.length} amendement${recents.length > 1 ? 's' : ''} adopté${recents.length > 1 ? 's' : ''}`} lien={`/depute/${d.id}/activite?vue=amendements&role=A&groupe=termine`}>
          <Card>
            {recents.slice(0, 3).map((l, i) => (
              <Pressable key={l.uid} accessibilityRole="link" onPress={() => go(`/amendement/${l.uid}`)} style={{ padding: 12, gap: 2, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                <T1 style={{ fontSize: 15 }}>{`Amendement n° ${l.numero} adopté`}</T1>
                <T3 numberOfLines={2}>{`${titres[l.dossier] ?? l.texte} · ${formatJour(l.dateEtat, n.date)}`}</T3>
              </Pressable>
            ))}
          </Card>
        </Section2>
      ) : null}
      {changements.length ? (
        <Section2 titre="Changements d’ordre du jour">
          <Card style={{ padding: 12, gap: 4 }}>
            {changements.slice(0, 4).map((e) => <T2 key={e.id}>{`${formatJour(e.date, n.date)} · ${e.heure} · ${e.organe === 'seance' ? 'séance publique' : data.organes[e.organe]?.court ?? 'commission'} : ${e.etat === 'annulee' ? 'annulée' : 'reportée'}`}</T2>)}
          </Card>
        </Section2>
      ) : null}
    </>
  );
}

function Section2({ titre, lien, children }: { titre: string; lien?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <H2 right={lien ? <Chip onPress={() => go(lien)}>Tout voir</Chip> : undefined}>{titre}</H2>
      {children}
    </View>
  );
}

/** Pastilles photo des députés d'un collaborateur, avec « Tous mes députés ». */
export function SelecteurDeputes() {
  const c = useTheme();
  const { deputes, focus, choisir } = useFocusCollaborateur();
  if (deputes.length < 2) return null;
  const Pastille = ({ id, label, children }: { id: string; label: string; children: React.ReactNode }) => {
    const on = focus === id;
    return (
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => choisir(id)} style={{ alignItems: 'center', gap: 4, width: 70 }}>
        <View style={{ padding: 2, borderRadius: 32, borderWidth: 2.5, borderColor: on ? c.acc : 'transparent' }}>{children}</View>
        <Text numberOfLines={1} style={{ fontFamily: on ? F.ui8 : F.ui6, fontSize: 12, color: on ? c.ink : c.mut }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
      <Pastille id="tous" label="Tous">
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{deputes.length}</Text></View>
      </Pastille>
      {deputes.map((d) => <Pastille key={d.id} id={d.id} label={d.nom.split(' ').slice(-1)[0]}><Portrait d={d} size={52} /></Pastille>)}
    </ScrollView>
  );
}

/** Une carte par député suivi par le collaborateur : commission, prochaines réunions, amendements à venir. */
function CarteDeputeCollab({ d }: { d: Depute }) {
  const c = useTheme();
  const { data } = useData();
  const n = maintenantParis();
  const { lignes } = useAmendements(d.id);
  const avenir = lignes.filter((l) => l.role === 'A' && l.etat === 'aExaminer');
  const prochain = [...avenir].sort((a, b) => (a.dateEtat < b.dateEtat ? -1 : 1))[0];
  const com = data.organes[d.commission];
  const reunions = prochainesReunions(data.agenda, d.commission, n, 2);
  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <Pressable accessibilityRole="link" onPress={() => go(`/depute/${d.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Portrait d={d} size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <T1>{d.nom}</T1>
          {com ? <T3 color={com.couleur}>{com.court ?? com.nom}</T3> : null}
        </View>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Fiche →</Text>
      </Pressable>
      {reunions.map((e) => (
        <Pressable key={e.id} accessibilityRole="link" onPress={() => go(`/reunion/${e.uid}`)} style={{ flexDirection: 'row', gap: 10 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink, width: 92 }}>{`${formatJour(e.date, n.date)} ${e.heure}`}</Text>
          <T2 style={{ flex: 1 }}>{e.objet}</T2>
        </Pressable>
      ))}
      {!reunions.length ? <T3>Aucune réunion de commission annoncée.</T3> : null}
      <Pressable accessibilityRole="link" onPress={() => go(`/depute/${d.id}/activite?vue=amendements&role=A&groupe=avenir`)}>
        <Text style={{ fontFamily: F.ui7, fontSize: 13, color: avenir.length ? c.acc : c.mut }}>
          {avenir.length ? `${avenir.length} amendement${avenir.length > 1 ? 's' : ''} à défendre${prochain ? ` · prochain examen ${formatJour(prochain.dateEtat, n.date).toLowerCase()}${prochain.heure ? ` à ${prochain.heure}` : ''}` : ''} →` : 'Aucun amendement en attente d’examen'}
        </Text>
      </Pressable>
    </Card>
  );
}

export function EspaceCollaborateur() {
  const { actifs, deputes } = useFocusCollaborateur();
  return (
    <View style={{ gap: 12 }}>
      <SelecteurDeputes />
      {actifs.length === 1 && deputes.length > 0 ? <EspaceDepute d={actifs[0]} /> : actifs.map((d) => <CarteDeputeCollab key={d.id} d={d} />)}
      {!deputes.length ? <Card><Empty>Ajoutez vos députés dans votre profil.</Empty></Card> : null}
    </View>
  );
}

/** Accueil citoyen : la journée expliquée, ses sujets, son député. */
export function EspaceCitoyen() {
  const c = useTheme();
  const { data, profil } = useData();
  const n = maintenantParis();
  const j = useJournee(n.date);
  const interets = profil?.interets ?? [];
  const sujets = interets.length ? data.textes.filter((t) => correspondInterets(t.titre + ' ' + (t.resume ?? ''), interets).length).slice(0, 4) : [];
  const monDepute = data.deputes.find((d) => d.id === profil?.deputes[0]);
  const groupe = j?.reserveA?.replace(/^groupe /i, '');
  return (
    <View style={{ gap: 14 }}>
      <Pressable accessibilityRole="link" disabled={!j} onPress={() => go(`/journee/${n.date}`)}>
        <Card style={{ padding: 16, gap: 8, borderLeftWidth: 5, borderLeftColor: c.live }}>
          <Kicker color={c.live}>Aujourd’hui dans l’hémicycle</Kicker>
          <Text style={{ fontFamily: F.serif, fontSize: 21, lineHeight: 26, color: c.ink }}>{j ? (groupe ? `Une journée choisie par le groupe ${groupe}` : `${j.textes.length || 'Des'} texte${j.textes.length > 1 ? 's' : ''} débattu${j.textes.length > 1 ? 's' : ''} par les députés`) : 'Pas de séance publique aujourd’hui'}</Text>
          <T2>{j ? (groupe ? 'Aujourd’hui, c’est un groupe d’opposition ou minoritaire, et non le Gouvernement, qui a choisi les textes débattus : c’est une « niche parlementaire ». Chaque groupe concerné en a une par session.' : 'Les députés débattent dans l’hémicycle, article par article, puis votent sur chaque texte.') : 'Les députés travaillent en commission ou dans leur circonscription.'}</T2>
          {j?.textes.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(['adopte', 'rejete', 'enCours'] as const).map((k) => [k, j.textes.filter((t) => t.statut === k).length] as const).filter(([, v]) => v).map(([k, v]) => <BadgeStatut key={k} statut={k} libelle={`${v} ${STATUTS_TEXTE[k].libelle.toLowerCase()}${v > 1 && k !== 'enCours' ? 's' : ''}`} />)}
            </View>
          ) : null}
          {j ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Les textes et leurs résultats, expliqués →</Text> : null}
        </Card>
      </Pressable>
      {interets.length ? (
        <View style={{ gap: 8 }}>
          <H2 right={<Chip onPress={() => go('/profil')}>Mes sujets</Chip>}>Sur vos sujets</H2>
          {sujets.length ? <Card>{sujets.map((t, i) => <TexteRow key={t.id} t={t} last={i === sujets.length - 1} />)}</Card> : <Card><Empty>Aucun texte récent sur vos sujets.</Empty></Card>}
        </View>
      ) : null}
      {monDepute ? (
        <View style={{ gap: 8 }}>
          <H2>Votre député</H2>
          <Pressable accessibilityRole="link" onPress={() => go(`/depute/${monDepute.id}`)}>
            <Card style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Portrait d={monDepute} size={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <T1>{monDepute.nom}</T1>
                <T3>{[data.groupes.find((g) => g.id === monDepute.groupe)?.nom, monDepute.circonscription].filter(Boolean).join(' · ')}</T3>
              </View>
              <Text style={{ fontFamily: F.ui8, fontSize: 13, color: lisible(c.acc, c) }}>Ses votes →</Text>
            </Card>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

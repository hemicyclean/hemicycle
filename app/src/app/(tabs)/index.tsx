import { RefreshControl, Pressable, Text, View } from 'react-native';
import { BoutonEnClair } from '@/components/comprendre';
import { CarteSeance } from '@/components/Direct';
import { DeputeRow } from '@/components/deputes';
import { Empty, go, ReunionItem } from '@/components/items';
import { Card, Chip, H2, Icon, Kicker, Pill, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { maintenantParis, useDirect } from '@/data/direct';
import { libelleCompte, STATUTS_TEXTE, useJournee, type StatutTexte } from '@/data/journee';
import { BadgeStatut } from '@/components/Journee';
import { EspaceCitoyen, EspaceCollaborateur, EspaceDepute, Salutation } from '@/components/EspacePerso';
import { notionsDans } from '@/data/glossaire';
import { ajouterJours, formatJour, useData, versDate } from '@/data/store';
import type { Flash } from '@/data/types';
import { useNouveautes } from '@/data/suivis';
import { F, useTheme } from '@/theme';

/** Importance éditoriale d'un événement (hiérarchie fixe, sans jugement politique). */
function importance(f: Flash) {
  if (/^49\.3/.test(f.titre)) return 100;
  if (/motions? de censure/i.test(f.titre) && !/constructive|proposition de loi/i.test(f.titre)) return 95;
  if (/commission mixte paritaire|CMP/i.test(f.titre)) return 80;
  if (/adopt.*d[ée]finitiv|lecture d[ée]finitive/i.test(f.titre)) return 78;
  if (/loi de finances|financement de la s[ée]curit[ée] sociale|PLF/i.test(f.titre)) return 70;
  if (f.important) return 65;
  if (f.type === 'vote') return 40;
  return 20;
}

export default function Accueil() {
  const c = useTheme();
  const { data, erreur, profil, profilCharge, chargeA, actualiserDonnees } = useData();
  const direct = useDirect();
  const n = maintenantParis();
  const nouveautes = useNouveautes();
  const mesDeputes = (profil?.deputes ?? []).map((id) => data.deputes.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
  const mesCommissions = [...new Set(mesDeputes.map((d) => d.commission).filter(Boolean))];
  const agendaCommissions = data.agenda.filter((e) => mesCommissions.includes(e.organe) && e.date >= n.date && e.etat !== 'annulee').slice(0, 3);

  // « À la une » : les événements de la semaine, du plus important au plus récent, un seul par texte.
  // Les motions de censure votées le même jour forment une seule carte.
  const limite = ajouterJours(n.date, -7);
  const tries = data.fil.filter((f) => f.date >= limite && importance(f) >= 40)
    .sort((a, b) => importance(b) - importance(a) || (a.date < b.date ? 1 : -1));
  const cleUne = (f: Flash) => f.texte || (f.type === 'vote' && /motions? de censure/i.test(f.titre) ? `censure-${f.date}` : f.id);
  const groupesUne = new Map<string, Flash[]>();
  for (const f of tries) { const k = cleUne(f); groupesUne.set(k, [...(groupesUne.get(k) ?? []), f]); }
  const une = [...groupesUne.values()].slice(0, 5);
  // Journée réservée (« niche ») du jour, sinon la prochaine dans la semaine.
  const niche = data.agenda.find((e) => e.organe === 'seance' && e.reserveA && e.etat !== 'annulee' && e.date >= n.date && e.date <= ajouterJours(n.date, 7));
  const jn = useJournee(niche?.date ?? '');
  // Les temps forts à venir : votes solennels, motions, déclarations, CMP.
  const aVenir = data.agenda.filter((e) => (e.date > n.date || (e.date === n.date && Number(e.heure.split('h')[0]) * 60 + Number(e.heure.split('h')[1] || 0) > n.minutes)) && e.date <= ajouterJours(n.date, 7) && e.etat !== 'annulee' && (e.genres ?? []).some((g) => ['vote-solennel', 'censure', 'declaration', 'cmp'].includes(g))).slice(0, 4);

  return (
    <Screen refreshControl={<RefreshControl refreshing={false} onRefresh={() => { actualiserDonnees(); direct.actualiser(); }} />}>
      <Salutation />

      {/* La séance en cours (ou la prochaine) d'abord, pour tous les profils. */}
      <CarteSeance />

      {profilCharge && !profil ? (
        <Pressable accessibilityRole="button" onPress={() => go('/profil')}>
          <Card style={{ padding: 14, gap: 4, borderColor: c.acc, borderWidth: 2 }}>
            <Kicker color={c.acc}>Personnaliser</Kicker>
            <T1 style={{ fontSize: 16 }}>Citoyen, collaborateur ou député ? Choisissez votre profil →</T1>
          </Card>
        </Pressable>
      ) : null}

      {profil?.type === 'depute' && mesDeputes[0] ? <EspaceDepute d={mesDeputes[0]} /> : profil?.type === 'collaborateur' ? <EspaceCollaborateur /> : profil ? <EspaceCitoyen /> : null}


      <Section>
        <H2>À la une</H2>
        {niche ? (() => {
          const g = data.groupes.find((x) => x.nom === niche.reserveA);
          const nb = niche.textesJour?.length ?? niche.textes?.length ?? 0;
          const enCours = niche.date === n.date && direct.seance ? direct.seance.texteLibelle : '';
          return (
            <Pressable accessibilityRole="button" onPress={() => go(`/journee/${niche.date}`)}>
              <Card style={{ padding: 16, gap: 8, borderLeftWidth: 5, borderLeftColor: g?.couleur ?? c.acc }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {niche.date === n.date ? <Pill tone="live">Aujourd’hui</Pill> : null}
                  <Kicker color={g?.couleur}>{niche.date === n.date ? 'Journée réservée' : `Journée réservée · ${formatJour(niche.date, n.date)}`}</Kicker>
                </View>
                <Text style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 24, color: c.ink }}>{`Niche du groupe ${String(niche.reserveA).replace(/^groupe /i, '')}`}</Text>
                <T2>{`${nb} texte${nb > 1 ? 's' : ''} choisi${nb > 1 ? 's' : ''} par le groupe à l’ordre du jour${enCours ? ` · en ce moment : ${enCours.charAt(0).toLowerCase() + enCours.slice(1)}` : ''}`}</T2>
                {jn ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(Object.keys(STATUTS_TEXTE) as StatutTexte[]).map((k) => [k, jn.textes.filter((t) => t.statut === k).length] as const).filter(([, v]) => v).map(([k, v]) => <BadgeStatut key={k} statut={k} libelle={libelleCompte(k, v)} />)}</View> : null}
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Les textes et leurs résultats →</Text>
                  <BoutonEnClair cle="journee-reservee" libelle="journée réservée" />
                </View>
              </Card>
            </Pressable>
          );
        })() : null}
        {une.length ? une.map((groupe) => {
          const f = groupe[0];
          const notion = notionsDans(f.titre, 1)[0];
          const t = f.texte ? data.textes.find((x) => x.id === f.texte) : undefined;
          // Plusieurs motions de censure le même jour : une carte, avec le nombre de voix de chacune.
          const censures = !f.texte && groupe.length > 1 ? groupe : null;
          const voix = censures?.map((x) => x.titre.match(/\((\d+) pour/)?.[1]).filter(Boolean) ?? [];
          const issue = censures?.every((x) => /rejet/i.test(x.titre)) ? 'rejetées' : censures?.every((x) => /adopt/i.test(x.titre)) ? 'adoptées' : 'votées';
          const titreCarte = censures ? `${['', 'Une', 'Deux', 'Trois', 'Quatre'][censures.length] ?? censures.length} motions de censure ${issue}` : t ? t.titre : f.titre;
          return (
            <Pressable key={f.id} accessibilityRole="button" onPress={() => go(`/evenement/${f.id}`)}>
              <Card style={{ padding: 16, gap: 8, borderLeftWidth: importance(f) >= 65 ? 5 : 1, borderLeftColor: importance(f) >= 65 ? c.live : c.line }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {importance(f) >= 95 ? <Pill tone="live">{/^49\.3/.test(f.titre) ? '49.3' : 'Censure'}</Pill> : null}
                  <Kicker>{formatJour(f.date, n.date)}</Kicker>
                </View>
                <Text style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 24, color: c.ink }}>{titreCarte}</Text>
                {censures && voix.length ? <T2>{`${voix.join(' et ')} voix pour`}</T2> : t ? <T2>{f.titre.replace(/ : .*$/, '')}</T2> : null}
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Comprendre →</Text>
                  {notion ? <BoutonEnClair cle={notion.cle} libelle={notion.titre.replace(/^(La |Le |L’|Les )/, '')} /> : null}
                </View>
              </Card>
            </Pressable>
          );
        }) : <Card><Empty>Pas d’événement majeur ces sept derniers jours.</Empty></Card>}
        <Chip onPress={() => go('/direct')}>Tout le fil de la séance</Chip>
      </Section>

      {nouveautes.total > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => go('/suivis')}>
          <Card style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ minWidth: 34, height: 34, borderRadius: 17, backgroundColor: c.acc, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ fontFamily: F.ui8, color: '#fff', fontSize: 15 }}>{nouveautes.total}</Text>
            </View>
            <T1 style={{ flex: 1, fontSize: 16 }}>{`nouveauté${nouveautes.total > 1 ? 's' : ''} dans vos suivis depuis votre dernière visite`}</T1>
            <Icon name="next" size={18} />
          </Card>
        </Pressable>
      ) : null}

      {aVenir.length ? (
        <Section>
          <H2 right={<Chip onPress={() => go('/agenda')}>Agenda</Chip>}>Temps forts à venir</H2>
          <Card>{aVenir.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === aVenir.length - 1} />)}</Card>
        </Section>
      ) : null}

      {erreur ? <T3>{erreur}</T3> : null}
      <T3>{`Données officielles de l’Assemblée nationale mises à jour à ${data.maintenant}${chargeA ? `, rechargées à ${chargeA.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}. Tirez vers le bas pour actualiser.`}</T3>
    </Screen>
  );
}

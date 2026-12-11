/**
 * Accueil : un tableau de bord, lisible en cinq secondes.
 * 1. le statut de la séance, en une ligne ; 2. l'information la plus importante du moment ;
 * 3. la prochaine échéance ; 4. les raccourcis vers l'activité personnelle.
 * Le détail (résultats des scrutins, répartition par groupe, explications) est à un clic,
 * dans les pages de l'événement, de la séance (/direct) et du tableau de bord complet (/espace).
 */
import { RefreshControl, Pressable, Text, View } from 'react-native';
import { CarteUne } from '@/components/Actu';
import { LigneSeance } from '@/components/Direct';
import { SelecteurDeputes, Salutation } from '@/components/EspacePerso';
import { Empty, go } from '@/components/items';
import { Card, Chip, H2, Kicker, Screen, Section, T1, T3 } from '@/components/ui';
import { enSommeil, useAmendements } from '@/data/activite';
import { maintenantParis, useDirect } from '@/data/direct';
import { jourEnClair } from '@/data/dossiersActu';
import { useFocusCollaborateur } from '@/data/profil';
import { ajouterJours, minutes, useData } from '@/data/store';
import { useNouveautes } from '@/data/suivis';
import { titreCourt } from '@/data/titres';
import type { Depute } from '@/data/types';
import { useDossiersActu } from '@/data/useDossiersActu';
import { F, useTheme } from '@/theme';

const MOIS_COURTS: Record<string, string> = { janvier: 'janv.', février: 'févr.', mars: 'mars', avril: 'avr.', mai: 'mai', juin: 'juin', juillet: 'juil.', août: 'août', septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.' };
interface Echeance { date: string; heure?: string; libelle: string; sujet?: string; detail?: string; lien: string }

export default function Accueil() {
  const c = useTheme();
  const { data, erreur, profil, profilCharge, chargeA, actualiserDonnees } = useData();
  const direct = useDirect();
  const n = maintenantParis();
  const dossiers = useDossiersActu();
  const essentiel = dossiers.une[0];

  // Prochaine échéance : le premier temps fort à venir, toutes sources confondues (la même date
  // que la page Séance et les actualités, car tout vient des mêmes données).
  const aVenir = (date: string, heure?: string) => date > n.date || (date === n.date && (!heure || minutes(heure) >= n.minutes));
  const enfants = new Set(dossiers.tous.flatMap((d) => d.enfants ?? []));
  const candidats: Echeance[] = [
    ...dossiers.tous.filter((d) => d.prochaine && !enfants.has(d.id) && aVenir(d.prochaine.date, d.prochaine.heure))
      .map((d) => ({ date: d.prochaine!.date, heure: d.prochaine!.heure, libelle: d.prochaine!.libelle, sujet: d.type === 'situation' ? d.titre : d.court ?? d.nom, detail: d.prochaine!.detail, lien: d.lien })),
    // Temps forts de la séance publique seulement : votes solennels, motions, déclarations, textes de CMP.
    ...data.agenda.filter((e) => e.organe === 'seance' && e.etat !== 'annulee' && e.date <= ajouterJours(n.date, 14) && aVenir(e.date, e.heure) && (e.genres ?? []).some((g) => ['vote-solennel', 'censure', 'declaration', 'cmp'].includes(g)))
      .map((e) => { const p = (e.points?.length ? e.points : [e.objet]).find((x) => /vote|censure|d[ée]claration|commission mixte/i.test(x)) ?? e.objet; const tc = titreCourt(p); return { date: e.date, heure: e.heure, libelle: tc.titre, sujet: ['Séance publique', ...tc.etiquettes].join(' · '), detail: 'Inscrit à l’ordre du jour officiel', lien: `/journee/${e.date}` }; }),
  ].sort((a, b) => (a.date + (a.heure ?? '').padStart(5, '0') < b.date + (b.heure ?? '').padStart(5, '0') ? -1 : 1));
  const echeance = candidats[0];

  return (
    <Screen refreshControl={<RefreshControl refreshing={false} onRefresh={() => { actualiserDonnees(); direct.actualiser(); }} />}>
      <Salutation />
      <LigneSeance />

      {profilCharge && !profil ? (
        <Pressable accessibilityRole="button" onPress={() => go('/profil')}>
          <Card style={{ padding: 14, gap: 4, borderColor: c.acc, borderWidth: 2 }}>
            <Kicker color={c.acc}>Personnaliser</Kicker>
            <T1 style={{ fontSize: 16 }}>Citoyen, collaborateur ou député ? Choisissez votre profil →</T1>
          </Card>
        </Pressable>
      ) : null}

      <Section gap={10}>
        <H2 right={<Chip onPress={() => go('/actualites')}>Actualités</Chip>}>L’essentiel</H2>
        {essentiel ? <CarteUne d={essentiel} auj={n.date} premiere enfants={dossiers.tous.filter((x) => essentiel.enfants?.includes(x.id))} /> : <Card><Empty>Pas d’événement majeur en ce moment.</Empty></Card>}
      </Section>

      {echeance ? (
        <Section gap={10}>
          <H2>Prochaine échéance</H2>
          <Pressable accessibilityRole="link" onPress={() => go(echeance.lien)} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
            <Card style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ alignItems: 'center', minWidth: 54 }}>
                <Text style={{ fontFamily: F.serifX, fontSize: 18, color: c.ink }}>{jourEnClair(echeance.date, n.date).replace(/^./, (x) => x.toUpperCase()).replace(/ (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)$/, (m) => ` ${MOIS_COURTS[m.trim()]}`)}</Text>
                {echeance.heure ? <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.mut }}>{echeance.heure.replace('h00', ' h')}</Text> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 15, lineHeight: 20, color: c.ink }}>{echeance.libelle}</Text>
                {echeance.sujet ? <T3 numberOfLines={2}>{echeance.sujet}</T3> : null}
                {echeance.detail ? <T3 numberOfLines={2} style={{ fontSize: 12 }}>{echeance.detail}</T3> : null}
              </View>
              <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.acc }}>›</Text>
            </Card>
          </Pressable>
        </Section>
      ) : null}

      <Raccourcis />

      {erreur ? <T3>{erreur}</T3> : null}
      <T3>{`Données officielles de l’Assemblée nationale mises à jour à ${data.maintenant}${chargeA ? `, rechargées à ${chargeA.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}. Tirez vers le bas pour actualiser.`}</T3>
    </Screen>
  );
}

/** Raccourcis vers l'activité personnelle : une tuile par espace, avec un seul chiffre utile. */
function Raccourcis() {
  const { data, profil } = useData();
  const nouveautes = useNouveautes();
  const { actifs, deputes } = useFocusCollaborateur();
  const pro = profil?.type === 'depute' || profil?.type === 'collaborateur';
  const d: Depute | undefined = profil?.type === 'depute' ? data.deputes.find((x) => x.id === profil.deputes[0]) : actifs.length === 1 ? actifs[0] : undefined;
  const suivis = { titre: 'Mes suivis', detail: nouveautes.total ? `${nouveautes.total} nouveauté${nouveautes.total > 1 ? 's' : ''}` : 'À jour', lien: '/suivis', alerte: nouveautes.total > 0 };
  if (!pro) {
    const monDepute = data.deputes.find((x) => x.id === profil?.deputes[0]);
    return (
      <Grille titre="Raccourcis" tuiles={[
        monDepute ? { titre: 'Mon député', detail: monDepute.nom, lien: `/depute/${monDepute.id}` } : { titre: 'Mon député', detail: 'À choisir', lien: '/profil' },
        { titre: 'Aujourd’hui', detail: 'La séance du jour', lien: `/journee/${maintenantParis().date}` },
        suivis,
        { titre: 'Comprendre', detail: '49.3, motions, budget…', lien: '/comprendre' },
      ]} plus={profil ? { libelle: 'Tout mon espace', lien: '/espace' } : undefined} />
    );
  }
  return (
    <View style={{ gap: 10 }}>
      {profil?.type === 'collaborateur' ? <SelecteurDeputes /> : null}
      {d ? <TuilesDepute d={d} suivis={suivis} /> : (
        <Grille titre="Raccourcis" tuiles={[
          { titre: 'Mes députés', detail: `${deputes.length} suivi${deputes.length > 1 ? 's' : ''}`, lien: '/mesdeputes' },
          suivis, { titre: 'Agenda', detail: 'Séance et commissions', lien: '/agenda' }, { titre: 'Rechercher', detail: 'Textes, votes, députés', lien: '/recherche' },
        ]} plus={{ libelle: 'Tout mon tableau de bord', lien: '/espace' }} />
      )}
    </View>
  );
}

function TuilesDepute({ d, suivis }: { d: Depute; suivis: Tuile }) {
  const { data } = useData();
  const n = maintenantParis();
  const { lignes } = useAmendements(d.id);
  const aExaminer = lignes.filter((l) => l.role === 'A' && !enSommeil(l) && l.etat === 'aExaminer').length;
  const com = data.organes[d.commission];
  const reunion = data.agenda.find((e) => e.organe === d.commission && e.etat !== 'annulee' && (e.date > n.date || (e.date === n.date && minutes(e.heure) >= n.minutes)));
  return (
    <Grille titre={data.deputes.length && d ? `Raccourcis · ${d.nom}` : 'Raccourcis'} tuiles={[
      { titre: 'Ma fiche', detail: data.groupes.find((g) => g.id === d.groupe)?.abrege ?? 'Votes et activité', lien: `/depute/${d.id}` },
      { titre: 'Mes amendements', detail: aExaminer ? `${aExaminer} à examiner` : 'Aucun examen programmé', lien: `/depute/${d.id}/activite?vue=amendements&role=A&groupe=avenir`, alerte: aExaminer > 0 },
      { titre: com?.court ?? 'Ma commission', detail: reunion ? `Prochaine réunion ${jourEnClair(reunion.date, n.date)}` : 'Aucune réunion annoncée', lien: d.commission ? `/organe/${d.commission}` : '/agenda' },
      suivis,
    ]} plus={{ libelle: 'Tout mon tableau de bord', lien: '/espace' }} />
  );
}

interface Tuile { titre: string; detail: string; lien: string; alerte?: boolean }
function Grille({ titre, tuiles, plus }: { titre: string; tuiles: Tuile[]; plus?: { libelle: string; lien: string } }) {
  const c = useTheme();
  return (
    <Section gap={10}>
      <H2 right={plus ? <Chip onPress={() => go(plus.lien)}>{plus.libelle}</Chip> : undefined}>{titre}</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tuiles.map((t) => (
          <Pressable key={t.titre} accessibilityRole="link" accessibilityLabel={`${t.titre}, ${t.detail}`} onPress={() => go(t.lien)} style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, opacity: pressed ? 0.75 : 1 })}>
            <Card style={{ padding: 14, gap: 4, minHeight: 78 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }} numberOfLines={1}>{t.titre}</Text>
              <Text style={{ fontFamily: F.ui6, fontSize: 13, lineHeight: 17, color: t.alerte ? c.acc : c.mut }} numberOfLines={2}>{t.detail}</Text>
            </Card>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

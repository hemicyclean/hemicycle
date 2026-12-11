import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, PanResponder, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { go } from '@/components/items';
import { BadgeStatut, SyntheseAmendements, VotesGroupes } from '@/components/Journee';
import { Icon } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { contexteJournee, expliquerTexte, libelleCompte, STATUTS_TEXTE, type StatutTexte, type TexteDuJour } from '@/data/journee';
import { useProgramme, type Diapo } from '@/data/programme';
import { useDossiersActu } from '@/data/useDossiersActu';
import { jourCourt } from '@/data/dossiersActu';
import { formatJour, minutes, useData, versDate } from '@/data/store';
import { useAmendements } from '@/data/activite';
import { useFocusCollaborateur } from '@/data/profil';
import type { Depute } from '@/data/types';
import { typeReunion } from '@/data/typesReunion';
import type { Reunion } from '@/data/types';
import { F } from '@/theme';

const NUIT = '#14213D';
const blanc = '#fff';
const doux = '#C9D1E6';
const DUREE = 9000; // durée d'une diapositive avant passage automatique

type Diapositive = { cle: string; duree?: number; contenu: ReactNode };

const Sur = ({ children, couleur = '#FFB74D' }: { children: string; couleur?: string }) => <Text style={{ fontFamily: F.ui8, fontSize: 12, color: couleur, letterSpacing: 0.9, textTransform: 'uppercase' }}>{children}</Text>;
const Gros = ({ children, taille = 32 }: { children: string; taille?: number }) => <Text style={{ fontFamily: F.serifX, fontSize: taille, lineHeight: taille * 1.12, color: blanc }}>{children}</Text>;
const Corps = ({ children }: { children: string }) => <Text style={{ fontFamily: F.ui6, fontSize: 16, lineHeight: 23, color: '#E3E7F2' }}>{children}</Text>;
const Petit = ({ children }: { children: string }) => <Text style={{ fontFamily: F.ui6, fontSize: 13, lineHeight: 18, color: '#8C96B4' }}>{children}</Text>;
const Bouton = ({ children, onPress, plein }: { children: string; onPress: () => void; plein?: boolean }) => (
  <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={{ alignSelf: 'flex-start', backgroundColor: plein ? blanc : 'transparent', borderWidth: plein ? 0 : 1, borderColor: '#ffffff66', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11 }}>
    <Text style={{ fontFamily: F.ui8, fontSize: 15, color: plein ? NUIT : blanc }}>{children}</Text>
  </Pressable>
);
function TypeBadge({ organe }: { organe: string }) {
  const { data } = useData();
  const t = typeReunion(organe, data.organes);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: '#ffffff18' }}>
      <Icon name={t.icone} size={15} color={blanc} width={2.2} />
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: blanc }}>{t.libelle}</Text>
    </View>
  );
}

/**
 * Briefing parlementaire du jour, en stories : vue d'ensemble, contexte, textes de la séance avec leur
 * résultat, commissions, résultats, prochaines échéances. Il se recalcule en direct au fil des débats.
 * Toucher à droite : suivante ; à gauche : précédente ; glisser ; appui long : pause ; glisser vers le bas : fermer.
 */
export default function Programme() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { data, profil, suivis } = useData();
  const { diapos, journee, marquerVu, changement } = useProgramme();
  const n = maintenantParis();
  useEffect(() => { marquerVu(); }, [marquerVu]);
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const pro = profil?.type === 'depute' || profil?.type === 'collaborateur';
  // L'essentiel : exactement la même information que l'accueil et les actualités (data/dossiersActu.ts).
  const essentiel = useDossiersActu().une[0];
  const diapoEssentiel: Diapositive | null = essentiel ? { cle: 'essentiel', contenu: (
    <>
      <Sur couleur={doux}>{`L’essentiel · ${essentiel.nom}`}</Sur>
      <Gros taille={30}>{essentiel.titre}</Gros>
      <Sur>{essentiel.statut}</Sur>
      <Corps>{essentiel.resume}</Corps>
      {essentiel.prochaine ? <Petit>{`Prochaine étape : ${essentiel.prochaine.libelle.charAt(0).toLowerCase() + essentiel.prochaine.libelle.slice(1)}, ${jourCourt(essentiel.prochaine.date, n.date)}${essentiel.prochaine.heure ? ` à ${essentiel.prochaine.heure.replace('h00', ' h')}` : ''}`}</Petit> : null}
      <Bouton plein onPress={() => router.push(essentiel.lien as never)}>Le détail</Bouton>
    </>
  ) } : null;
  const { deputes: mesDeputes, actifs, focus, choisir } = useFocusCollaborateur();
  const slidesPro = useMemo<Diapositive[]>(() => {
    if (!pro) return [];
    const l: Diapositive[] = [];
    const textes = journee?.textes ?? [];
    const coms = new Map(actifs.map((d) => [d.commission, d]));
    const duJour = data.agenda.filter((e) => e.date === n.date);
    const horaires = duJour.filter((e) => e.etat !== 'annulee' && (e.organe === 'seance' || coms.has(e.organe) || suivis.organes.includes(e.organe)))
      .sort((a, b) => minutes(a.heure) - minutes(b.heure));
    // Changements : réunions de mes commissions ou séances annulées/reportées, regroupées par jour.
    const changesBruts = data.agenda.filter((e) => e.date >= n.date && e.date <= versDateIso(n.date, 7) && (e.etat === 'annulee' || e.etat === 'reportee') && (coms.has(e.organe) || e.organe === 'seance'));
    const changements = [...new Map(changesBruts.map((e) => [`${e.date}|${e.organe}`, changesBruts.filter((x) => x.date === e.date && x.organe === e.organe)])).values()];
    const aVenir = (e: { date: string; heure: string }) => e.date > n.date || (e.date === n.date && minutes(e.heure) > n.minutes);
    const votes = data.agenda.filter((e) => e.organe === 'seance' && aVenir(e) && e.date <= versDateIso(n.date, 7) && e.etat !== 'annulee' && ((e.genres ?? []).some((g) => ['vote-solennel', 'censure'].includes(g)) || (e.points ?? []).some((p) => /^vote|explications de vote/i.test(p))));
    const qui = (organe: string) => { const d = coms.get(organe); return d && mesDeputes.length > 1 ? d : undefined; };

    // 1. Les horaires importants (et le choix du député pour un collaborateur)
    l.push({ cle: 'pro-horaires', duree: 12000, contenu: (
      <>
        <Sur couleur={doux}>{`Briefing · ${versDate(n.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}`}</Sur>
        {mesDeputes.length > 1 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[{ id: 'tous', nom: 'Tous mes députés' }, ...mesDeputes].map((d) => (
              <Pressable key={d.id} accessibilityRole="tab" accessibilityState={{ selected: focus === d.id }} onPress={() => choisir(d.id)} hitSlop={4}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: focus === d.id ? blanc : '#ffffff18' }}>
                {'photo' in d && d.photo ? <Image source={{ uri: d.photo }} style={{ width: 20, height: 20, borderRadius: 10 }} /> : null}
                <Text style={{ fontFamily: F.ui8, fontSize: 13, color: focus === d.id ? NUIT : blanc }}>{d.id === 'tous' ? d.nom : d.nom.split(' ').slice(-1)[0]}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Gros taille={28}>{horaires.length ? `${horaires.length} rendez-vous à l’ordre du jour` : 'Rien d’annoncé aujourd’hui'}</Gros>
        <View style={{ gap: 9 }}>
          {horaires.slice(0, 7).map((e) => { const d = qui(e.organe); const t = typeReunion(e.organe, data.organes); return (
            <View key={e.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 16, color: blanc, width: 50 }}>{e.heure}</Text>
              <Icon name={t.icone} size={16} color={doux} width={2.2} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux }}>{e.organe === 'seance' ? (journee?.reserveA ? `Séance · niche ${journee.reserveA.replace(/^groupe /i, '')}` : 'Séance publique') : data.organes[e.organe]?.court ?? data.organes[e.organe]?.nom ?? t.libelle}</Text>
                <Text numberOfLines={2} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: blanc }}>{e.objet}</Text>
              </View>
              {d?.photo ? <Image source={{ uri: d.photo }} style={{ width: 26, height: 26, borderRadius: 13 }} /> : null}
            </View>
          ); })}
          {horaires.length > 7 ? <Petit>{`et ${horaires.length - 7} autres`}</Petit> : null}
        </View>
        {changements.length ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#FFB74D' }}>{`⚠ Ordre du jour modifié cette semaine (${changements.length} jour${changements.length > 1 ? 's' : ''} concerné${changements.length > 1 ? 's' : ''}) : voir plus loin.`}</Text> : null}
        <Bouton onPress={() => go('/agenda')}>Agenda du jour →</Bouton>
        <Petit>L’agenda officiel ne dit pas qui doit être présent : ces réunions concernent votre commission ou vos suivis.</Petit>
      </>
    ) });

    // 2. La séance : tous les textes en une diapositive
    if (textes.length) l.push({ cle: 'pro-seance', contenu: (
      <>
        <Sur>{journee?.reserveA ? `Séance · niche ${journee.reserveA.replace(/^groupe /i, '')}` : 'En séance aujourd’hui'}</Sur>
        <View style={{ gap: 8 }}>
          {textes.map((t) => (
            <View key={t.id} style={{ gap: 4 }}>
              <Text numberOfLines={2} style={{ fontFamily: F.ui7, fontSize: 14, lineHeight: 19, color: blanc }}>{`${t.ordre}. ${t.titre}`}</Text>
              <BadgeStatut statut={t.statut} libelle={t.libelle} sombre />
            </View>
          ))}
        </View>
        <Bouton plein onPress={() => go(`/journee/${n.date}`)}>Détail des textes →</Bouton>
      </>
    ) });

    // 3. Amendements à défendre, député par député
    l.push({ cle: 'pro-amendements', contenu: (
      <>
        <Sur>Amendements à défendre</Sur>
        {actifs.map((d) => <LigneAmdtPro key={d.id} d={d} photo={mesDeputes.length > 1} />)}
        <Bouton onPress={() => go(actifs.length === 1 ? `/depute/${actifs[0].id}/activite?vue=amendements&role=A&groupe=avenir` : '/mesdeputes')}>Voir les amendements →</Bouton>
      </>
    ) });

    // 4. Votes à venir et changements d'ordre du jour
    if (votes.length || changements.length) l.push({ cle: 'pro-votes', contenu: (
      <>
        {votes.length ? <Sur>Votes à venir en séance</Sur> : null}
        {votes.slice(0, 4).map((e) => (
          <View key={e.id} style={{ gap: 2 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux, textTransform: 'capitalize' }}>{`${formatJour(e.date, n.date)} · ${e.heure}`}</Text>
            <Text numberOfLines={2} style={{ fontFamily: F.ui7, fontSize: 15, lineHeight: 20, color: blanc }}>{e.objet}</Text>
          </View>
        ))}
        {changements.length ? <Sur couleur="#FF8A80">Changements d’ordre du jour</Sur> : null}
        {changements.slice(0, 4).map((l) => { const e = l[0]; return (
          <View key={e.id} style={{ gap: 2 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: '#FF8A80' }}>{`${formatJour(e.date, n.date)} · ${l.length > 1 ? `${l.length} ${e.organe === 'seance' ? 'séances' : 'réunions'} ${e.etat === 'annulee' ? 'annulées' : 'reportées'}` : `${e.organe === 'seance' ? 'séance' : 'réunion'} de ${e.heure} ${e.etat === 'annulee' ? 'annulée' : 'reportée'}`}`}</Text>
            <Text numberOfLines={2} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: blanc }}>{`${e.organe === 'seance' ? 'Prévu' : data.organes[e.organe]?.court ?? 'Commission'} : ${e.objet.replace(/^suite de la discussion,?\s*/i, '')}`}</Text>
          </View>
        ); })}
        {changements.length ? <Petit>L’ordre du jour a été modifié : ces réunions n’auront pas lieu à la date prévue. Elles restent signalées pour éviter toute confusion avec une version antérieure de l’agenda.</Petit> : null}
        <Bouton onPress={() => go('/agenda')}>Agenda →</Bouton>
      </>
    ) });
    return l;
  }, [pro, data, journee, n.date, actifs, mesDeputes, focus, suivis]); // eslint-disable-line react-hooks/exhaustive-deps

  const slidesPublic = useMemo<Diapositive[]>(() => {
    if (pro) return [];
    const l: Diapositive[] = [];
    const textes = journee?.textes ?? [];
    const groupe = journee?.reserveA?.replace(/^groupe /i, '');
    const commissions = data.agenda.filter((e) => e.date === n.date && e.organe !== 'seance' && e.etat !== 'annulee');
    const seances = data.agenda.filter((e) => e.date === n.date && e.organe === 'seance' && e.etat !== 'annulee');
    const compte = (Object.keys(STATUTS_TEXTE) as StatutTexte[]).map((k) => [k, textes.filter((t) => t.statut === k).length] as const).filter(([, v]) => v);
    const jour = versDate(n.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

    // 1. Vue d'ensemble
    l.push({ cle: 'ouverture', contenu: (
      <>
        <Sur couleur={doux}>{`Aujourd’hui à l’Assemblée nationale · ${jour}`}</Sur>
        <Gros taille={34}>{groupe ? `Séance publique : niche parlementaire du groupe ${groupe}` : seances.length ? (textes.length ? `Séance publique : ${textes.length} texte${textes.length > 1 ? 's' : ''} au programme` : 'Séance publique') : 'Pas de séance publique aujourd’hui'}</Gros>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[[String(textes.length), `texte${textes.length > 1 ? 's' : ''} en séance`], [String(commissions.length), `réunion${commissions.length > 1 ? 's' : ''} hors hémicycle`], [String(textes.filter((t) => t.statut === 'adopte').length), textes.filter((t) => t.statut === 'adopte').length > 1 ? 'textes adoptés' : 'texte adopté']].map(([v, k]) => (
            <View key={k} style={{ flex: 1, backgroundColor: '#ffffff14', borderRadius: 14, padding: 12, gap: 2 }}>
              <Text style={{ fontFamily: F.serifX, fontSize: 28, color: blanc }}>{v}</Text>
              <Text style={{ fontFamily: F.ui7, fontSize: 12, color: doux }}>{k}</Text>
            </View>
          ))}
        </View>
        {compte.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{compte.map(([k, v]) => <BadgeStatut key={k} statut={k} libelle={libelleCompte(k, v)} sombre />)}</View> : null}
        {changement ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#FFB74D' }}>Du nouveau depuis votre dernière consultation.</Text> : null}
        <Petit>{profil?.type === 'depute' ? 'Votre briefing : la séance, votre commission et vos suivis.' : profil?.type === 'collaborateur' ? 'Votre briefing : la séance et l’activité de vos députés.' : 'Votre briefing : la séance du jour et ce que vous suivez.'}</Petit>
      </>
    ) });

    // 2. Contexte de la journée
    const ctx = journee ? contexteJournee(journee) : null;
    if (ctx) l.push({ cle: 'contexte', duree: 14000, contenu: (
      <>
        <Sur>{`Niche du groupe ${groupe}`}</Sur>
        {ctx.map(([q, r]) => (
          <View key={q} style={{ gap: 3 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 15, color: blanc }}>{q}</Text>
            <Text style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 20, color: '#E3E7F2' }}>{r}</Text>
          </View>
        ))}
      </>
    ) });

    // 3. Chaque texte de la séance, dans l'ordre, avec son statut à jour
    textes.forEach((t: TexteDuJour) => {
      const e = expliquerTexte(t, n.date);
      const fiche = data.textes.find((x) => x.id === t.id);
      l.push({ cle: 'texte-' + t.id, duree: 11000, contenu: (
        <>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><TypeBadge organe="seance" /><Sur couleur={doux}>{`Texte ${t.ordre} sur ${textes.length}`}</Sur></View>
          <Gros taille={t.titre.length > 120 ? 21 : 26}>{t.titre}</Gros>
          {t.resume ? <Text numberOfLines={3} style={{ fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: '#E3E7F2' }}>{t.resume}</Text> : null}
          <BadgeStatut statut={t.statut} libelle={t.libelle} grand sombre />
          <Corps>{e.quoi}</Corps>
          {t.statut === 'adopte' || t.statut === 'rejete' ? <Petit>{`Et ensuite ? ${e.suite}`}</Petit> : null}
          {t.resultat?.decompte ? <Petit>{`${t.resultat.decompte[0]} pour · ${t.resultat.decompte[1]} contre · ${t.resultat.decompte[2]} abstentions`}</Petit> : null}
          {t.resultat?.scrutin ? <VotesGroupes numero={t.resultat.scrutin} sombre /> : null}
          {t.examen ? <SyntheseAmendements uidExamen={t.examen.uid} sombre /> : null}
          <Bouton plein onPress={() => go(fiche ? `/texte/${fiche.id}` : `/journee/${n.date}`)}>{fiche ? 'Fiche du texte →' : 'Détail de la journée →'}</Bouton>
        </>
      ) });
    });

    // Séance sans texte législatif (questions, débats…) : une diapositive par séance
    if (!textes.length) for (const d of diapos.filter((x) => x.organe === 'Séance publique')) l.push({ cle: d.cle, contenu: <DiapoReunion d={d} organe="seance" /> });

    // 4. Les réunions qui me concernent, puis toutes les autres réunions du jour, par nature
    const miennes = diapos.filter((x) => x.organe !== 'Séance publique');
    for (const d of miennes) { const e = data.agenda.find((x) => (x.uid ?? String(x.id)) === d.cle); l.push({ cle: d.cle, contenu: <DiapoReunion d={d} organe={e?.organe ?? ''} /> }); }
    const autres = commissions.filter((e) => !miennes.some((d) => d.cle === (e.uid ?? String(e.id))));
    if (autres.length) {
      const parType = new Map<string, Reunion[]>();
      for (const e of autres) { const k = typeReunion(e.organe, data.organes).libelle; parType.set(k, [...(parType.get(k) ?? []), e]); }
      l.push({ cle: 'commissions', duree: 12000, contenu: (
        <>
          <Sur>Hors de l’hémicycle</Sur>
          <Gros taille={26}>{`${autres.length} autre${autres.length > 1 ? 's' : ''} réunion${autres.length > 1 ? 's' : ''} aujourd’hui`}</Gros>
          {[...parType].slice(0, 4).map(([type, liste]) => (
            <View key={type} style={{ gap: 4 }}>
              <TypeBadge organe={liste[0].organe} />
              {liste.slice(0, 3).map((e) => (
                <View key={e.id}>
                  <Text numberOfLines={2} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: '#E3E7F2' }}>{`${e.heure} · ${data.organes[e.organe]?.court ?? data.organes[e.organe]?.nom ?? ''} — ${e.objet}`}</Text>
                </View>
              ))}
              {liste.length > 3 ? <Petit>{`et ${liste.length - 3} autre${liste.length - 3 > 1 ? 's' : ''}`}</Petit> : null}
            </View>
          ))}
          <Bouton onPress={() => go('/agenda')}>Tout l’agenda du jour →</Bouton>
        </>
      ) });
    }

    // 5. Résultats du jour
    const votes = (data.scrutinsDirect ?? []).filter((x) => x.date === n.date);
    const decides = textes.filter((t) => t.statut === 'adopte' || t.statut === 'rejete');
    if (seances.length) l.push({ cle: 'resultats', contenu: (
      <>
        <Sur>Les résultats du jour</Sur>
        {decides.length ? decides.map((t) => (
          <View key={t.id} style={{ gap: 4 }}>
            <BadgeStatut statut={t.statut} libelle={t.libelle} sombre />
            <Text numberOfLines={2} style={{ fontFamily: F.serif, fontSize: 18, lineHeight: 23, color: blanc }}>{t.titre}</Text>
          </View>
        )) : <Corps>Aucun texte n’a encore de résultat officiel aujourd’hui.</Corps>}
        {votes.length ? (
          <View style={{ gap: 6 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 14, color: blanc }}>{`${votes.length} scrutin${votes.length > 1 ? 's' : ''} public${votes.length > 1 ? 's' : ''}`}</Text>
            {votes.slice(0, 4).map((v) => <Text key={v.numero} numberOfLines={2} style={{ fontFamily: F.ui6, fontSize: 13, lineHeight: 18, color: '#E3E7F2' }}>{`${v.resultat === 'Adopté' ? '✓' : '✕'} ${v.objet} (${v.pour} pour, ${v.contre} contre)`}</Text>)}
          </View>
        ) : null}
        <Petit>Les votes à main levée ne sont publiés qu’avec le compte rendu : ils apparaissent ici dès leur publication.</Petit>
      </>
    ) });

    // 6. Prochaines échéances
    const prochaines = data.agenda.filter((e) => e.date > n.date && e.date <= versDateIso(n.date, 8) && e.etat !== 'annulee' && (e.reserveA || (e.genres ?? []).some((g) => ['vote-solennel', 'censure', 'declaration', 'cmp'].includes(g)) || suivis.organes.includes(e.organe)));
    const uniques = prochaines.filter((e, i, a) => !e.reserveA || a.findIndex((x) => x.reserveA === e.reserveA && x.date === e.date) === i).slice(0, 5);
    if (uniques.length) l.push({ cle: 'echeances', contenu: (
      <>
        <Sur>Prochaines échéances</Sur>
        <Bouton onPress={() => go('/agenda')}>Agenda →</Bouton>
        {uniques.map((e) => (
          <View key={e.id} style={{ gap: 3 }} hitSlop={4}>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux, textTransform: 'capitalize' }}>{`${formatJour(e.date, n.date)} · ${e.heure}`}</Text>
            <Text numberOfLines={2} style={{ fontFamily: F.serif, fontSize: 18, lineHeight: 23, color: blanc }}>{e.reserveA ? `Niche du groupe ${e.reserveA.replace(/^groupe /i, '')}` : e.objet}</Text>
          </View>
        ))}
      </>
    ) });

    // 7. Fin
    l.push({ cle: 'fin', contenu: (
      <>
        <Gros>C’est tout pour l’instant.</Gros>
        <Corps>Ce briefing se met à jour au fil des débats : résultats, changements d’ordre du jour, décisions.</Corps>
        <View style={{ gap: 10 }}>
          {journee ? <Bouton plein onPress={() => go(`/journee/${n.date}`)}>Toute la journée en détail →</Bouton> : null}
          <Bouton onPress={() => go('/agenda')}>Agenda</Bouton>
          <Bouton onPress={() => go('/suivis')}>Mes suivis</Bouton>
        </View>
        <Petit>Établi à partir de l’agenda officiel, d’eLiasse et des scrutins publiés. Vos rendez-vous personnels n’y figurent pas.</Petit>
      </>
    ) });
    return l;
  }, [pro, data, journee, diapos, n.date, profil, suivis, changement]); // eslint-disable-line react-hooks/exhaustive-deps
  const slides = [...(diapoEssentiel ? [diapoEssentiel] : []), ...(pro ? slidesPro : slidesPublic)];

  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  const progres = useRef(new Animated.Value(0)).current;
  const iRef = useRef(0); iRef.current = i;
  const aller = (k: number) => { if (k >= slides.length) return fermer(); setI(Math.max(0, k)); };
  const allerRef = useRef(aller); allerRef.current = aller;

  // Défilement automatique, suspendu pendant l'appui long.
  const dejaFait = useRef({ i: -1, v: 0 });
  useEffect(() => {
    if (dejaFait.current.i !== i) { progres.setValue(0); dejaFait.current = { i, v: 0 }; }
    if (pause) { progres.stopAnimation((v) => { dejaFait.current.v = v; }); return; }
    const reste = 1 - dejaFait.current.v;
    const anim = Animated.timing(progres, { toValue: 1, duration: (slides[i]?.duree ?? DUREE) * reste, easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => { if (finished) allerRef.current(iRef.current + 1); });
    return () => { anim.stop(); progres.stopAnimation((v) => { if (dejaFait.current.i === iRef.current) dejaFait.current.v = v; }); };
  }, [i, pause, slides.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Glisser à gauche / à droite pour changer de diapositive, vers le bas pour fermer.
  const glisse = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => (Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4) || (g.dy > 30 && g.dy > Math.abs(g.dx) * 2),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 90 && Math.abs(g.dx) < 60) return fermerRef.current();
      if (g.dx < -40) allerRef.current(iRef.current + 1); else if (g.dx > 40) allerRef.current(iRef.current - 1);
    },
  })).current;
  const fermerRef = useRef(fermer); fermerRef.current = fermer;

  const slide = slides[Math.min(i, slides.length - 1)];
  return (
    <View style={{ flex: 1, backgroundColor: NUIT, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }} {...glisse.panHandlers}>
      <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 12 }}>
        {slides.map((s, k) => (
          <View key={s.cle} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: '#ffffff40', overflow: 'hidden' }}>
            {k < i ? <View style={{ flex: 1, backgroundColor: blanc }} /> : k === i ? <Animated.View style={{ height: 3, backgroundColor: blanc, width: progres.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10 }}>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux, letterSpacing: 0.8, textTransform: 'uppercase' }}>{pause ? 'En pause' : pro ? 'Briefing pro' : 'Mon briefing'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer le briefing" hitSlop={14} onPress={fermer} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 28, color: blanc, lineHeight: 30 }}>×</Text>
        </Pressable>
      </View>
      {/* Zone tactile : tiers gauche = précédente, reste = suivante, appui long = pause.
          Les boutons et liens de la diapositive captent leurs propres touchers. */}
      <Pressable
        accessibilityRole="adjustable" accessibilityLabel={`Diapositive ${i + 1} sur ${slides.length}`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => aller(i + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onPress={(e) => { const x = e.nativeEvent.pageX ?? e.nativeEvent.locationX; aller(x < width * 0.33 ? i - 1 : i + 1); }}
        onLongPress={() => setPause(true)} delayLongPress={220} onPressOut={() => setPause(false)}
        style={{ flex: 1 }}>
        <View key={slide.cle} style={{ flex: 1, paddingHorizontal: 24, paddingTop: 26, gap: 16 }}>{slide.contenu}</View>
      </Pressable>
      <Text style={{ textAlign: 'center', fontFamily: F.ui6, fontSize: 11, color: '#6F7A99' }}>Touchez à droite ou à gauche · maintenez pour mettre en pause</Text>
    </View>
  );
}

const versDateIso = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function DiapoReunion({ d, organe }: { d: Diapo; organe: string }) {
  return (
    <>
      <TypeBadge organe={organe} />
      <Text style={{ fontFamily: F.serifX, fontSize: 52, color: blanc }}>{d.heure}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: d.couleur }} />
        <Text style={{ fontFamily: F.ui8, fontSize: 15, color: blanc }}>{d.organe || d.titre}</Text>
      </View>
      <Sur>{d.pourquoi}</Sur>
      <Text style={{ fontFamily: F.serif, fontSize: 21, lineHeight: 27, color: blanc }} numberOfLines={6}>{d.objet}</Text>
      {d.explication ? (
        <View style={{ backgroundColor: '#ffffff14', borderRadius: 14, padding: 14, gap: 4 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 12, color: '#8FB3FF', letterSpacing: 0.6 }}>EN CLAIR</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: '#E3E7F2' }}>{d.explication}</Text>
        </View>
      ) : null}
      <Bouton plein onPress={() => go(d.lien)}>Voir la fiche →</Bouton>
    </>
  );
}


/** Amendements d'un député en attente d'examen, avec la prochaine échéance. */
function LigneAmdtPro({ d, photo }: { d: Depute; photo: boolean }) {
  const { lignes, chargement } = useAmendements(d.id);
  const n = maintenantParis();
  const avenir = lignes.filter((l) => l.role === 'A' && l.etat === 'aExaminer').sort((a, b) => (a.dateEtat < b.dateEtat ? -1 : 1));
  const aujourdhui = avenir.filter((a) => a.dateEtat === n.date).length;
  const p = avenir[0];
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      {photo && d.photo ? <Image source={{ uri: d.photo }} style={{ width: 34, height: 34, borderRadius: 17 }} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        {photo ? <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux }}>{d.nom}</Text> : null}
        <Text style={{ fontFamily: F.serif, fontSize: 22, color: blanc }}>{chargement ? '…' : avenir.length ? `${avenir.length} à examiner${aujourdhui ? `, dont ${aujourdhui} aujourd’hui` : ''}` : 'Aucun en attente'}</Text>
        {p ? <Text style={{ fontFamily: F.ui6, fontSize: 13, color: '#E3E7F2' }}>{`Prochain : ${formatJour(p.dateEtat, n.date).toLowerCase()}${p.heure ? ` à ${p.heure}` : ''} · n° ${p.numero}`}</Text> : null}
      </View>
    </View>
  );
}

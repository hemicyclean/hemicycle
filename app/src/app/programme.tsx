import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { go } from '@/components/items';
import { BadgeStatut, SyntheseAmendements, VotesGroupes } from '@/components/Journee';
import { Icon } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { contexteJournee, expliquerTexte, libelleCompte, STATUTS_TEXTE, type StatutTexte, type TexteDuJour } from '@/data/journee';
import { useProgramme, type Diapo } from '@/data/programme';
import { formatJour, useData, versDate } from '@/data/store';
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

  const slides = useMemo<Diapositive[]>(() => {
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
                <Pressable key={e.id} accessibilityRole="link" onPress={() => go(`/reunion/${e.uid}`)} hitSlop={4}>
                  <Text numberOfLines={2} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: '#E3E7F2' }}>{`${e.heure} · ${data.organes[e.organe]?.court ?? data.organes[e.organe]?.nom ?? ''} — ${e.objet}`}</Text>
                </Pressable>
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
        {uniques.map((e) => (
          <Pressable key={e.id} accessibilityRole="link" onPress={() => go(e.reserveA ? `/journee/${e.date}` : `/reunion/${e.uid}`)} style={{ gap: 3 }} hitSlop={4}>
            <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux, textTransform: 'capitalize' }}>{`${formatJour(e.date, n.date)} · ${e.heure}`}</Text>
            <Text numberOfLines={2} style={{ fontFamily: F.serif, fontSize: 18, lineHeight: 23, color: blanc }}>{e.reserveA ? `Niche du groupe ${e.reserveA.replace(/^groupe /i, '')}` : e.objet}</Text>
          </Pressable>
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
  }, [data, journee, diapos, n.date, profil, suivis, changement]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: doux, letterSpacing: 0.8, textTransform: 'uppercase' }}>{pause ? 'En pause' : 'Mon briefing'}</Text>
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


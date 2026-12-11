import * as WebBrowser from 'expo-web-browser';
import { maintenantParis, useDirect } from '@/data/direct';
import { directPour, PAGE_DIRECTS } from '@/data/seance';
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { ETAPES, THEME_COULEUR } from '@/data/demo';
import { formatJour, minutes, useData } from '@/data/store';
import type { Flash, Reunion, Texte } from '@/data/types';
import { typeReunion } from '@/data/typesReunion';
import { titreCourt } from '@/data/titres';
import { F, useTheme, lisible } from '@/theme';
import { Dot, Grow, Icon, Kicker, Pill, Row, T1, T3 } from './ui';

const TYPES: Record<Flash['type'], [string, string]> = {
  seance: ['Séance', '#C0392B'], commission: ['Commission', '#E67E22'], vote: ['Vote', '#1E8449'],
  amendement: ['Amendements', '#2E86C1'], delai: ['Délai', '#8A5300'], agenda: ['Agenda', '#7D3C98'],
};
export const TYPE_LABELS = TYPES;

export const go = (href: string) => router.push(href as Href);

export function TexteRow({ t, last }: { t: Texte; last?: boolean }) {
  return (
    <Row last={last} onPress={() => go(`/texte/${t.id}`)} label={t.titre}>
      <Grow gap={5}>
        <Kicker color={THEME_COULEUR[t.theme] ?? undefined}>{`${t.theme} · ${t.type}`}</Kicker>
        <T1>{t.titre}</T1>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Pill tone={t.tone}>{t.statut}</Pill>
          <T3>{`Étape ${t.etape + 1} sur ${ETAPES.length}`}</T3>
        </View>
      </Grow>
      <Icon name="next" size={18} />
    </Row>
  );
}

export const ouvrirVideo = (url: string) => WebBrowser.openBrowserAsync(url);

/**
 * Bouton vidéo : actif seulement si une vidéo officielle existe (direct confirmé ou replay en ligne).
 * Sinon, l'indisponibilité est indiquée sans bouton actif.
 */
export function BoutonVideo({ etat, url }: { etat: 'direct' | 'replay' | 'attente' | 'non-signalee' | 'portail'; url?: string }) {
  const c = useTheme();
  if (etat === 'attente' || etat === 'non-signalee') {
    return (
      <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: c.line, borderStyle: 'dashed' }}>
        <Icon name="play" size={12} color={c.mut} width={2.4} />
        <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.mut }}>{etat === 'attente' ? 'Vidéo pas encore en ligne' : 'Retransmission non signalée'}</Text>
      </View>
    );
  }
  const live = etat === 'direct';
  const lien = url ?? PAGE_DIRECTS;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={live ? 'Regarder en direct' : etat === 'replay' ? 'Voir le replay' : 'Ouvrir le portail vidéo'} hitSlop={6} onPress={() => ouvrirVideo(lien)}
      style={{ flexDirection: 'row', gap: 5, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, backgroundColor: live ? c.live : c.soft }}>
      <Icon name="play" size={12} color={live ? '#fff' : c.ink} width={2.4} />
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: live ? '#fff' : c.ink }}>{live ? 'En direct' : etat === 'replay' ? 'Replay' : 'Vérifier sur le portail vidéo'}</Text>
    </Pressable>
  );
}

/** État vidéo d'une réunion, d'après le replay trouvé, les directs en cours et l'heure. */
export function useVideoReunion(e: Reunion): { etat: 'direct' | 'replay' | 'attente' | 'non-signalee' | 'portail'; url?: string } | null {
  const { data } = useData();
  const { directs } = useDirect();
  if (!e?.heure || e.etat === 'annulee') return null;
  if (e.videoUrl) return { etat: 'replay', url: e.videoUrl };
  const n = maintenantParis();
  const debut = minutes(e.heure);
  const enCours = e.date === n.date && n.minutes >= debut - 5 && n.minutes < debut + 240;
  if (enCours) {
    const d = directPour(e.organe === 'seance', data.organes[e.organe]?.nom ?? '', directs);
    if (d) return { etat: 'direct', url: d.url };
    if (directs == null) return e.video ? { etat: 'portail' } : null;
    return e.video ? { etat: 'non-signalee' } : null;
  }
  if (e.videoStatut === 'attente' || (e.video && (e.date < n.date || (e.date === n.date && n.minutes >= debut + 240)) && e.date >= data.aujourdhui)) return { etat: 'attente' };
  return null;
}

export function FlashItem({ f, last }: { f: Flash; last?: boolean }) {
  const c = useTheme();
  const { data, suit } = useData();
  const org = f.organe ? data.organes[f.organe] : undefined;
  // Pour une réunion de commission : le nom court et la couleur de la commission.
  const [label, color] = f.type === 'commission' && org ? [org.court ?? org.nom, org.couleur] : TYPES[f.type];
  const mine = (f.texte && suit('textes', f.texte)) || (f.organe && suit('organes', f.organe));
  return (
    <Row last={last} style={{ alignItems: 'flex-start', borderLeftWidth: f.type === 'commission' && org ? 5 : 0, borderLeftColor: org?.couleur }} onPress={() => { const sc = f.type === 'vote' ? data.scrutins.find((x) => 'v' + x.id === f.id) : undefined; go(sc?.numero && !f.important ? `/scrutin/${sc.numero}` : f.type === 'commission' ? f.lien : `/evenement/${f.id}`); }} label={f.titre}>
      <Text style={{ fontFamily: F.ui8, fontSize: 16, width: 50, color: c.ink }}>{f.heure || '—'}</Text>
      <Grow gap={5}>
        <Kicker color={color}>{label + (f.date !== data.aujourdhui ? ' · ' + formatJour(f.date, data.aujourdhui).toLowerCase() : '')}</Kicker>
        <T1>{f.titre}</T1>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {f.important ? <Pill tone="live">{/^49\.3/.test(f.titre) ? '49.3' : /censure/i.test(f.titre) ? 'Censure' : 'Important'}</Pill> : null}
          {f.decryptage ? <Pill tone="com">Décryptage</Pill> : null}
          {f.videoUrl ? <BoutonVideo etat="replay" url={f.videoUrl} /> : null}
          {mine ? <T3 color={c.acc}>Dans vos suivis</T3> : null}
        </View>
      </Grow>
    </Row>
  );
}

export function ReunionItem({ e, withDate, last }: { e: Reunion; withDate?: boolean; last?: boolean }) {
  const c = useTheme();
  const { data, suit } = useData();
  const org = e.organe === 'seance' ? { nom: 'Séance publique', couleur: c.live } : data.organes[e.organe];
  const video = useVideoReunion(e);
  const mine = (e.texte && suit('textes', e.texte)) || suit('organes', e.organe) || e.deputes.some((d) => suit('deputes', d));
  const annulee = e.etat === 'annulee';
  const type = typeReunion(e.organe, data.organes);
  return (
    <Row last={last} style={{ alignItems: 'flex-start', opacity: annulee ? 0.65 : 1 }} onPress={e.uid ? () => go(`/reunion/${e.uid}`) : e.texte ? () => go(`/texte/${e.texte}`) : undefined} label={e.objet}>
      <Text style={{ fontFamily: F.ui8, fontSize: 17, width: 56, color: c.ink, textDecorationLine: annulee ? 'line-through' : 'none' }}>{e.heure}</Text>
      <Grow gap={5}>
        {withDate ? <Kicker>{formatJour(e.date, data.aujourdhui)}</Kicker> : null}
        {/* Une séance enchaîne souvent plusieurs points (questions, puis débats) : on les montre tous. */}
        {(e.points?.length ?? 0) > 1 ? (
          <View style={{ gap: 4 }}>
            {e.points!.slice(0, 5).map((p, i) => {
              const tc = e.organe === 'seance' ? titreCourt(p) : { titre: p, etiquettes: [] };
              return (
                <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.mut }}>{i + 1}.</Text>
                  <View style={{ flex: 1 }}>
                    <T1 style={[{ fontSize: i ? 15 : 16 }, annulee ? { textDecorationLine: 'line-through' } : null]}>{tc.titre}</T1>
                    {tc.etiquettes.length ? <T3>{tc.etiquettes.join(' · ')}</T3> : null}
                  </View>
                </View>
              );
            })}
            {e.points!.length > 5 ? <T3>{`et ${e.points!.length - 5} autre${e.points!.length - 5 > 1 ? 's' : ''} point${e.points!.length - 5 > 1 ? 's' : ''}`}</T3> : null}
          </View>
        ) : <T1 style={annulee ? { textDecorationLine: 'line-through' } : undefined}>{e.organe === 'seance' ? titreCourt(e.objet).titre : e.objet}</T1>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, backgroundColor: type.couleur + '1F' }}>
            <Icon name={type.icone} size={13} color={lisible(type.couleur, c)} width={2.2} />
            <Text style={{ fontFamily: F.ui8, fontSize: 11, color: lisible(type.couleur, c) }}>{type.libelle}</Text>
          </View>
          {e.organe !== 'seance' ? <><Dot color={org?.couleur ?? c.mut} /><T3 color={org?.couleur ?? c.acc}>{org?.court ?? org?.nom ?? e.organe}</T3></> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {annulee ? <Pill tone="live">Annulée</Pill> : e.etat === 'reportee' ? <Pill tone="live">Reportée</Pill> : e.etat === 'eventuelle' ? <Pill>Éventuelle</Pill> : null}
          {video ? <BoutonVideo {...video} /> : null}
          {mine ? <T3 color={c.acc}>Dans vos suivis</T3> : null}
        </View>
      </Grow>
    </Row>
  );
}

export function Empty({ children }: { children: string }) {
  const c = useTheme();
  return <Text style={{ padding: 22, textAlign: 'center', fontFamily: F.ui6, fontSize: 15, color: c.mut }}>{children}</Text>;
}

export function PressableCard({ onPress, children, label }: { onPress: () => void; children: React.ReactNode; label: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>{children}</Pressable>;
}

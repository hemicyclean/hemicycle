import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { ETAPES, THEME_COULEUR } from '@/data/demo';
import { formatJour, minutes, useData } from '@/data/store';
import type { Flash, Reunion, Texte } from '@/data/types';
import { F, useTheme } from '@/theme';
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

export function VideoBadge({ kind }: { kind: 'live' | 'rep' }) {
  const c = useTheme();
  const live = kind === 'live';
  return (
    <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: live ? c.live : c.soft }}>
      <Icon name="play" size={12} color={live ? '#fff' : c.ink} width={2.4} />
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: live ? '#fff' : c.ink }}>{live ? 'En direct' : 'Replay'}</Text>
    </View>
  );
}

export function FlashItem({ f, last }: { f: Flash; last?: boolean }) {
  const c = useTheme();
  const { data, suit } = useData();
  const org = f.organe ? data.organes[f.organe] : undefined;
  // Pour une réunion de commission : le nom court et la couleur de la commission.
  const [label, color] = f.type === 'commission' && org ? [org.court ?? org.nom, org.couleur] : TYPES[f.type];
  const mine = (f.texte && suit('textes', f.texte)) || (f.organe && suit('organes', f.organe));
  return (
    <Row last={last} style={{ alignItems: 'flex-start', borderLeftWidth: f.type === 'commission' && org ? 5 : 0, borderLeftColor: org?.couleur }} onPress={() => go(f.decryptage ? `/decryptage/${f.decryptage}` : f.lien)} label={f.titre}>
      <Text style={{ fontFamily: F.ui8, fontSize: 16, width: 50, color: c.ink }}>{f.heure || '—'}</Text>
      <Grow gap={5}>
        <Kicker color={color}>{label + (f.date !== data.aujourdhui ? ' · ' + formatJour(f.date, data.aujourdhui).toLowerCase() : '')}</Kicker>
        <T1>{f.titre}</T1>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {f.important ? <Pill tone="live">{/^49\.3/.test(f.titre) ? '49.3' : /censure/i.test(f.titre) ? 'Censure' : 'Important'}</Pill> : null}
          {f.decryptage ? <Pill tone="com">Décryptage</Pill> : null}
          {f.video ? <VideoBadge kind={f.video} /> : null}
          {mine ? <T3 color={c.acc}>Dans vos suivis</T3> : null}
        </View>
      </Grow>
    </Row>
  );
}

export function ReunionItem({ e, withDate, last }: { e: Reunion; withDate?: boolean; last?: boolean }) {
  const c = useTheme();
  const { data, suit } = useData();
  const org = data.organes[e.organe];
  const now = minutes(data.maintenant), start = minutes(e.heure);
  const filmee = e.video ?? (e.organe !== 'cmp' && e.organe !== 'def');
  const video = !filmee ? null : e.date < data.aujourdhui || (e.date === data.aujourdhui && now > start + 120) ? 'rep' : e.date === data.aujourdhui && now >= start ? 'live' : null;
  const mine = (e.texte && suit('textes', e.texte)) || suit('organes', e.organe) || e.deputes.some((d) => suit('deputes', d));
  return (
    <Row last={last} style={{ alignItems: 'flex-start' }} onPress={e.texte ? () => go(`/texte/${e.texte}`) : undefined} label={e.objet}>
      <Text style={{ fontFamily: F.ui8, fontSize: 17, width: 56, color: c.ink }}>{e.heure}</Text>
      <Grow gap={5}>
        {withDate ? <Kicker>{formatJour(e.date, data.aujourdhui)}</Kicker> : null}
        <T1>{e.objet}</T1>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot color={org?.couleur ?? c.mut} />
          <T3 color={c.acc}>{org?.nom ?? e.organe}</T3>
        </View>
        {video ? <VideoBadge kind={video} /> : null}
        {mine ? <T3 color={c.acc}>Dans vos suivis</T3> : null}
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

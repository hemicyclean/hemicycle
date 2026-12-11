import { router, usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useProgramme } from '@/data/programme';
import { useAlertes } from '@/data/alertes';
import { useData } from '@/data/store';
import { F, HEMI, useTheme, lisible } from '@/theme';

/* ---------- Logo : l'hémicycle en points ---------- */
export function Logo({ size = 34 }: { size?: number }) {
  const c = useTheme();
  const dots: ReactNode[] = [];
  ([[5, 9], [7, 14], [9, 19]] as const).forEach(([n, r], k) => {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1 - i / (n - 1));
      dots.push(<Circle key={`${k}-${i}`} cx={24 + r * Math.cos(a)} cy={25 - r * Math.sin(a)} r={2.4} fill={HEMI[Math.min(5, Math.floor((i / n) * 6))]} />);
    }
  });
  return (
    <Svg width={size} height={Math.round(size * 0.62)} viewBox="2 3 44 27">
      {dots}
      <Rect x={18} y={25} width={12} height={3} rx={1.5} fill={c.ink} opacity={0.85} />
    </Svg>
  );
}

/* ---------- Icônes au trait ---------- */
const ICONS: Record<string, string> = {
  back: 'M15 18l-6-6 6-6', next: 'M9 6l6 6-6 6', home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', mark: 'M6 3h12v18l-6-4-6 4z', cal: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z',
  play: 'M7 4l13 8-13 8z', check: 'M5 12l5 5L20 7', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', doc: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  hemi: 'M3 19a9 9 0 0 1 18 0M7 19a5 5 0 0 1 10 0M11 19a1 1 0 0 1 2 0', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.6 3.1-6 7-6s7 2.4 7 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2.4.6 4 2.6 4 6', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z', loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5', mail: 'M3 6h18v12H3zM3 7l9 6 9-6', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
};
export function Icon({ name, size = 20, color, width = 1.9 }: { name: keyof typeof ICONS | string; size?: number; color?: string; width?: number }) {
  const c = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? c.ink} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name]} />
    </Svg>
  );
}

/* ---------- Typographie ---------- */
type TP = { children: ReactNode; style?: StyleProp<TextStyle>; color?: string; numberOfLines?: number };
export function Title({ children, style, size = 32 }: TP & { size?: number }) {
  const c = useTheme();
  return <Text accessibilityRole="header" style={[{ fontFamily: F.serifX, fontSize: size, lineHeight: size * 1.08, color: c.ink, letterSpacing: -0.4 }, style]}>{children}</Text>;
}
export function Kicker({ children, color, style }: TP) {
  const c = useTheme();
  return <Text style={[{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: color ? lisible(color, c) : c.acc }, style]}>{children}</Text>;
}
export function H2({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={s.rowBetween}>
      <Text accessibilityRole="header" style={{ fontFamily: F.ui8, fontSize: 20, color: c.ink, letterSpacing: -0.2, flexShrink: 1 }}>{children}</Text>
      {right}
    </View>
  );
}
export function T1({ children, style, numberOfLines }: TP) {
  const c = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ fontFamily: F.ui7, fontSize: 16, lineHeight: 21, color: c.ink }, style]}>{children}</Text>;
}
export function T2({ children, style, color, numberOfLines }: TP) {
  const c = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ fontFamily: F.ui, fontSize: 14, lineHeight: 20, color: color ? lisible(color, c) : c.ink2 }, style]}>{children}</Text>;
}
export function T3({ children, style, color, numberOfLines }: TP) {
  const c = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ fontFamily: F.ui6, fontSize: 13, color: color ? lisible(color, c) : c.mut }, style]}>{children}</Text>;
}

/* ---------- Blocs ---------- */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[{ backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 18, overflow: 'hidden' }, s.shadow, style]}>{children}</View>;
}
export function Row({ children, onPress, last, style, label }: { children: ReactNode; onPress?: () => void; last?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const c = useTheme();
  const base: StyleProp<ViewStyle> = [{ paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center', borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line2 }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, pressed && { backgroundColor: c.soft }]}>{children}</Pressable>;
}
export function Grow({ children, gap = 3 }: { children: ReactNode; gap?: number }) {
  return <View style={{ flex: 1, gap }}>{children}</View>;
}
export function Section({ children, gap = 12 }: { children: ReactNode; gap?: number }) {
  return <View style={{ gap }}>{children}</View>;
}

const TONES = (c: ReturnType<typeof useTheme>): Record<string, [string, string]> => ({
  live: [c.liveBg, c.live], com: [c.accBg, c.acc], senat: [c.soft, c.ink], done: [c.okBg, c.ok], pour: [c.okBg, c.ok],
  contre: [c.liveBg, c.live], part: [c.warnBg, c.warn], neutral: [c.soft, c.ink2], rejet: [c.liveBg, c.live],
});
export const toneDe = (txt: string) => ({ Pour: 'pour', Contre: 'contre', 'Partagé': 'part', Abstention: 'part', 'Adopté': 'done', 'Rejeté': 'contre', 'En cours': 'com', 'Adopté avec modifications': 'done', Ouvert: 'done', Clos: 'neutral' } as Record<string, string>)[txt] ?? 'neutral';
export function Pill({ children, tone }: { children: string; tone?: string }) {
  const c = useTheme();
  const [bg, fg] = TONES(c)[tone ?? toneDe(children)] ?? TONES(c).neutral;
  return <View style={{ backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7, alignSelf: 'flex-start' }}><Text style={{ fontFamily: F.ui8, fontSize: 12, color: fg }}>{children}</Text></View>;
}
export function Chip({ children, selected, onPress }: { children: string; selected?: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={{ minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, justifyContent: 'center', borderColor: selected ? c.ink : c.line, backgroundColor: selected ? c.ink : c.card }}>
      <Text style={{ fontFamily: F.ui7, fontSize: 14, color: selected ? c.bg : c.ink2 }}>{children}</Text>
    </Pressable>
  );
}
export function Button({ children, onPress, ghost, small, icon }: { children: string; onPress: () => void; ghost?: boolean; small?: boolean; icon?: string }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [{ minHeight: small ? 40 : 50, borderRadius: 25, paddingHorizontal: small ? 15 : 20, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: ghost ? c.card : c.acc, borderWidth: ghost ? 2 : 0, borderColor: c.acc, opacity: pressed ? 0.85 : 1 }]}>
      {icon ? <Icon name={icon} size={16} color={ghost ? c.acc : c.onAcc} width={2.2} /> : null}
      <Text style={{ fontFamily: F.ui8, fontSize: small ? 14 : 16, color: ghost ? c.acc : c.onAcc }}>{children}</Text>
    </Pressable>
  );
}
export function Stat({ value, label, color, onPress }: { value: string | number; label: string; color: string; onPress?: () => void }) {
  const c = useTheme();
  const body = (
    <View style={{ flex: 1, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: color + '4D', backgroundColor: color + '1A', gap: 2 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 30, color, letterSpacing: -0.5 }} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.ink2 }}>{label}</Text>
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1 }}>{body}</Pressable> : <View style={{ flex: 1 }}>{body}</View>;
}
export function VoteBar({ n }: { n: [number, number, number] }) {
  const c = useTheme();
  return (
    <View style={{ gap: 8 }} accessible accessibilityLabel={`${n[0]} pour, ${n[1]} contre, ${n[2]} abstentions`}>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 }}>
        <View style={{ flex: n[0], backgroundColor: c.ok }} /><View style={{ flex: n[1], backgroundColor: c.live }} /><View style={{ flex: Math.max(n[2], 1), backgroundColor: c.mut }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.ok }}>{n[0]} pour</Text>
        <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.live }}>{n[1]} contre</Text>
        <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.ink2 }}>{n[2]} abst.</Text>
      </View>
    </View>
  );
}
export function Dot({ color, size = 9 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** Source officielle et heure de dernière actualisation : affichées sur chaque écran de données. */
export function SourceLine({ jeu }: { jeu: string }) {
  const c = useTheme();
  const { data } = useData();
  const src = data.sources[jeu];
  if (!src) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
      <Icon name="shield" size={14} color={c.mut} />
      <Text style={{ flex: 1, fontFamily: F.ui6, fontSize: 12, lineHeight: 17, color: c.mut }}>
        Source : <Text style={{ color: c.ink2 }}>Assemblée nationale</Text> · {src.jeu} · actualisé aujourd’hui à {src.actualise}{data.demo ? ' · données de démonstration' : ''}
      </Text>
    </View>
  );
}

/* ---------- Écran : barre du haut, défilement, retour ---------- */
/**
 * Écran standard. `entete` reste fixé sous la barre du haut (champ de recherche par exemple) :
 * il reste visible quand le clavier est ouvert, et le contenu défile au-dessus du clavier.
 */
export function Screen({ children, back, right, entete, refreshControl }: { children: ReactNode; back?: boolean; right?: ReactNode; entete?: ReactNode; refreshControl?: React.ReactElement<any> }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useData();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top, backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <View style={{ flexDirection: 'row', height: 5 }}>{HEMI.map((h) => <View key={h} style={{ flex: 1, backgroundColor: h }} />)}</View>
        <View style={[s.rowBetween, { paddingHorizontal: 14, paddingVertical: 8 }]}>
          <Pressable accessibilityRole="link" accessibilityLabel="Hémicycle, accueil" onPress={() => router.navigate('/')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
            <Logo />
            <Text style={{ fontFamily: F.serifX, fontSize: 21, color: c.ink, letterSpacing: -0.4 }}>Hémicycle</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {data.demo ? <Pill tone="neutral">Démo</Pill> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Rechercher" onPress={() => router.navigate('/recherche')}
              style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="search" size={18} />
            </Pressable>
            <AvatarProgramme />
          </View>
        </View>
      </View>
      <AlerteInfo />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      {entete ? <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, gap: 10, maxWidth: 560, width: '100%', alignSelf: 'center', borderBottomWidth: 1, borderBottomColor: c.line }}>{entete}</View> : null}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 24, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        {back ? (
          <View style={s.rowBetween}>
            <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
              style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="back" />
            </Pressable>
            {right}
          </View>
        ) : null}
        {children}
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  shadow: { boxShadow: '0 10px 24px -18px rgba(0,0,0,0.3)' },
});

/**
 * Avatar entouré d'un cercle aux couleurs de l'hémicycle quand le programme du jour n'a pas été vu
 * (atténué une fois vu). Toucher l'avatar ouvre le programme ; le petit engrenage ouvre le profil.
 */
function AvatarProgramme() {
  const c = useTheme();
  const { profil, data, prefs } = useData();
  const { disponible, nonVu } = useProgramme();
  // Député : sa photo officielle. Collaborateur : le député sélectionné (ou le premier), avec le nombre suivi.
  const idPhoto = profil?.type === 'collaborateur' && typeof prefs.focus === 'string' && profil.deputes.includes(prefs.focus) ? prefs.focus : profil?.deputes[0];
  const photo = profil?.type !== 'citoyen' ? data.deputes.find((d) => d.id === idPhoto)?.photo : undefined;
  const nbCollab = profil?.type === 'collaborateur' && prefs.focus !== idPhoto ? profil.deputes.length : 0;
  const initiales = profil?.prenom ? profil.prenom.trim().charAt(0).toUpperCase() : profil?.type === 'depute' ? 'D' : profil?.type === 'collaborateur' ? 'C' : null;
  const segments = HEMI.slice(0, 6);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={disponible ? (nonVu ? 'Mon programme du jour, nouveau' : 'Mon programme du jour') : 'Mon profil'} onPress={() => router.navigate(disponible ? '/programme' : '/profil')}
        style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }}>
        {disponible ? (
          <Svg width={58} height={58} style={{ position: 'absolute' }}>
            {segments.map((col, i) => {
              const a0 = (i / 6) * Math.PI * 2 - Math.PI / 2 + 0.07, a1 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2 - 0.07, r = 27;
              return <Path key={i} d={`M ${29 + r * Math.cos(a0)} ${29 + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${29 + r * Math.cos(a1)} ${29 + r * Math.sin(a1)}`} stroke={nonVu ? col : c.line} strokeWidth={3.6} fill="none" strokeLinecap="round" />;
            })}
          </Svg>
        ) : null}
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.card, borderWidth: disponible ? 0 : 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
          {photo ? <Image source={{ uri: photo }} style={{ width: 46, height: 46, borderRadius: 23 }} accessibilityIgnoresInvertColors /> : initiales ? <Text style={{ fontFamily: F.ui8, fontSize: 17, color: c.ink }}>{initiales}</Text> : <Icon name="user" size={21} />}
          {nbCollab > 1 ? <View style={{ position: 'absolute', right: -4, bottom: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: c.acc, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Text style={{ fontFamily: F.ui8, fontSize: 10, color: c.onAcc }}>{nbCollab}</Text></View> : null}
        </View>
      </Pressable>
      {disponible ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Mon profil et réglages" hitSlop={6} onPress={() => router.navigate('/profil')}>
          <Icon name="gear" size={19} color={c.ink2} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Bandeau « Alerte info » : une seule ligne, réservée aux événements majeurs (49.3, motion de
 * censure adoptée…). Il disparaît dès qu'on l'a ouvert ou fermé ; le détail est dans la page liée.
 */
function AlerteInfo() {
  const { prefs, reglerPref } = useData();
  const chemin = usePathname();
  const alertes = useAlertes().filter((x) => x.gravite === 'majeure');
  const fermees = (prefs.alertesFermees as string[] | undefined) ?? [];
  const ouvertes = alertes.filter((x) => !fermees.includes(x.id));
  const a = ouvertes[0];
  // Sur l'accueil et les actualités, l'événement est déjà en tête de page : pas de doublon.
  if (!a || chemin === '/' || chemin === '/actualites') return null;
  const fermer = () => reglerPref('alertesFermees', [...fermees.slice(-50), a.id]);
  return (
    <View style={{ backgroundColor: '#C0392B', paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Alerte : ${a.titre}. ${a.texte}`} onPress={() => { fermer(); router.navigate(a.lien as never); }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: '#FFD7D2' }}>⚡</Text>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.ui8, fontSize: 14, color: '#FFFFFF' }}>{a.titre}</Text>
        {ouvertes.length > 1 ? <Text style={{ fontFamily: F.ui7, fontSize: 12, color: '#FFD7D2' }}>{`+${ouvertes.length - 1}`}</Text> : null}
        <Text style={{ fontFamily: F.ui8, fontSize: 16, color: '#FFFFFF' }}>›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Fermer l’alerte" hitSlop={12} onPress={fermer}>
        <Text style={{ fontFamily: F.ui8, fontSize: 18, color: '#FFFFFF' }}>×</Text>
      </Pressable>
    </View>
  );
}

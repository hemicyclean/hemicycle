import { useColorScheme } from 'react-native';

/** Palette de la V1.0 : papier, encre, bleu d'action, nuit, et les six couleurs de l'hémicycle. */
const light = {
  bg: '#F4F2EC', card: '#FFFFFF', ink: '#111317', ink2: '#343943', mut: '#646973',
  line: '#E2DED4', line2: '#EEEBE3', acc: '#1F3A93', accBg: '#E6EBF8', onAcc: '#FFFFFF',
  live: '#C62828', liveBg: '#FCE6E6', ok: '#1E6B34', okBg: '#E2F1E5', warn: '#8A5300', warnBg: '#FFF0D3',
  soft: '#ECE9E1', night: '#14213D',
};
const dark: typeof light = {
  bg: '#0F1115', card: '#191C22', ink: '#F1F2F4', ink2: '#C9CDD4', mut: '#9AA0AA',
  line: '#2A2E36', line2: '#23262D', acc: '#93ABFF', accBg: '#1D2540', onAcc: '#0D1430',
  live: '#FF7070', liveBg: '#3A1D1F', ok: '#6FCF8B', okBg: '#17301F', warn: '#F2B95C', warnBg: '#33270F',
  soft: '#252931', night: '#1A2236',
};
export type Colors = typeof light;

/** Les six couleurs du logo, réutilisées pour les groupes, les lieux et les thèmes. */
export const HEMI = ['#C0392B', '#E67E22', '#D4AC0D', '#2E86C1', '#1B4F72', '#7D3C98'];

export const F = {
  serif: 'Newsreader_700Bold',
  serifX: 'Newsreader_800ExtraBold',
  ui: 'InterTight_500Medium',
  ui6: 'InterTight_600SemiBold',
  ui7: 'InterTight_700Bold',
  ui8: 'InterTight_800ExtraBold',
};

export function useTheme() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? dark : light;
}

/* ---------- Contraste : une couleur d'entité (groupe, commission…) lisible sur le fond courant ---------- */
const rvb = (h: string) => { const x = h.replace('#', ''); const n = parseInt(x.length === 3 ? x.split('').map((k) => k + k).join('') : x.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]: number[]) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const hex = (v: number[]) => '#' + v.map((k) => Math.round(Math.max(0, Math.min(255, k))).toString(16).padStart(2, '0')).join('');
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/**
 * Éclaircit (mode sombre) ou fonce (mode clair) une couleur jusqu'à un contraste d'au moins 4,5:1
 * avec le fond, en gardant sa teinte : un bleu marine reste bleu, mais devient lisible sur fond noir.
 */
export function lisible(couleur: string | undefined, c: Colors, fond?: string): string {
  if (!couleur || !/^#[0-9a-f]{3,8}$/i.test(couleur)) return couleur ?? c.ink;
  const f = rvb(fond ?? c.bg); const sombre = lum(f) < 0.2;
  let v = rvb(couleur);
  for (let i = 0; i < 12 && ratio(v, f) < 4.5; i++) v = v.map((k) => (sombre ? k + (255 - k) * 0.18 : k * 0.82));
  return hex(v);
}
export function useLisible() {
  const c = useTheme();
  return (couleur: string | undefined, fond?: string) => lisible(couleur, c, fond);
}

import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { F, useTheme } from '@/theme';

/** Ordre de gauche à droite des groupes de la 17e législature (abréviations officielles). */
const ORDRE = ['LFI-NFP', 'LFI', 'GDR', 'ECOS', 'EcoS', 'SOC', 'LIOT', 'DEM', 'EPR', 'HOR', 'DR', 'UDR', 'RN', 'NI'];
export const COULEURS_VOTE = { pour: '#1E8449', contre: '#C0392B', abstention: '#D4AC0D', nonVotant: '#7F8C8D', absent: '#D5D8DC' };
export type CleVote = keyof typeof COULEURS_VOTE;
export const LIBELLES_VOTE: Record<CleVote, string> = { pour: 'Pour', contre: 'Contre', abstention: 'Abstention', nonVotant: 'Non-votant', absent: 'N’a pas voté' };

export interface GroupeHemicycle { id: string; abrege: string; nom: string; couleur: string; sieges: number; votes?: Partial<Record<CleVote, number>> }

/** Positions des sièges sur un demi-cercle, du plus à gauche au plus à droite. */
function sieges(n: number) {
  const rangs = 11; const r0 = 0.36; const pas = (1 - r0) / (rangs - 1);
  const longueurs = Array.from({ length: rangs }, (_, i) => r0 + i * pas);
  const total = longueurs.reduce((a, b) => a + b, 0);
  const parRang = longueurs.map((l) => Math.round((l / total) * n));
  let diff = n - parRang.reduce((a, b) => a + b, 0); let i = rangs - 1;
  while (diff !== 0) { parRang[i] += diff > 0 ? 1 : -1; diff += diff > 0 ? -1 : 1; i = (i - 1 + rangs) % rangs; }
  const pts: { x: number; y: number; a: number }[] = [];
  parRang.forEach((k, ri) => {
    const r = longueurs[ri];
    for (let j = 0; j < k; j++) { const a = Math.PI - (k === 1 ? Math.PI / 2 : (j / (k - 1)) * Math.PI); pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, a }); }
  });
  return pts.sort((p, q) => q.a - p.a || q.y - p.y);
}

/**
 * Hémicycle schématique : un point par député, groupes rangés de gauche à droite.
 * En mode « vote », chaque point prend la couleur du vote du député (dans le secteur de son groupe).
 * C'est une représentation statistique : les points ne reflètent pas la place réelle des députés.
 */
export function Hemicycle({ groupes, mode = 'vote', taille = 340, onGroupe, selection, legendeSeule }: { groupes: GroupeHemicycle[]; mode?: 'vote' | 'groupes'; taille?: number; onGroupe?: (id: string) => void; selection?: string | null; legendeSeule?: boolean }) {
  const c = useTheme();
  const ordonnes = useMemo(() => [...groupes].sort((a, b) => {
    const ia = ORDRE.indexOf(a.abrege), ib = ORDRE.indexOf(b.abrege);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  }), [groupes]);
  const total = ordonnes.reduce((n, g) => n + g.sieges, 0);
  const pts = useMemo(() => sieges(total), [total]);
  const couleurs: { couleur: string; groupe: string }[] = [];
  for (const g of ordonnes) {
    if (mode === 'groupes' || !g.votes) { for (let i = 0; i < g.sieges; i++) couleurs.push({ couleur: g.couleur, groupe: g.id }); continue; }
    let reste = g.sieges;
    for (const k of ['pour', 'abstention', 'contre', 'nonVotant'] as CleVote[]) { const n = Math.min(reste, g.votes[k] ?? 0); for (let i = 0; i < n; i++) couleurs.push({ couleur: COULEURS_VOTE[k], groupe: g.id }); reste -= n; }
    for (let i = 0; i < reste; i++) couleurs.push({ couleur: COULEURS_VOTE.absent, groupe: g.id });
  }
  const h = taille / 2 + 8;
  const rayon = Math.max(2.2, (taille / 2) * 0.026);
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      {legendeSeule ? null : <Svg width={taille} height={h} accessibilityLabel="Schéma de l'hémicycle">
        {pts.map((p, i) => {
          const k = couleurs[i];
          const att = selection && k?.groupe !== selection;
          return <Circle key={i} cx={taille / 2 + p.x * (taille / 2 - 6)} cy={h - 4 - p.y * (taille / 2 - 6)} r={rayon} fill={k?.couleur ?? c.line} opacity={att ? 0.18 : 1} />;
        })}
      </Svg>}
      {onGroupe ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
          {ordonnes.map((g) => (
            <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={`Groupe ${g.nom}`} onPress={() => onGroupe(g.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: selection === g.id ? c.ink : c.line, backgroundColor: selection === g.id ? c.soft : c.card }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: g.couleur }} />
              <Text style={{ fontFamily: F.ui7, fontSize: 12, color: c.ink }}>{`${g.abrege} ${g.sieges}`}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Barre de répartition des votes (pour / contre / abstention / non-votants / n'a pas voté). */
export function BarreVotes({ votes, total }: { votes: Partial<Record<CleVote, number>>; total: number }) {
  const c = useTheme();
  const cles: CleVote[] = ['pour', 'contre', 'abstention', 'nonVotant', 'absent'];
  const v = { ...votes, absent: Math.max(0, total - (votes.pour ?? 0) - (votes.contre ?? 0) - (votes.abstention ?? 0) - (votes.nonVotant ?? 0)) };
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: c.soft }}>
        {cles.map((k) => (v[k] ?? 0) > 0 ? <View key={k} style={{ flex: v[k], backgroundColor: COULEURS_VOTE[k] }} /> : null)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {cles.filter((k) => (v[k] ?? 0) > 0).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COULEURS_VOTE[k] }} />
            <Text style={{ fontFamily: F.ui7, fontSize: 12, color: c.ink2 }}>{`${LIBELLES_VOTE[k]} ${v[k]}`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

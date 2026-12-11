/**
 * Hémicycle place par place : chaque point est un siège réel de la salle des séances, à sa position
 * sur le plan officiel de l'Assemblée, coloré selon le vote du député qui l'occupe.
 * Sources : numéro de siège de chaque député (données ouvertes, mandature.placeHemicycle) et
 * position des sièges relevée sur le plan publié par l'Assemblée (data/sieges.json).
 * Si trop de votants n'ont pas de siège connu, le composant ne s'affiche pas (l'appelant revient
 * au schéma par groupes) : on n'invente pas de place.
 */
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { COULEURS_VOTE, LIBELLES_VOTE, type CleVote } from '@/components/Hemicycle';
import { go } from '@/components/items';
import SIEGES from '@/data/sieges.json';
import { useData, useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';

const PLAN = SIEGES as unknown as { ratio: number; sieges: Record<string, [number, number]> };

export interface VotesNominatifs { votes: Record<string, CleVote>; groupes: Record<string, string> }

/** Votes nominatifs d'un scrutin de la législature en cours (fichier scrutins/{n}.json). */
export function votesDepuisDetail(d: { groupes: { groupe: string; pours: string[]; contres: string[]; abstentions: string[]; nonVotantsListe: string[] }[] }): VotesNominatifs {
  const votes: Record<string, CleVote> = {}; const groupes: Record<string, string> = {};
  for (const g of d.groupes) {
    for (const [cle, ids] of [['pour', g.pours], ['contre', g.contres], ['abstention', g.abstentions], ['nonVotant', g.nonVotantsListe]] as const) for (const id of ids ?? []) { votes[id] = cle; groupes[id] = g.groupe; }
  }
  return { votes, groupes };
}
/** Votes nominatifs d'un scrutin des archives (index/{L}/detail/{n}.json). */
export function votesDepuisArchive(d: Record<string, Record<string, string[]>>): VotesNominatifs {
  const votes: Record<string, CleVote> = {}; const groupes: Record<string, string> = {};
  const cle: Record<string, CleVote> = { P: 'pour', C: 'contre', A: 'abstention', N: 'nonVotant' };
  for (const [po, pos] of Object.entries(d)) for (const [p, ids] of Object.entries(pos)) for (const id of ids) { const pa = id.startsWith('PA') ? id : `PA${id}`; if (cle[p]) { votes[pa] = cle[p]; groupes[pa] = po; } }
  return { votes, groupes };
}

export function HemicycleReel({ leg = 17, nominatifs, selection, taille = 340, date }: { leg?: number; nominatifs: VotesNominatifs; selection?: string | null; taille?: number; date?: string }) {
  const c = useTheme();
  const { data } = useData();
  const placesIndex = useFichier<Record<string, Record<string, number>>>('@index/places.json').donnees;
  const acteurs = useFichier<Record<string, string>>(leg === 17 ? null : '@index/acteurs.json').donnees;
  const [choisi, setChoisi] = useState<string | null>(null);

  const plan = useMemo(() => {
    // Place de chaque député pour cette législature : fiches à jour (députés en exercice) puis index historique.
    const place: Record<string, number> = { ...(placesIndex?.[String(leg)] ?? {}) };
    if (leg === 17) for (const d of data.deputes) if (d.place) place[d.id] = d.place;
    const votants = Object.keys(nominatifs.votes);
    const places = votants.filter((id) => place[id]).length;
    if (!votants.length || places / votants.length < 0.9) return null;
    // Occupant de chaque siège pour ce scrutin : le votant d'abord, sinon un député de la législature.
    const occupant: Record<number, string> = {};
    if (leg === 17) for (const d of data.deputes) if (d.place && (!date || !d.depuis || d.depuis <= date)) occupant[d.place] = d.id;
    for (const id of votants) if (place[id]) occupant[place[id]] = id;
    return { occupant, nonPlaces: votants.length - places };
  }, [placesIndex, leg, data.deputes, nominatifs, date]);

  if (!plan) return null;
  const l = taille; const h = l * PLAN.ratio + 8;
  const r = Math.max(2, l * 0.0072);
  const nomDe = (id: string) => data.deputes.find((d) => d.id === id)?.nom ?? acteurs?.[id] ?? id;
  const groupeDe = (id: string) => nominatifs.groupes[id] ?? data.deputes.find((d) => d.id === id)?.groupe ?? '';
  const nomGroupe = (po: string) => data.groupes.find((g) => g.id === po)?.nom ?? '';
  const sel = choisi ? { id: choisi, vote: nominatifs.votes[choisi] ?? 'absent' as CleVote } : null;
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Svg width={l} height={h} accessibilityLabel="Hémicycle : vote de chaque député à sa place réelle">
        {Object.entries(PLAN.sieges).map(([n, [x, y]]) => {
          const id = plan.occupant[Number(n)];
          const vote: CleVote | null = id ? nominatifs.votes[id] ?? 'absent' : null;
          const att = selection && id && groupeDe(id) !== selection;
          const cx = 4 + x * (l - 8); const cy = 4 + y * (l - 8);
          if (!id) return <Circle key={n} cx={cx} cy={cy} r={r * 0.8} fill="none" stroke={c.line2} strokeWidth={0.8} />;
          return <Circle key={n} cx={cx} cy={cy} r={choisi === id ? r * 1.6 : r} fill={COULEURS_VOTE[vote!]} opacity={att ? 0.15 : 1}
            stroke={choisi === id ? c.ink : 'none'} strokeWidth={1.2} onPress={() => setChoisi(choisi === id ? null : id)} />;
        })}
      </Svg>
      {sel ? (
        <Pressable accessibilityRole="link" onPress={() => go(leg === 17 ? `/depute/${sel.id}` : `/recherche?q=${encodeURIComponent(nomDe(sel.id))}`)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: c.soft, alignSelf: 'stretch' }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COULEURS_VOTE[sel.vote] }} />
          <Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, color: c.ink }}>{`${nomDe(sel.id)}${nomGroupe(groupeDe(sel.id)) ? ` · ${nomGroupe(groupeDe(sel.id))}` : ''} : ${LIBELLES_VOTE[sel.vote].toLowerCase()}`}</Text>
          {leg === 17 ? <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Fiche →</Text> : null}
        </Pressable>
      ) : <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>Touchez un siège pour voir le député et son vote.</Text>}
      {plan.nonPlaces ? <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>{`${plan.nonPlaces} votant${plan.nonPlaces > 1 ? 's' : ''} sans siège connu dans les données officielles, non représenté${plan.nonPlaces > 1 ? 's' : ''}.`}</Text> : null}
    </View>
  );
}

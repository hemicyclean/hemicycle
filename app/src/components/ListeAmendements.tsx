import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { enSommeil, ETATS_AMDT, raisonCourte, themeDe, THEMES_ACTIVITE, titreCourt, useAmendements, type EtatAmdt, type LigneAmdt } from '@/data/activite';
import { normaliser, useData } from '@/data/store';
import { F, lisible, useTheme } from '@/theme';
import { go } from './items';
import { Empty } from './items';
import { Card, Chip, Kicker, T1, T2, T3 } from './ui';

const fr = (iso: string) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const GROUPES_PAGE = 8;
/** « Proposition de loi ordinaire » → « Proposition de loi »… */
const natureCourte = (n?: string) => (!n ? 'Texte' : /^Projet de loi de finances/i.test(n) ? 'Projet de loi de finances' : /^Projet de loi de financement/i.test(n) ? 'Projet de loi de financement de la sécurité sociale' : /^Proposition de loi/i.test(n) ? 'Proposition de loi' : /^Projet de loi/i.test(n) ? 'Projet de loi' : /résolution/i.test(n) ? 'Proposition de résolution' : n);
/** « texte de commission n° 2117 » → « version adoptée en commission (n° 2117) ». */
const libelleVersion = (t: string) => (/commission/i.test(t) ? `version adoptée en commission (n° ${t.match(/\d+/)?.[0] ?? ''})` : t ? `version déposée (n° ${t.match(/\d+/)?.[0] ?? ''})` : '');
const articleCourt = (a: string) => (!a ? '' : /^titre$/i.test(a.trim()) ? 'titre du texte · ' : /apr[eè]s|avant/i.test(a) ? `nouvel article ${a.match(/(apr[eè]s|avant) l.article [^,]+/i)?.[0] ?? ''} · ` : `${a.toLowerCase()} · `);

export function lienAmendement(a: LigneAmdt, titre = '', auteurTexte = '') {
  const q = new URLSearchParams({ auteurTexte, etat: a.etat, raison: a.raison, date: a.dateEtat, heure: a.heure, detail: a.detail, dossier: a.dossier, titre, organe: a.organeId ?? '' });
  return `/amendement/${a.uid}?${q.toString()}`;
}

export function PastilleEtat({ etat, libelle }: { etat: EtatAmdt; libelle?: string }) {
  const [, l, col] = ETATS_AMDT[etat] ?? ETATS_AMDT.nonConfirme;
  const lib = libelle ?? l;
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, backgroundColor: col + '22' }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col }} />
      <Text style={{ fontFamily: F.ui8, fontSize: 12, color: lisible(col, c) }}>{lib}</Text>
    </View>
  );
}

/**
 * Tous les amendements d'un député, regroupés par texte, avec filtres combinables
 * (rôle, statut, texte, sujet, année, mot-clé). Chaque amendement ouvre sa fiche.
 */
export function ListeAmendements({ id, initial }: { id: string; initial?: { role?: 'A' | 'C' | null; etat?: EtatAmdt | null; theme?: string | null; groupe?: string } }) {
  const c = useTheme();
  const { data } = useData();
  const { lignes, titres, textes: infosTextes, chargement, erreur } = useAmendements(id);
  const [role, setRole] = useState<'A' | 'C' | null>(initial?.role ?? 'A');
  const [etats, setEtats] = useState<EtatAmdt[]>(initial?.etat ? [initial.etat] : initial?.groupe === 'avenir' ? ['aExaminer'] : initial?.groupe === 'incertain' ? ['nonConfirme'] : initial?.groupe === 'depose' ? ['depose'] : []);
  const [dossier, setDossier] = useState<string | null>(null);
  const [theme, setTheme] = useState<string | null>(initial?.theme ?? null);
  const [annee, setAnnee] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());
  const [sommeil, setSommeil] = useState(false);

  const filtres = useMemo(() => {
    const mots = normaliser(q).split(/\s+/).filter(Boolean);
    return lignes.filter((a) => (sommeil ? enSommeil(a) : !enSommeil(a)) && (!role || a.role === role) && (!etats.length || etats.includes(a.etat)) && (!dossier || a.dossier === dossier)
      && (!annee || a.date.startsWith(annee)) && (!theme || (themeDe(a.objet) ?? themeDe(titres[a.dossier] ?? '')) === theme)
      && (!mots.length || mots.every((m) => normaliser(`${a.objet} ${a.article} ${titres[a.dossier] ?? ''} ${a.numero}`).includes(m))));
  }, [lignes, role, etats, dossier, annee, theme, q, titres, sommeil]);
  const groupes = useMemo(() => {
    const m = new Map<string, LigneAmdt[]>();
    for (const a of filtres) { const k = a.dossier || '?'; m.set(k, [...(m.get(k) ?? []), a]); }
    return [...m].sort((x, y) => (x[1][0].date < y[1][0].date ? 1 : -1));
  }, [filtres]);
  const base = lignes.filter((a) => (sommeil ? enSommeil(a) : !enSommeil(a)) && (!role || a.role === role));
  const nbSommeil = lignes.filter((a) => enSommeil(a) && (!role || a.role === role)).length;
  const textesFrequents = useMemo(() => { const m = new Map<string, number>(); for (const a of base) m.set(a.dossier, (m.get(a.dossier) ?? 0) + 1); return [...m].filter(([k]) => k).sort((a, b) => b[1] - a[1]).slice(0, 12); }, [base]);
  const annees = [...new Set(base.map((a) => a.date.slice(0, 4)))].sort().reverse();
  const Ligne = ({ children }: { children: React.ReactNode }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>{children}</ScrollView>;
  const basculer = (k: string) => setOuverts((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  if (chargement) return <View style={{ padding: 20, alignItems: 'center', gap: 8 }}><ActivityIndicator /><T3>Chargement de tous les amendements…</T3></View>;
  if (erreur) return <Card><Empty>La liste complète des amendements de ce député n’est pas encore publiée ; elle le sera à la prochaine mise à jour des données.</Empty></Card>;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: 12 }}>
        <Text style={{ fontSize: 16, color: c.mut }}>⌕</Text>
        <TexteSaisie valeur={q} onChange={(x) => { setQ(x); setPage(1); }} />
      </View>
      <Ligne>
        <Chip selected={role === 'A'} onPress={() => { setRole('A'); setPage(1); }}>{`Auteur principal (${lignes.filter((a) => a.role === 'A').length})`}</Chip>
        <Chip selected={role === 'C'} onPress={() => { setRole('C'); setPage(1); }}>{`Cosignés (${lignes.filter((a) => a.role === 'C').length})`}</Chip>
        <Chip selected={!role} onPress={() => { setRole(null); setPage(1); }}>Tous</Chip>
      </Ligne>
      <Ligne>
        {(Object.keys(ETATS_AMDT) as EtatAmdt[]).filter((k) => base.some((a) => a.etat === k)).map((k) => (
          <Chip key={k} selected={etats.includes(k)} onPress={() => { setEtats((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k])); setPage(1); }}>{`${ETATS_AMDT[k][0]} (${base.filter((a) => a.etat === k).length})`}</Chip>
        ))}
      </Ligne>
      <Ligne>
        <Chip selected={!dossier} onPress={() => setDossier(null)}>Tous les textes</Chip>
        {textesFrequents.map(([k, n]) => <Chip key={k} selected={dossier === k} onPress={() => { setDossier(dossier === k ? null : k); setPage(1); }}>{`${(titres[k] || 'Texte').slice(0, 42)}${(titres[k] ?? '').length > 42 ? '…' : ''} (${n})`}</Chip>)}
      </Ligne>
      <Ligne>
        <Chip selected={!theme && !annee} onPress={() => { setTheme(null); setAnnee(null); }}>Tous sujets et années</Chip>
        {annees.map((a) => <Chip key={a} selected={annee === a} onPress={() => setAnnee(annee === a ? null : a)}>{a}</Chip>)}
        {THEMES_ACTIVITE.filter(([t]) => base.some((a) => themeDe(a.objet) === t)).map(([t, nom]) => <Chip key={t} selected={theme === t} onPress={() => setTheme(theme === t ? null : t)}>{nom}</Chip>)}
      </Ligne>
      <T3>{`${filtres.length} amendement${filtres.length > 1 ? 's' : ''} sur ${groupes.length} texte${groupes.length > 1 ? 's' : ''}`}</T3>
      {nbSommeil ? (
        <Pressable accessibilityRole="button" onPress={() => { setSommeil(!sommeil); setEtats([]); setPage(1); }}>
          <T3 color={c.acc}>{sommeil ? '← Revenir aux amendements suivis' : `${nbSommeil} amendement${nbSommeil > 1 ? 's' : ''} en sommeil masqué${nbSommeil > 1 ? 's' : ''} (texte jamais discuté ou non atteint). Ils réapparaîtront si le texte revient à l’ordre du jour. Voir →`}</T3>
        </Pressable>
      ) : null}

      {groupes.slice(0, page * GROUPES_PAGE).map(([k, l]) => {
        const titre = titres[k] || (k === '?' ? '' : '');
        const t = data.textes.find((x) => x.id === k);
        const ouvert = ouverts.has(k) || groupes.length <= 2;
        const parEtat = (Object.keys(ETATS_AMDT) as EtatAmdt[]).map((e) => [e, l.filter((a) => a.etat === e).length] as const).filter(([, n]) => n);
        return (
          <Card key={k} style={{ overflow: 'hidden' }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: ouvert }} onPress={() => basculer(k)} style={{ padding: 14, gap: 8 }}>
              <Kicker>{`${l.length} amendement${l.length > 1 ? 's' : ''} · ${natureCourte(infosTextes[k]?.nature)}`}</Kicker>
              {titre ? <T1 style={{ fontSize: 16 }}>{titre}</T1> : <T1 style={{ fontSize: 16, color: c.mut }}>Texte de rattachement non identifié</T1>}
              {(() => { const a = data.deputes.find((x) => x.id === infosTextes[k]?.auteur); const g = a ? data.groupes.find((x) => x.id === a.groupe) : undefined;
                return <T3>{[a ? `Texte de ${a.nom}${g ? ` (${g.abrege || g.nom})` : ''}` : infosTextes[k]?.auteur ? 'Texte d’un sénateur ou du Gouvernement' : '', libelleVersion(l[0].texte)].filter(Boolean).join(' · ')}</T3>; })()}
              <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>{parEtat.map(([e, n]) => <View key={e} style={{ flex: n, backgroundColor: ETATS_AMDT[e][2] }} />)}</View>
              <T3>{parEtat.map(([e, n]) => `${n} ${ETATS_AMDT[e][1].toLowerCase()}`).join(' · ')}</T3>
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>{ouvert ? 'Masquer les amendements' : 'Voir les amendements'}</Text>
                {t ? <Text onPress={() => go(`/texte/${t.id}`)} style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Fiche du texte →</Text> : null}
              </View>
            </Pressable>
            {ouvert ? l.slice(0, 60).map((a) => (
              <Pressable key={a.uid + a.role} accessibilityRole="link" onPress={() => go(lienAmendement(a, titres[a.dossier] ?? '', infosTextes[a.dossier]?.auteur ?? ''))} style={{ paddingHorizontal: 14, paddingVertical: 12, gap: 5, borderTopWidth: 1, borderTopColor: c.line2 }}>
                <T1 style={{ fontSize: 15 }}>{titreCourt(a.objet) || `Amendement n° ${a.numero}${a.article ? ` (${a.article.toLowerCase()})` : ''}`}</T1>
                <T3>{`n° ${a.numero} · ${articleCourt(a.article)}${a.seance ? 'pour la séance publique' : 'en commission'} · déposé le ${fr(a.date)}${a.role === 'C' ? ' · cosigné' : ''}`}</T3>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <PastilleEtat etat={a.etat} />
                    {raisonCourte(a) ? <T3>{raisonCourte(a)}</T3> : null}
                  </View>
                  <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>Fiche →</Text>
                </View>
              </Pressable>
            )) : null}
            {ouvert && l.length > 60 ? <T2 style={{ padding: 14 }}>{`${l.length - 60} autres : affinez avec les filtres.`}</T2> : null}
          </Card>
        );
      })}
      {groupes.length > page * GROUPES_PAGE ? (
        <Pressable accessibilityRole="button" onPress={() => setPage(page + 1)} style={{ alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{`Afficher plus de textes (${groupes.length - page * GROUPES_PAGE} restants)`}</Text>
        </Pressable>
      ) : null}
      {!filtres.length ? <Card><Empty>Aucun amendement avec ces critères.</Empty></Card> : null}
    </View>
  );
}

function TexteSaisie({ valeur, onChange }: { valeur: string; onChange: (s: string) => void }) {
  const c = useTheme();
  return <TextInput value={valeur} onChangeText={onChange} placeholder="Rechercher : mot-clé, article, numéro…" placeholderTextColor={c.mut} returnKeyType="search" style={{ flex: 1, fontFamily: F.ui, fontSize: 15, color: c.ink, paddingVertical: 11 }} />;
}

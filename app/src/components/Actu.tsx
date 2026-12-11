/**
 * Briques visuelles des actualités : statut (en cours / à venir / terminé), carte « À la une »,
 * ligne du fil, dossier compact et frise chronologique.
 */
import { Pressable, Text, View } from 'react-native';
import { go } from '@/components/items';
import { Card, Kicker, T2, T3 } from '@/components/ui';
import { jourEnClair, STATUTS_MOTION, type Dossier, type EtatDossier, type Etape, type Info, type StatutMotion, type Termine } from '@/data/dossiersActu';
import { F, lisible, useTheme } from '@/theme';

export const ETATS: Record<EtatDossier, { libelle: string; couleur: string }> = {
  'en-cours': { libelle: 'En cours', couleur: '#C0392B' },
  'a-venir': { libelle: 'À venir', couleur: '#1F3A93' },
  termine: { libelle: 'Terminé', couleur: '#6B7280' },
};

export function PastilleEtat({ etat, libelle }: { etat: EtatDossier; libelle?: string }) {
  const c = useTheme();
  const e = ETATS[etat];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: e.couleur + '1F' }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: e.couleur }} />
      <Text style={{ fontFamily: F.ui8, fontSize: 11, letterSpacing: 0.6, color: lisible(e.couleur, c) }}>{(libelle ?? e.libelle).toUpperCase()}</Text>
    </View>
  );
}

const quand = (e: Etape | undefined, auj: string) => (e ? `${jourEnClair(e.date, auj).replace(/^./, (x) => x.toUpperCase())}${e.heure ? `, ${e.heure.replace('h00', ' h')}` : ''}` : '');

/** Actualité majeure : surtitre, statut, titre court, résumé, prochaine échéance. */
export function CarteUne({ d, auj, premiere, enfants = [] }: { d: Dossier; auj: string; premiere?: boolean; enfants?: Dossier[] }) {
  const c = useTheme();
  const coul = ETATS[d.etat].couleur;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${d.nom}. ${d.titre}`} onPress={() => go(d.lien)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Card style={{ padding: 16, gap: 8, borderLeftWidth: 5, borderLeftColor: coul }}>
        <Kicker color={coul}>{d.nom}</Kicker>
        <PastilleEtat etat={d.etat} libelle={d.statut} />
        <Text style={{ fontFamily: F.serifX, fontSize: premiere ? 24 : 20, lineHeight: premiere ? 29 : 25, color: c.ink }}>{d.titre}</Text>
        <T2 numberOfLines={premiere ? 4 : 3}>{d.resume}</T2>
        {enfants.length ? <View style={{ gap: 6 }}>{enfants.map((e) => <LigneSousDossier key={e.id} d={e} />)}</View> : null}
        {d.prochaine ? (
          <View style={{ gap: 2, padding: 10, borderRadius: 12, backgroundColor: c.soft }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 11, letterSpacing: 0.8, color: c.mut }}>PROCHAINE ÉTAPE</Text>
            <Text style={{ fontFamily: F.ui7, fontSize: 14, lineHeight: 19, color: c.ink }}>{`${quand(d.prochaine, auj)} · ${d.prochaine.libelle}`}</Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

export function PastilleMotion({ statut }: { statut: StatutMotion }) {
  const c = useTheme();
  const m = STATUTS_MOTION[statut];
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: m.couleur + '1F', alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 11, color: lisible(m.couleur, c) }}>{m.libelle}</Text>
    </View>
  );
}

/** Sous-dossier d'une actualité d'ensemble : un texte, son dernier recours au 49.3, le statut de ses motions. */
export function LigneSousDossier({ d }: { d: Dossier }) {
  const c = useTheme();
  const r = d.recours[d.recours.length - 1];
  const nb = r?.discussion?.nombre ?? r?.motions.length ?? 0;
  const partie = r?.objet ? ` (${r.objet.replace(/^(la|le|les) /, '').replace(/^l’/, '')})` : '';
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={d.nom} onPress={() => go(d.lien)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.soft, opacity: pressed ? 0.75 : 1 })}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: F.ui8, fontSize: 15, lineHeight: 19, color: c.ink }}>{d.court ?? d.nom}</Text>
        <Text style={{ fontFamily: F.ui6, fontSize: 13, lineHeight: 17, color: c.mut }}>{`${d.sigle ? `${d.sigle} · ` : ''}${r?.rang === 1 ? '1er' : `${r?.rang}e`} recours au 49.3${partie} · ${nb} motion${nb > 1 ? 's' : ''}`}</Text>
        <PastilleEtat etat={d.etat} libelle={d.statut} />
      </View>
      <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.acc }}>›</Text>
    </Pressable>
  );
}

/** Une ligne du fil : heure (ou jour), titre court. */
export function LigneInfo({ i, auj, derniere }: { i: Info; auj: string; derniere?: boolean }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={() => go(i.lien)} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingVertical: 11, borderBottomWidth: derniere ? 0 : 1, borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ width: 58, fontFamily: F.ui8, fontSize: 13, color: i.marque ? '#C0392B' : c.mut }}>{i.heure ?? (i.date === auj ? 'Auj.' : Math.abs(Date.parse(i.date) - Date.parse(auj)) <= 86_400_000 ? jourEnClair(i.date, auj).replace(/^./, (x) => x.toUpperCase()) : new Date(i.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }))}</Text>
      <Text style={{ flex: 1, fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: c.ink }}>{i.titre}</Text>
    </Pressable>
  );
}

/** Dossier en cours, compact. */
export function LigneDossier({ d, auj, derniere }: { d: Dossier; auj: string; derniere?: boolean }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={() => go(d.lien)} style={({ pressed }) => ({ paddingVertical: 12, gap: 4, borderBottomWidth: derniere ? 0 : 1, borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 })}>
      <Kicker>{d.court ?? d.nom}</Kicker>
      <PastilleEtat etat={d.etat} libelle={d.statut} />
      <Text style={{ fontFamily: F.ui8, fontSize: 16, lineHeight: 21, color: c.ink }}>{d.titre}</Text>
      {d.prochaine ? <T3>{`Prochaine étape : ${quand(d.prochaine, auj).toLowerCase()}`}</T3> : <T3 numberOfLines={1}>{d.resume}</T3>}
    </Pressable>
  );
}

/** Frise chronologique verticale : fait (plein), en cours (rouge), à venir (cercle vide). */
export function Frise({ etapes, auj }: { etapes: Etape[]; auj: string }) {
  const c = useTheme();
  return (
    <View>
      {etapes.map((e, k) => {
        const coul = e.etat === 'en-cours' ? '#C0392B' : e.etat === 'a-venir' ? '#1F3A93' : e.marque ? c.ink : c.mut;
        const dernier = k === etapes.length - 1;
        const contenu = (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 16 }}>
              <View style={{ width: 14, height: 14, borderRadius: 7, marginTop: 3, borderWidth: 2, borderColor: coul, backgroundColor: e.etat === 'a-venir' ? 'transparent' : coul }} />
              {!dernier ? <View style={{ flex: 1, width: 2, backgroundColor: c.line2, marginVertical: 2 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: dernier ? 0 : 14, gap: 2 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 12, color: lisible(coul, c) }}>{`${jourEnClair(e.date, auj).replace(/^./, (x) => x.toUpperCase())}${e.heure ? ` · ${e.heure.replace('h00', ' h')}` : ''}${e.etat === 'a-venir' ? ' · à venir' : e.etat === 'en-cours' ? ' · aujourd’hui' : ''}`}</Text>
              <Text style={{ fontFamily: e.marque ? F.ui8 : F.ui6, fontSize: 15, lineHeight: 20, color: c.ink }}>{e.libelle}</Text>
              {e.detail ? <T3>{e.detail}</T3> : null}
            </View>
          </View>
        );
        return e.lien ? <Pressable key={k} accessibilityRole="link" onPress={() => go(e.lien!)}>{contenu}</Pressable> : <View key={k}>{contenu}</View>;
      })}
    </View>
  );
}

/** Procédure terminée plus tôt dans la journée : motions et résultats vérifiés, en bref. */
export function CarteTermine({ t }: { t: Termine }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={() => go(t.lien)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Card style={{ padding: 14, gap: 8 }}>
        <PastilleEtat etat="termine" libelle="Procédure terminée" />
        <Text style={{ fontFamily: F.ui8, fontSize: 16, lineHeight: 21, color: c.ink }}>{t.titre}</Text>
        <T3>{t.contexte}</T3>
        {t.motions.map((m) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ flex: 1, fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: c.ink }}>{`${m.auteurs ?? 'Motion'}${m.groupes?.length ? ` (${m.groupes.join(', ')})` : ''}`}</Text>
            <Text style={{ fontFamily: F.ui8, fontSize: 14, color: lisible(m.scrutin?.adoptee ? '#1E8449' : '#6B7280', c) }}>{m.scrutin ? `${m.scrutin.pour} voix · ${m.scrutin.adoptee ? 'adoptée' : 'rejetée'}` : 'résultat à confirmer'}</Text>
          </View>
        ))}
      </Card>
    </Pressable>
  );
}

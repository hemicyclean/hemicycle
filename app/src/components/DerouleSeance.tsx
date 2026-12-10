import { View, Text } from 'react-native';
import { maintenantParis, useDirect } from '@/data/direct';
import type { Ligne, Phase } from '@/data/seance';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';
import { go } from './items';
import { Card, H2, Pill, T3 } from './ui';

const liste = <T,>(x: T | T[] | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
/** Durée prévue d'une ligne du dérouleur, en minutes (temps de parole publiés ; valeurs indicatives sinon). */
const duree = (l: Ligne) => (l.ligne_duree ? Number(l.ligne_duree) : l.ligne_type === 'ADT' ? 2 : l.ligne_type === 'ARTICLE' ? 1 : l.ligne_type === 'INTERVGVT' ? 10 : l.ligne_type === 'LIBRE' ? 0 : 3);
const hm = (min: number) => `${Math.floor(min / 60) % 24}h${String(Math.round(min % 60)).padStart(2, '0')}`;
const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Déroulé de la séance du jour d'après le dérouleur officiel : chaque texte, son état
 * (terminé, en cours, à venir) et une heure de passage ESTIMÉE à partir des temps de parole
 * prévus et du nombre d'amendements. L'estimation est signalée comme telle.
 */
/** Un texte du dérouleur avec ses heures estimées de début et de fin (Infinity : au-delà de la fin de séance). */
export interface TexteEstime { titre: string; phases: number[]; types: Set<string>; amendements: number; scrutin: boolean; etat: 'fini' | 'encours' | 'avenir'; debut: number; fin: number; dossier?: string }

/**
 * Estimation de l'heure de passage et de fin de chaque texte de la séance couverte par le dérouleur :
 * temps de parole publiés, ~2 minutes par amendement, plages de séance de l'agenda (suspensions sautées,
 * fin à minuit). Renvoie null si le dérouleur ne couvre pas la séance demandée.
 */
export function useEstimationSeance(date?: string, heure?: string) {
  const { data } = useData();
  const { derouleur } = useDirect();
  const d = derouleur?.racine;
  if (!d) return null;
  const debut = new Date(d.jaune.jaune_date_time);
  const jour = debut.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
  const h = debut.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  const [hh, mm] = h.split(':').map(Number);
  const debutMin = hh * 60 + mm;
  if (date && jour !== date) return null;
  if (heure) { const [eh, em] = heure.split('h').map((x) => Number(x || 0)); if (Math.abs(debutMin - (eh * 60 + em)) > 20) return null; }
  date = jour;
  const phases = liste<Phase>(d.contenu.phase).filter((p) => p.phase_type !== 'IS');
  const lignes = phases.flatMap((p, i) => liste<Ligne>(p.ligne).map((l) => ({ l, i })));
  const courante = lignes.map((x) => x.l.ligne_video_highlighted === 'true').lastIndexOf(true);
  const n = maintenantParis();
  const enCours = courante >= 0 && n.date === jour;
  // Plages de séance du jour, d'après l'agenda : matin jusqu'à 13 h, après-midi jusqu'à 20 h,
  // soir jusqu'à minuit (fin de la séance ; une journée réservée s'arrête impérativement à minuit).
  const seancesJour = data.agenda.filter((e) => e.organe === 'seance' && e.date === date && e.etat !== 'annulee');
  const niche = seancesJour.some((e) => e.reserveA);
  const plages = seancesJour.map((e) => { const [a, b] = e.heure.split('h').map((x) => Number(x || 0)); const debutP = a * 60 + b; return [debutP, debutP < 12 * 60 ? 13 * 60 : debutP < 18 * 60 ? 20 * 60 : 24 * 60] as [number, number]; })
    .sort((x, y) => x[0] - y[0]);
  if (!plages.length) plages.push([debutMin, 24 * 60]);
  const FIN = Math.max(...plages.map((p) => p[1]));
  /** Avance le temps de `d` minutes en sautant les suspensions entre séances ; Infinity au-delà de la dernière. */
  const avancer = (t0: number, d: number) => {
    let t = t0;
    let reste = d;
    for (;;) {
      const p = plages.find(([a, b]) => t < b && b > a && t >= a) ?? plages.find(([a]) => a >= t);
      if (!p) return Infinity;
      if (t < p[0]) t = p[0];
      const dispo = p[1] - t;
      if (reste <= dispo) return t + reste;
      reste -= dispo; t = p[1];
    }
  };
  // Heure estimée de début de chaque ligne.
  const depart = enCours ? n.minutes - duree(lignes[courante].l) / 2 : debutMin;
  const heures: number[] = [];
  let t = avancer(depart, 0);
  lignes.forEach((x, k) => { if (enCours && k < courante) { heures.push(NaN); return; } heures.push(t); t = t === Infinity ? t : avancer(t, duree(x.l)); });

  // Regroupement par texte (une discussion générale et sa discussion des articles forment un texte).
  const textes: { titre: string; phases: number[]; types: Set<string>; amendements: number; scrutin: boolean }[] = [];
  phases.forEach((p, i) => {
    const titre = p.phase_libelle ?? '';
    let x = textes.find((y) => y.titre === titre);
    if (!x) { x = { titre, phases: [], types: new Set(), amendements: 0, scrutin: false }; textes.push(x); }
    x.phases.push(i); x.types.add(p.phase_type ?? '');
    x.amendements += liste<Ligne>(p.ligne).filter((l) => l.ligne_type === 'ADT').length;
    if (/scrutin public/i.test(JSON.stringify((p as { p?: unknown }).p ?? ''))) x.scrutin = true;
  });

  const lignesFin = lignes.map((x, k) => (isNaN(heures[k]) ? NaN : heures[k] === Infinity ? Infinity : avancer(heures[k], duree(x.l))));
  const estimes: TexteEstime[] = textes.map((x) => {
    const idx = lignes.map((y, j) => (x.phases.includes(y.i) ? j : -1)).filter((j) => j >= 0);
    const etat = !enCours ? 'avenir' : idx[idx.length - 1] < courante ? 'fini' : idx[0] <= courante ? 'encours' : 'avenir';
    const debutTexte = heures[idx.find((j) => !isNaN(heures[j])) ?? -1] ?? NaN;
    const finTexte = idx.length ? lignesFin[idx[idx.length - 1]] : NaN;
    const officiel = data.textes.find((tt) => { const a = norm(tt.titre), b = norm(x.titre.replace(/\s*\([^)]{2,8}\)$/, '')); return b.length > 10 && (a.includes(b) || b.includes(a)); });
    return { ...x, etat, debut: debutTexte, fin: finTexte, dossier: officiel?.id };
  });
  return { textes: estimes, FIN, niche, enCours, ouverture: h, maj: d.jaune.extract_date_time };
}

export function DerouleSeance({ date, heure }: { date: string; heure: string }) {
  const c = useTheme();
  const { data } = useData();
  const est = useEstimationSeance(date, heure);
  if (!est) return null;
  const { textes, FIN, niche, enCours, ouverture: h } = est;
  return (
    <View style={{ gap: 8 }}>
      <H2>Déroulé et horaires estimés</H2>
      <Card>
        {textes.map((x, k) => {
          const { etat, debut: debutTexte } = x;
          const titreOfficiel = data.textes.find((tt) => tt.id === x.dossier);
          return (
            <View key={x.titre} style={{ flexDirection: 'row', gap: 12, padding: 14, borderBottomWidth: k === textes.length - 1 ? 0 : 1, borderBottomColor: c.line2, opacity: etat === 'fini' ? 0.55 : 1 }}>
              <View style={{ width: 62 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 15, color: etat === 'encours' ? c.live : debutTexte === Infinity ? c.mut : c.ink }}>{etat === 'fini' ? 'Fait' : etat === 'encours' ? 'En cours' : debutTexte === Infinity ? `Après ${hm(FIN)}` : debutTexte ? `≈ ${hm(debutTexte)}` : ''}</Text>
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text onPress={titreOfficiel ? () => go(`/texte/${titreOfficiel.id}`) : undefined} style={{ fontFamily: F.ui7, fontSize: 15, lineHeight: 20, color: titreOfficiel ? c.acc : c.ink }}>{titreOfficiel?.titre ?? x.titre.charAt(0) + x.titre.slice(1).toLowerCase()}</Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {x.types.has('DG') ? <Pill tone="neutral">Discussion générale</Pill> : null}
                  {x.types.has('DA') ? <Pill tone="neutral">{`Articles · ${x.amendements} amendement${x.amendements > 1 ? 's' : ''}`}</Pill> : null}
                  {x.scrutin ? <Pill tone="com">Scrutin public annoncé</Pill> : null}
                  {etat === 'avenir' && debutTexte === Infinity ? <Pill tone="live">{niche ? 'Probablement pas examiné : la séance s’arrête à minuit' : 'Au-delà de la dernière séance prévue'}</Pill> : null}
                </View>
              </View>
            </View>
          );
        })}
      </Card>
      <T3>{`Le dérouleur ne couvre que la séance en cours ou la prochaine : les autres textes inscrits passeront lors des séances suivantes si le temps le permet. Heures estimées par Hémicycle, en tenant compte des suspensions entre séances et de la fin à ${hm(FIN)}${niche ? ' (impérative pour une journée réservée)' : ''}, ${enCours ? 'à partir du point où en est la séance' : `à partir de l’ouverture à ${h.replace(':', 'h')}`}, des temps de parole publiés et d’environ 2 minutes par amendement. Elles peuvent beaucoup varier (suspensions, débats plus longs). Source : dérouleur officiel, mis à jour à ${new Date(est.maj).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}.`}</T3>
    </View>
  );
}

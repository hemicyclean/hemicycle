/**
 * « Programme du jour » : la journée parlementaire de l'utilisateur, en diapositives.
 * Construit à partir de l'agenda public officiel, du profil et des suivis. Disponible dès 7 h
 * (heure de Paris) pour la journée en cours, et recalculé si l'agenda change.
 * Aucun rendez-vous personnel n'est inventé : seuls les événements publics apparaissent.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { maintenantParis } from './direct';
import { notionsReunion } from './glossaire';
import { useJournee } from './journee';
import { useData } from './store';
import type { Reunion } from './types';

export interface Diapo { cle: string; heure: string; titre: string; objet: string; organe: string; couleur: string; explication?: string; notion?: string; lien: string; pourquoi: string }
const CLE = 'hemicycle.programme.vu.v1';

export function useProgramme() {
  const { data, profil, suivis } = useData();
  const n = maintenantParis();
  const [vu, setVu] = useState<{ date: string; empreinte: string } | null>(null);
  useEffect(() => { AsyncStorage.getItem(CLE).then((v) => v && setVu(JSON.parse(v))).catch(() => {}); }, []);

  const diapos = useMemo(() => {
    const jour = n.date;
    const mesDeputes = (profil?.deputes ?? []).map((id) => data.deputes.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
    const comsDeputes = new Set(mesDeputes.map((d) => d.commission).filter(Boolean));
    const pourquoi = (e: Reunion): string | null => {
      if (comsDeputes.has(e.organe)) { const d = mesDeputes.find((x) => x.commission === e.organe)!; return profil?.type === 'depute' ? 'Votre commission' : `Commission de ${d.nom}`; }
      if (suivis.organes.includes(e.organe)) return e.organe === 'seance' ? 'Séance publique suivie' : 'Commission suivie';
      if ((e.textes ?? [e.texte]).some((t) => t && suivis.textes.includes(t))) return 'Texte suivi';
      if (e.organe === 'seance' && (e.genres ?? []).some((g) => ['qag', 'vote-solennel', 'censure', 'declaration'].includes(g))) return 'Temps fort de la journée';
      if (e.organe === 'seance' && profil?.type !== 'citoyen') return 'Séance publique';
      return null;
    };
    const liste: Diapo[] = [];
    for (const e of data.agenda.filter((x) => x.date === jour && x.etat !== 'annulee')) {
      const p = pourquoi(e); if (!p) continue;
      const org = e.organe === 'seance' ? { nom: 'Séance publique', court: 'Séance publique', couleur: '#C0392B' } : data.organes[e.organe];
      const notion = notionsReunion(e)[0];
      liste.push({ cle: e.uid ?? String(e.id), heure: e.heure, titre: org?.court ?? org?.nom ?? 'Réunion', organe: org?.nom ?? '', couleur: org?.couleur ?? '#5D6D7E', objet: e.points?.length ? e.points.slice(0, 3).join(' · ') : e.objet, explication: notion?.express, notion: notion?.cle, lien: `/reunion/${e.uid}`, pourquoi: p });
    }
    // Citoyen sans suivi : la séance publique du jour et ses temps forts.
    if (!liste.length) for (const e of data.agenda.filter((x) => x.date === jour && x.organe === 'seance' && x.etat !== 'annulee')) {
      const notion = notionsReunion(e)[0];
      liste.push({ cle: e.uid ?? String(e.id), heure: e.heure, titre: 'Séance publique', organe: 'Séance publique', couleur: '#C0392B', objet: e.points?.length ? e.points.slice(0, 3).join(' · ') : e.objet, explication: notion?.express, notion: notion?.cle, lien: `/reunion/${e.uid}`, pourquoi: 'Au programme de l’hémicycle' });
    }
    return liste.sort((a, b) => (a.heure.padStart(5, '0') < b.heure.padStart(5, '0') ? -1 : 1)).slice(0, 10);
  }, [data, profil, suivis, n.date]);

  // Le briefing évolue dans la journée : un nouveau résultat rallume le cercle de l'avatar.
  const journee = useJournee(n.date);
  const empreinte = [...diapos.map((d) => d.cle + d.heure), ...(journee?.textes ?? []).map((t) => t.id + t.statut)].join('|');
  const disponible = n.minutes >= 7 * 60 && (diapos.length > 0 || !!journee?.textes.length);
  const nonVu = disponible && (!vu || vu.date !== n.date || vu.empreinte !== empreinte);
  const marquerVu = useCallback(() => { const v = { date: n.date, empreinte }; setVu(v); AsyncStorage.setItem(CLE, JSON.stringify(v)).catch(() => {}); }, [n.date, empreinte]);
  return { diapos, journee, disponible, nonVu, marquerVu, changement: !!vu && vu.date === n.date && vu.empreinte !== empreinte };
}

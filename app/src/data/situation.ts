/**
 * Où en est un texte, en distinguant clairement : examen en commission, adoption par l'Assemblée,
 * adoption définitive par le Parlement, promulgation. Uniquement d'après les actes officiels.
 */
import type { Journee, Texte } from './types';

const fr = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const LECTURE: Record<string, string> = { AN1: 'en première lecture', AN2: 'en deuxième lecture', ANNLEC: 'en nouvelle lecture', ANLDEF: 'en lecture définitive', ANLUNI: 'en lecture unique' };

export interface Situation { ou: string; vote: string; applicable: string; niveau: 'depose' | 'commission' | 'an' | 'senat' | 'definitif' | 'promulgue' }

export function situationTexte(t: Texte, journees: Journee[] = []): Situation {
  const s = situationActes(t);
  // Un retrait ou une fin de niche plus récents que les actes officiels publiés priment.
  const jr = journees.filter((j) => j.textes.some((x) => x.id === t.id && x.resultat)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const r = jr?.textes.find((x) => x.id === t.id)?.resultat;
  const derniereDate = [...(t.chronologie ?? [])].map((a) => a.date).sort().pop() ?? '';
  if (r && jr && jr.date >= derniereDate && s.niveau !== 'promulgue' && s.niveau !== 'definitif') {
    const niche = jr.reserveA ? ` (journée réservée du groupe ${jr.reserveA.replace(/^groupe /i, '')})` : '';
    if (r.statut === 'retire') return { ...s, niveau: 'commission', ou: `Retiré de l’ordre du jour le ${fr(jr.date)}${niche}, après le début de son examen en séance.`, vote: 'Aucun vote sur l’ensemble : le texte n’est ni adopté ni rejeté. Il peut être inscrit de nouveau.' };
    if (r.statut === 'nonExamine') return { ...s, ou: `Inscrit le ${fr(jr.date)}${niche}, mais pas examiné faute de temps. Aucune reprise n’est annoncée.`, vote: 'Aucun vote pour l’instant.' };
    if (r.statut === 'interrompu') return { ...s, ou: `Examen commencé le ${fr(jr.date)}${niche}, interrompu avant le vote final.`, vote: 'Pas encore de vote sur l’ensemble du texte.' };
  }
  return s;
}

function situationActes(t: Texte): Situation {
  const actes = [...(t.chronologie ?? [])].filter((a) => a.date).sort((a, b) => (a.date < b.date ? -1 : 1));
  const dernier = (re: RegExp) => [...actes].reverse().find((a) => re.test(a.code));
  const adopte = (a?: { statut?: string }) => !!a && /adopt|consid[ée]r/i.test(a.statut ?? '') && !/rejet|non adopt/i.test(a.statut ?? '');
  const prom = dernier(/^PROM/);
  if (prom) return { niveau: 'promulgue', ou: `Promulgué le ${fr(prom.date)} : c’est une loi.`, vote: 'Adopté définitivement par le Parlement.', applicable: 'Oui : la loi est publiée au Journal officiel. Certaines mesures peuvent encore attendre leurs décrets d’application.' };
  const cmpAn = dernier(/^CMP-DEBATS-AN-DEC$/); const cmpSn = dernier(/^CMP-DEBATS-SN-DEC$/);
  const ldef = dernier(/^ANLDEF-DEBATS-DEC$/);
  const definitif = (ldef && adopte(ldef) ? ldef : undefined) ?? (adopte(cmpAn) && adopte(cmpSn) ? (cmpAn!.date > cmpSn!.date ? cmpAn : cmpSn) : undefined)
    ?? actes.slice().reverse().find((a) => /-DEBATS-DEC$/.test(a.code) && /d[ée]finitiv|conforme|sans modification/i.test(a.statut ?? ''));
  if (definitif) return { niveau: 'definitif', ou: `Adopté définitivement par le Parlement le ${fr(definitif.date)}.`, vote: 'Les deux assemblées ont adopté le même texte.', applicable: 'Pas encore : la loi doit être promulguée par le président de la République (dans les 15 jours), après un éventuel contrôle du Conseil constitutionnel.' };
  const decAn = dernier(/^(AN[0-9A-Z]*|CMP)-DEBATS(-AN)?-DEC$/);
  const decSn = dernier(/^SN[0-9A-Z]*-DEBATS-DEC$/);
  const dgvt = dernier(/-DGVT$/);
  const derniereDec = [decAn, decSn].filter(Boolean).sort((a, b) => (a!.date < b!.date ? 1 : -1))[0];
  if (derniereDec && derniereDec === decSn) {
    return { niveau: 'senat', ou: `${adopte(decSn) ? 'Adopté' : 'Rejeté'} par le Sénat le ${fr(decSn!.date)}.`, vote: decAn ? `L’Assemblée l’avait ${adopte(decAn) ? 'adopté' : 'rejeté'} le ${fr(decAn.date)}.` : 'Pas encore voté par l’Assemblée nationale.', applicable: 'Non : le texte n’est pas définitivement adopté.' };
  }
  if (decAn) {
    const lect = LECTURE[decAn.code.split('-')[0]] ?? '';
    const ok = adopte(decAn);
    return { niveau: 'an', ou: `${ok ? 'Adopté' : 'Rejeté'} par l’Assemblée nationale ${lect} le ${fr(decAn.date)}${/consid/i.test(decAn.statut ?? '') ? ' (sans vote, par le 49.3)' : ''}.`, vote: ok ? 'C’est un vote de l’Assemblée, pas encore l’adoption définitive : le Sénat doit aussi l’adopter.' : 'Le texte n’a pas été adopté par l’Assemblée.', applicable: 'Non : le texte n’est pas définitivement adopté.' };
  }
  if (dgvt) return { niveau: 'an', ou: `Le Gouvernement a engagé sa responsabilité (49.3) le ${fr(dgvt.date)}.`, vote: 'Le texte sera considéré comme adopté si aucune motion de censure n’est votée.', applicable: 'Non : le texte n’est pas définitivement adopté.' };
  const rapport = dernier(/-COM-FOND-RAPPORT$/);
  const seance = dernier(/-DEBATS-SEANCE$/);
  if (seance) return { niveau: 'commission', ou: `En discussion en séance publique depuis le ${fr(seance.date)}.`, vote: 'Pas encore de vote sur l’ensemble du texte.', applicable: 'Non : le texte n’est pas adopté.' };
  if (rapport) return { niveau: 'commission', ou: `Examiné en commission (rapport publié le ${fr(rapport.date)}), pas encore en séance publique.`, vote: 'Le vote en commission n’est pas le vote de l’Assemblée : le texte doit encore être débattu et voté en séance.', applicable: 'Non : le texte n’est pas adopté.' };
  const depot = dernier(/DEPOT$/);
  return { niveau: 'depose', ou: depot ? `Déposé le ${fr(depot.date)}, pas encore examiné.` : 'Déposé, pas encore examiné.', vote: 'Aucun vote pour l’instant.', applicable: 'Non : le texte n’est pas adopté.' };
}

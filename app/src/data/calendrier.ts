/**
 * Ajout d'événements aux agendas personnels.
 * - Google Agenda et Outlook : liens officiels de création d'événement (aucun compte requis ici).
 * - Apple Calendrier et autres : fichier .ics publié avec les données.
 * - Abonnements : flux .ics par commission et pour la séance, mis à jour automatiquement
 *   (modifications et annulations comprises) par la collecte.
 */
import type { Reunion } from './types';

/** Fichiers ICS : servis par GitHub Pages (type text/calendar) depuis la branche « donnees ». */
export const ICS_BASE = 'https://hemicyclean.github.io/hemicycle/ics/';

const deux = (n: number) => String(n).padStart(2, '0');
function decalageParis(date: string, heure: string) {
  // Décalage horaire de Paris à cette date (heure d'hiver +01:00, d'été +02:00).
  const [h, m] = heure.split('h').map((x) => Number(x || 0));
  const approx = new Date(`${date}T${deux(h)}:${deux(m)}:00Z`);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', timeZoneName: 'shortOffset' }).formatToParts(approx);
  const tz = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+1';
  const n = Number((tz.match(/[+-]\d+/) ?? ['+1'])[0]);
  return `${n >= 0 ? '+' : '-'}${deux(Math.abs(n))}:00`;
}
function bornes(e: Reunion) {
  const [h, m] = e.heure.split('h').map((x) => Number(x || 0));
  const duree = e.organe === 'seance' ? 210 : 120;
  const fin = h * 60 + m + duree;
  const hf = Math.min(23, Math.floor(fin / 60)), mf = fin % 60;
  const off = decalageParis(e.date, e.heure);
  return {
    debutLocal: `${e.date.replace(/-/g, '')}T${deux(h)}${deux(m)}00`, finLocal: `${e.date.replace(/-/g, '')}T${deux(hf)}${deux(mf)}00`,
    debutIso: `${e.date}T${deux(h)}:${deux(m)}:00${off}`, finIso: `${e.date}T${deux(hf)}:${deux(mf)}:00${off}`,
  };
}

export function titreEvenement(e: Reunion, nomOrgane: string) {
  return `${e.organe === 'seance' ? 'Séance publique' : nomOrgane} : ${e.objet}`.slice(0, 200);
}
function description(e: Reunion) {
  const odj = e.points?.length ? 'Ordre du jour :\n- ' + e.points.join('\n- ') + '\n\n' : '';
  return `${odj}Source : agenda officiel de l’Assemblée nationale. Horaires susceptibles d’évoluer.${e.videoUrl ? '\nVidéo : ' + e.videoUrl : ''}`;
}
const LIEU = 'Assemblée nationale, 126 rue de l’Université, Paris';

export function lienGoogle(e: Reunion, nomOrgane: string) {
  const b = bornes(e);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: titreEvenement(e, nomOrgane), dates: `${b.debutLocal}/${b.finLocal}`, ctz: 'Europe/Paris', details: description(e), location: LIEU });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
export function lienOutlook(e: Reunion, nomOrgane: string, pro: boolean) {
  const b = bornes(e);
  const q = new URLSearchParams({ path: '/calendar/action/compose', rru: 'addevent', subject: titreEvenement(e, nomOrgane), startdt: b.debutIso, enddt: b.finIso, body: description(e), location: LIEU });
  return `https://${pro ? 'outlook.office.com' : 'outlook.live.com'}/calendar/0/deeplink/compose?${q.toString()}`;
}
export const lienIcs = (e: Reunion) => `${ICS_BASE}evt/${e.uid}.ics`;

/** Abonnements à un flux (séance ou commission). */
export function abonnements(flux: string, nom: string) {
  const https = `${ICS_BASE}${flux}.ics`;
  const webcal = https.replace(/^https:/, 'webcal:');
  return {
    apple: webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent('Hémicycle – ' + nom)}`,
    outlookPro: `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent('Hémicycle – ' + nom)}`,
    https,
  };
}

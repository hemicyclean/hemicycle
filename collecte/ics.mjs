// Calendriers au format iCalendar (RFC 5545) générés à partir de l'agenda.
//   ics/seance.ics           : toutes les séances publiques
//   ics/<organe>.ics         : une commission (ou une CMP)
//   ics/tout.ics             : tout l'agenda
//   ics/evt/<uid>.ics        : un événement seul (ajout ponctuel, Apple Calendrier)
// Les réunions annulées restent dans les flux avec STATUS:CANCELLED, ce qui les retire
// des agendas abonnés. Les horaires sont exprimés en heure de Paris (TZID).

import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Lignes de 75 octets au plus, comme l'exige la norme.
const plier = (ligne) => {
  const out = []; let cur = '';
  for (const ch of ligne) { if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = ' ' + ch; } else cur += ch; }
  out.push(cur); return out.join('\r\n');
};
const VTIMEZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Paris', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];

const local = (date, heure) => { const [h, m] = heure.split('h'); return `${date.replace(/-/g, '')}T${h.padStart(2, '0')}${(m || '00').padStart(2, '0')}00`; };
const plus = (date, heure, minutes) => { const [h, m] = heure.split('h').map((x) => Number(x || 0)); const t = h * 60 + m + minutes; return local(date, `${Math.min(23, Math.floor(t / 60))}h${String(t % 60).padStart(2, '0')}`); };

function vevent(e, organes, stamp) {
  const seance = e.organe === 'seance';
  const nom = seance ? 'Séance publique' : organes[e.organe]?.court ?? organes[e.organe]?.nom ?? 'Réunion';
  const desc = [e.points?.length ? 'Ordre du jour :\n- ' + e.points.join('\n- ') : e.objet, '', 'Source : Assemblée nationale (agenda officiel). Horaires susceptibles d’évoluer.'].join('\n');
  const rappel = seance ? 60 : 120; // une heure avant la séance, deux heures avant une commission
  return [
    'BEGIN:VEVENT', `UID:${e.uid}@hemicycle`, `DTSTAMP:${stamp}`, `SEQUENCE:${e.etat === 'annulee' ? 1 : 0}`,
    `DTSTART;TZID=Europe/Paris:${local(e.date, e.heure)}`, `DTEND;TZID=Europe/Paris:${plus(e.date, e.heure, seance ? 210 : 120)}`,
    `SUMMARY:${esc((e.etat === 'annulee' ? 'ANNULÉ – ' : '') + nom + ' : ' + e.objet)}`,
    `DESCRIPTION:${esc(desc)}`, 'LOCATION:Assemblée nationale\\, 126 rue de l’Université\\, Paris',
    `URL:${e.videoUrl ?? 'https://www.assemblee-nationale.fr/dyn/agenda'}`,
    `STATUS:${e.etat === 'annulee' ? 'CANCELLED' : e.etat === 'eventuelle' ? 'TENTATIVE' : 'CONFIRMED'}`,
    ...(e.etat === 'annulee' ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(nom)}`, `TRIGGER:-PT${rappel}M`, 'END:VALARM']),
    'END:VEVENT',
  ];
}

function calendrier(nom, events, organes, stamp) {
  const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hemicycle//Agenda de l’Assemblée//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(nom)}`, 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...VTIMEZONE];
  for (const e of events) lignes.push(...vevent(e, organes, stamp));
  lignes.push('END:VCALENDAR');
  return lignes.map(plier).join('\r\n') + '\r\n';
}

export function ecrireCalendriers(agenda, organes, outDir) {
  const dir = path.join(outDir, 'ics');
  fs.mkdirSync(path.join(dir, 'evt'), { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const ecrire = (f, s) => fs.writeFileSync(path.join(dir, f), s);
  ecrire('tout.ics', calendrier('Hémicycle – Agenda de l’Assemblée', agenda, organes, stamp));
  ecrire('seance.ics', calendrier('Hémicycle – Séances publiques', agenda.filter((e) => e.organe === 'seance'), organes, stamp));
  const flux = ['seance'];
  for (const org of new Set(agenda.map((e) => e.organe).filter((o) => o !== 'seance'))) {
    if (!organes[org]) continue;
    ecrire(`${org}.ics`, calendrier(`Hémicycle – ${organes[org].nom}`, agenda.filter((e) => e.organe === org), organes, stamp));
    flux.push(org);
  }
  for (const e of agenda) ecrire(`evt/${e.uid}.ics`, calendrier('Hémicycle', [e], organes, stamp));
  return flux;
}

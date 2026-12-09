/**
 * Parcours réel d'un texte, reconstruit à partir des actes officiels du dossier législatif,
 * et réponse à la question « Quand sera-t-il voté ? » à partir de l'agenda officiel.
 * Aucun pourcentage d'avancement : les étapes dépendent de chaque procédure.
 */
import type { Donnees, Reunion, Texte } from './types';

export type EtatEtape = 'faite' | 'actuelle' | 'confirmee' | 'eventuelle';
export interface Etape {
  cle: string; titre: string; lieu: 'AN' | 'SN' | 'CMP' | 'CC' | 'JO' | '';
  etat: EtatEtape; debut?: string; fin?: string;
  actes: { date: string; libelle: string; statut?: string }[];
  notion?: string; explication: string; ensuite?: string;
  reunion?: Reunion;
}

const LECTURES: Record<string, [string, Etape['lieu'], string, string]> = {
  AN1: ['1re lecture · Assemblée', 'AN', 'lecture', 'Les députés examinent le texte en commission puis en séance publique, et votent sur l’ensemble.'],
  SN1: ['1re lecture · Sénat', 'SN', 'lecture', 'Les sénateurs examinent à leur tour le texte voté par l’Assemblée (ou déposé au Sénat).'],
  AN2: ['2e lecture · Assemblée', 'AN', 'navette', 'Seuls les articles encore en désaccord avec le Sénat sont réexaminés.'],
  SN2: ['2e lecture · Sénat', 'SN', 'navette', 'Seuls les articles encore en désaccord avec l’Assemblée sont réexaminés.'],
  CMP: ['Commission mixte paritaire', 'CMP', 'cmp', '7 députés et 7 sénateurs cherchent un texte commun, ensuite soumis aux deux assemblées.'],
  ANNLEC: ['Nouvelle lecture · Assemblée', 'AN', 'lecture', 'Après l’échec de la CMP, l’Assemblée réexamine le texte.'],
  SNNLEC: ['Nouvelle lecture · Sénat', 'SN', 'lecture', 'Après l’échec de la CMP, le Sénat réexamine le texte.'],
  ANLDEF: ['Lecture définitive · Assemblée', 'AN', 'lecture', 'À la demande du Gouvernement, l’Assemblée nationale a le dernier mot.'],
  CC: ['Conseil constitutionnel', 'CC', 'conseil-constitutionnel', 'Le Conseil vérifie la conformité de la loi à la Constitution.'],
  PROM: ['Promulgation', 'JO', 'promulgation', 'La loi est signée par le Président de la République et publiée au Journal officiel.'],
};
const prefixe = (code: string) => (code.startsWith('PROM') ? 'PROM' : code.startsWith('CC') ? 'CC' : code.split('-')[0]);

/** Date d'adoption définitive (vote conforme des conclusions de CMP, lecture définitive), si elle a eu lieu. */
export function adoptionDefinitive(t: Texte): string | undefined {
  const chrono = t.chronologie ?? [];
  const dec = (re: RegExp) => chrono.filter((a) => re.test(a.code) && /adopt/i.test(a.statut ?? ''));
  const ldef = dec(/LDEF.*DEC/)[0];
  if (ldef) return ldef.date;
  const an = dec(/CMP-DEBATS-AN-DEC/).pop(), sn = dec(/CMP-DEBATS-SN-DEC/).pop();
  if (an && sn) return an.date > sn.date ? an.date : sn.date;
  return undefined;
}

export function etapesDuTexte(t: Texte, data: Donnees): Etape[] {
  const chrono = t.chronologie ?? [];
  const adopte = adoptionDefinitive(t);
  const ordre: string[] = [];
  for (const a of chrono) { const p = prefixe(a.code); if (LECTURES[p] && !ordre.includes(p)) ordre.push(p); }
  const promulgue = ordre.includes('PROM');
  const etapes: Etape[] = ordre.map((p, i) => {
    const actes = chrono.filter((a) => prefixe(a.code) === p).map((a) => ({ date: a.date, libelle: a.libelle, statut: a.statut }));
    const [titre, lieu, notion, explication] = LECTURES[p];
    return { cle: p, titre, lieu, notion, explication, etat: i === ordre.length - 1 && !promulgue && !adopte ? 'actuelle' : 'faite', debut: actes[0]?.date, fin: actes[actes.length - 1]?.date, actes };
  });
  if (adopte && !promulgue && !ordre.includes('CC')) etapes.push({ cle: 'adoption', titre: 'Adoption définitive', lieu: 'AN', notion: 'navette', explication: 'Les deux assemblées ont adopté le même texte (ou l’Assemblée a statué définitivement).', etat: 'faite', debut: adopte, actes: [] });
  // Étapes à venir : la prochaine réunion annoncée est « confirmée », les suivantes « éventuelles ».
  const aujourdhui = data.aujourdhui;
  const nn = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const titreN = nn(t.titre);
  const prochaine = data.agenda.find((e) => e.date >= aujourdhui && e.etat !== 'annulee' && ((e.textes ?? [e.texte]).includes(t.id) || (titreN.length > 25 && [e.objet, ...(e.points ?? [])].some((p) => nn(p).includes(titreN)))));
  const dernier = ordre[ordre.length - 1];
  const suite: [string, string, Etape['lieu'], string][] = [];
  if (adopte) { /* plus de lecture : restent le Conseil constitutionnel et la promulgation */ }
  else if (!dernier) suite.push(['Examen à l’Assemblée', 'Commission puis séance publique.', 'AN', 'lecture']);
  else if (dernier === 'AN1') suite.push(['Examen au Sénat', 'Si l’Assemblée adopte le texte, il est transmis au Sénat.', 'SN', 'navette']);
  else if (dernier === 'SN1' || dernier === 'AN2' || dernier === 'SN2') suite.push(['CMP ou nouvelle lecture', t.procedureAcceleree ? 'Procédure accélérée : une commission mixte paritaire peut être convoquée dès maintenant.' : 'Le texte continue la navette ou une CMP est convoquée.', 'CMP', 'cmp']);
  else if (dernier === 'CMP') suite.push(['Vote du texte de la CMP ou nouvelle lecture', 'Si la CMP a trouvé un accord, chaque assemblée vote son texte ; sinon, nouvelle lecture.', 'AN', 'cmp']);
  else if (dernier === 'ANNLEC' || dernier === 'SNNLEC') suite.push(['Lecture définitive', 'Le Gouvernement peut demander à l’Assemblée de statuer définitivement.', 'AN', 'lecture']);
  if (!promulgue && dernier !== 'CC') suite.push(['Conseil constitutionnel (si saisi)', 'Saisine possible par 60 députés ou 60 sénateurs notamment.', 'CC', 'conseil-constitutionnel']);
  if (!promulgue) suite.push(['Promulgation', 'Dans les 15 jours suivant l’adoption définitive.', 'JO', 'promulgation']);
  suite.push(['Entrée en vigueur', 'Certaines mesures attendent des décrets d’application.', 'JO', 'promulgation']);
  suite.forEach(([titre, explication, lieu, notion], i) => {
    etapes.push({ cle: 'suite' + i, titre, explication, lieu, notion, etat: i === 0 && prochaine && !promulgue ? 'confirmee' : 'eventuelle', actes: [], reunion: i === 0 ? prochaine : undefined, debut: i === 0 ? prochaine?.date : undefined });
  });
  return etapes;
}

export interface QuandVote {
  titre: string; detail: string; nature?: string; institution?: string;
  quand?: { date: string; heure: string }; certitude: 'confirme' | 'previsionnel' | 'inconnu' | 'acquis';
  reunion?: Reunion;
}

/** « Quand sera-t-il voté ? » : prochaine étape, date, nature du vote et institution, ou raison de l'absence de date. */
export function quandVote(t: Texte, data: Donnees, enDirect = false): QuandVote {
  const chrono = t.chronologie ?? [];
  const prom = chrono.find((a) => a.code.startsWith('PROM'));
  if (prom) return { titre: 'Le texte est devenu loi', detail: `Promulgation et publication le ${fr(prom.date)}. Certaines mesures peuvent encore attendre leurs décrets d’application.`, certitude: 'acquis' };
  const adoptionDef = adoptionDefinitive(t);
  if (adoptionDef) return { titre: 'Texte définitivement adopté', detail: `Adoption définitive le ${fr(adoptionDef)}. Prochaines étapes : éventuel Conseil constitutionnel, puis promulgation dans les 15 jours.`, certitude: 'acquis' };
  if (enDirect) return { titre: 'En cours d’examen en séance', detail: 'Le texte est examiné article par article en ce moment. La date du vote sur l’ensemble dépendra de l’avancement des débats.', nature: 'Vote sur l’ensemble du texte', institution: 'Assemblée nationale', certitude: 'previsionnel' };
  const aujourdhui = data.aujourdhui;
  // Réunions liées au texte : par référence officielle, ou par son titre dans l'ordre du jour
  // (l'Assemblée inscrit parfois un texte avant que la référence ne soit publiée).
  const nn = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const titre = nn(t.titre);
  const futures = data.agenda.filter((e) => e.date >= aujourdhui && e.etat !== 'annulee' && ((e.textes ?? [e.texte]).includes(t.id) || (titre.length > 25 && [e.objet, ...(e.points ?? [])].some((p) => nn(p).includes(titre)))));
  const solennel = futures.find((e) => e.organe === 'seance' && (e.genres?.includes('vote-solennel') || (e.points ?? []).some((p) => /vote (solennel|par scrutin public sur l.ensemble)|explications de vote/i.test(p))));
  if (solennel) return { titre: `Vote solennel le ${fr(solennel.date)} à ${solennel.heure}`, detail: 'Vote de l’ensemble du texte par l’Assemblée, annoncé par l’ordre du jour officiel.', nature: 'Vote sur l’ensemble du texte', institution: 'Assemblée nationale', quand: { date: solennel.date, heure: solennel.heure }, certitude: 'confirme', reunion: solennel };
  const seance = futures.find((e) => e.organe === 'seance');
  if (seance) {
    const cmp = (seance.points ?? [seance.objet]).some((p) => /commission mixte paritaire/i.test(p));
    return { titre: `En séance le ${fr(seance.date)} à ${seance.heure}`, detail: cmp ? 'Les députés examinent le texte issu de la commission mixte paritaire ; le vote intervient normalement à l’issue de cette discussion.' : 'Examen en séance publique. Le vote sur l’ensemble a lieu à la fin des débats : sa date exacte dépendra de leur avancement, sauf vote solennel annoncé.', nature: cmp ? 'Vote sur le texte de la CMP' : 'Vote sur l’ensemble du texte (date prévisionnelle)', institution: 'Assemblée nationale', quand: { date: seance.date, heure: seance.heure }, certitude: 'previsionnel', reunion: seance };
  }
  const com = futures.find((e) => e.organe !== 'seance');
  if (com) return { titre: `En commission le ${fr(com.date)} à ${com.heure}`, detail: 'La commission examine et vote le texte et ses amendements. Ce n’est pas encore le vote de l’Assemblée : le texte devra ensuite être inscrit en séance publique.', nature: 'Vote en commission', institution: data.organes[com.organe]?.nom ?? 'Commission', quand: { date: com.date, heure: com.heure }, certitude: 'confirme', reunion: com };
  const dernier = chrono[chrono.length - 1]?.code ?? '';
  if (/^SN/.test(dernier)) return { titre: 'Au Sénat', detail: 'Le texte est en cours d’examen au Sénat. Hémicycle ne reprend pas encore l’agenda du Sénat : consultez senat.fr pour ses dates.', institution: 'Sénat', certitude: 'inconnu' };
  if (/^CMP/.test(dernier)) return { titre: 'Après la commission mixte paritaire', detail: 'La suite du parcours dépendra du résultat de la commission mixte paritaire et de l’inscription de son texte à l’ordre du jour.', certitude: 'inconnu' };
  return { titre: 'Aucune date de vote annoncée', detail: 'Le texte doit être inscrit à l’ordre du jour de l’Assemblée, fixé chaque semaine par la Conférence des présidents. Aucune inscription n’a été publiée à ce jour.', certitude: 'inconnu' };
}

const fr = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

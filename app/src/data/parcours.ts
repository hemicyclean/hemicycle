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
  /** Pour l'étape en cours : où se trouve le texte (« En commission des finances », « En séance publique »). */
  sousEtat?: string;
}

const LECTURES: Record<string, [string, Etape['lieu'], string, string]> = {
  AN1: ['1re lecture · Assemblée', 'AN', 'lecture', 'Les députés examinent le texte en commission puis en séance publique, et votent sur l’ensemble.'],
  SN1: ['1re lecture · Sénat', 'SN', 'lecture', 'Les sénateurs examinent à leur tour le texte voté par l’Assemblée (ou déposé au Sénat).'],
  AN2: ['2e lecture · Assemblée', 'AN', 'navette', 'Seuls les articles encore en désaccord avec le Sénat sont réexaminés.'],
  SN2: ['2e lecture · Sénat', 'SN', 'navette', 'Seuls les articles encore en désaccord avec l’Assemblée sont réexaminés.'],
  CMP: ['Commission mixte paritaire', 'CMP', 'cmp', '7 députés et 7 sénateurs cherchent un texte commun, ensuite soumis aux deux assemblées.'],
  CMPAN: ['Texte de la CMP · Assemblée', 'AN', 'cmp', 'Les députés votent le texte commun de la CMP. Ils ne peuvent le modifier qu’avec l’accord du Gouvernement.'],
  CMPSN: ['Texte de la CMP · Sénat', 'SN', 'cmp', 'Les sénateurs votent le texte commun de la CMP. Ils ne peuvent le modifier qu’avec l’accord du Gouvernement.'],
  ANNLEC: ['Nouvelle lecture · Assemblée', 'AN', 'lecture', 'Après l’échec de la CMP, l’Assemblée réexamine le texte.'],
  SNNLEC: ['Nouvelle lecture · Sénat', 'SN', 'lecture', 'Après l’échec de la CMP, le Sénat réexamine le texte.'],
  ANLDEF: ['Lecture définitive · Assemblée', 'AN', 'lecture', 'À la demande du Gouvernement, l’Assemblée nationale a le dernier mot.'],
  CC: ['Conseil constitutionnel', 'CC', 'conseil-constitutionnel', 'Le Conseil vérifie la conformité de la loi à la Constitution.'],
  PROM: ['Promulgation', 'JO', 'promulgation', 'La loi est signée par le Président de la République et publiée au Journal officiel.'],
};
const prefixe = (code: string) => (code.startsWith('PROM') ? 'PROM' : code.startsWith('CC') ? 'CC' : code.startsWith('CMP-DEBATS-AN') ? 'CMPAN' : code.startsWith('CMP-DEBATS-SN') ? 'CMPSN' : code.split('-')[0]);

/** Décision de la commission mixte paritaire, si elle a eu lieu : accord ou échec. */
export function decisionCmp(t: Texte): { date: string; accord: boolean } | undefined {
  const d = [...(t.chronologie ?? [])].reverse().find((a) => a.code === 'CMP-DEC');
  if (!d) return undefined;
  return { date: d.date, accord: !/d[ée]saccord|[ée]chec/i.test(d.statut ?? '') && /accord/i.test(d.statut ?? '') };
}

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
  const aujourdhui = data.aujourdhui;
  const cmp = decisionCmp(t);
  // Une étape dont tous les actes sont datés dans le futur (séance programmée) est « annoncée », pas en cours.
  const debutDe = (p: string) => chrono.find((a) => prefixe(a.code) === p)?.date ?? '';
  const passees = ordre.filter((p) => debutDe(p) <= aujourdhui);
  const enCours = passees[passees.length - 1];
  const etapes: Etape[] = ordre.map((p) => {
    const actes = chrono.filter((a) => prefixe(a.code) === p).map((a) => ({ date: a.date, libelle: a.libelle, statut: a.statut }));
    let [titre, lieu, notion, explication] = LECTURES[p];
    // La CMP est terminée dès sa décision : on affiche son issue.
    const cmpTerminee = p === 'CMP' && !!cmp;
    if (cmpTerminee) {
      titre = cmp!.accord ? 'Commission mixte paritaire · accord' : 'Commission mixte paritaire · échec';
      explication = cmp!.accord
        ? `Accord trouvé le ${frCourt(cmp!.date)} : députés et sénateurs se sont entendus sur un texte commun, que chaque assemblée doit maintenant voter.`
        : `Pas d’accord le ${frCourt(cmp!.date)} : le texte repart en nouvelle lecture à l’Assemblée, puis au Sénat.`;
    }
    // Une lecture close par une décision (vote sur l'ensemble) est terminée, même si la suite n'a pas commencé.
    const decision = p === 'CMP' ? undefined : chrono.filter((a) => prefixe(a.code) === p && /-DEC$/.test(a.code) && a.date <= aujourdhui && a.statut).pop();
    if (decision) titre = `${titre} · ${/rejet/i.test(decision.statut ?? '') ? 'rejeté' : 'adopté'}`;
    const etat: EtatEtape = promulgue || adopte ? 'faite' : debutDe(p) > aujourdhui ? 'confirmee' : cmpTerminee || decision ? 'faite' : p === enCours ? 'actuelle' : 'faite';
    return { cle: p, titre, lieu, notion, explication, etat, debut: actes[0]?.date, fin: actes[actes.length - 1]?.date, actes };
  });
  if (adopte && !promulgue && !ordre.includes('CC')) etapes.push({ cle: 'adoption', titre: 'Adoption définitive', lieu: 'AN', notion: 'navette', explication: 'Les deux assemblées ont adopté le même texte (ou l’Assemblée a statué définitivement).', etat: 'faite', debut: adopte, actes: [] });
  // Étapes à venir : la prochaine réunion annoncée est « confirmée », les suivantes « éventuelles ».
  const nn = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const titreN = nn(t.titre);
  const prochaine = data.agenda.find((e) => pasEncorePassee(e, aujourdhui) && e.etat !== 'annulee' && ((e.textes ?? [e.texte]).includes(t.id) || (titreN.length > 25 && [e.objet, ...(e.points ?? [])].some((p) => nn(p).includes(titreN)))));
  const dernier = ordre[ordre.length - 1];
  const actuelle = etapes.find((e) => e.etat === 'actuelle');
  if (actuelle && (actuelle.lieu === 'AN' || actuelle.lieu === 'SN')) {
    const codes = chrono.filter((a) => prefixe(a.code) === actuelle.cle).map((a) => a.code);
    const enSeance = codes.some((c) => /DEBATS-SEANCE/.test(c));
    const org = prochaine && prochaine.organe !== 'seance' ? data.organes[prochaine.organe] : t.commission ? data.organes[t.commission] : undefined;
    const comAN = org?.court ?? org?.nom;
    actuelle.sousEtat = actuelle.lieu === 'SN' ? 'Au Sénat' : enSeance ? 'En séance publique' : codes.some((c) => /COM-FOND/.test(c)) ? `En commission${comAN ? ` (${comAN})` : ''}` : 'Déposé, en attente d’examen';
    if (prochaine && actuelle.lieu === 'AN') actuelle.reunion = prochaine;
  }
  // Une étape déjà annoncée par la chronologie officielle porte la prochaine réunion ; sinon, la première étape à venir.
  const annoncee = etapes.find((e) => e.etat === 'confirmee');
  if (annoncee && prochaine && !annoncee.reunion) annoncee.reunion = prochaine;
  const prochaineSuite = actuelle?.reunion || annoncee ? undefined : prochaine;
  const suite: [string, string, Etape['lieu'], string][] = [];
  if (adopte) { /* plus de lecture : restent le Conseil constitutionnel et la promulgation */ }
  else if (!dernier) suite.push(['Examen à l’Assemblée', 'Commission puis séance publique.', 'AN', 'lecture']);
  else if (dernier === 'AN1') suite.push(['Examen au Sénat', 'Si l’Assemblée adopte le texte, il est transmis au Sénat.', 'SN', 'navette']);
  else if (dernier === 'SN1' || dernier === 'AN2' || dernier === 'SN2') suite.push(['CMP ou nouvelle lecture', t.procedureAcceleree ? 'Procédure accélérée : une commission mixte paritaire peut être convoquée dès maintenant.' : 'Le texte continue la navette ou une CMP est convoquée.', 'CMP', 'cmp']);
  else if (dernier === 'CMP' && cmp?.accord) { suite.push(['Texte de la CMP · Assemblée', 'Les députés votent le texte commun de la CMP.', 'AN', 'cmp']); suite.push(['Texte de la CMP · Sénat', 'Les sénateurs votent le texte commun de la CMP.', 'SN', 'cmp']); }
  else if (dernier === 'CMP' && cmp) { suite.push(['Nouvelle lecture · Assemblée', 'Après l’échec de la CMP, l’Assemblée réexamine le texte.', 'AN', 'lecture']); suite.push(['Nouvelle lecture · Sénat', 'Le Sénat réexamine à son tour le texte.', 'SN', 'lecture']); suite.push(['Lecture définitive · Assemblée', 'Le Gouvernement peut alors demander à l’Assemblée de statuer définitivement.', 'AN', 'lecture']); }
  else if (dernier === 'CMP') suite.push(['Vote du texte de la CMP ou nouvelle lecture', 'Si la CMP a trouvé un accord, chaque assemblée vote son texte ; sinon, nouvelle lecture.', 'AN', 'cmp']);
  else if (dernier === 'CMPAN' && !ordre.includes('CMPSN')) suite.push(['Texte de la CMP · Sénat', 'Les sénateurs votent à leur tour le texte commun de la CMP.', 'SN', 'cmp']);
  else if (dernier === 'CMPSN' && !ordre.includes('CMPAN')) suite.push(['Texte de la CMP · Assemblée', 'Les députés votent à leur tour le texte commun de la CMP.', 'AN', 'cmp']);
  else if (dernier === 'ANNLEC') { suite.push(['Nouvelle lecture · Sénat', 'Le Sénat réexamine le texte voté par l’Assemblée en nouvelle lecture.', 'SN', 'lecture']); suite.push(['Lecture définitive · Assemblée', 'Le Gouvernement peut alors demander à l’Assemblée de statuer définitivement : c’est le vote qui adopte le texte.', 'AN', 'lecture']); }
  else if (dernier === 'SNNLEC') suite.push(['Lecture définitive · Assemblée', 'Le Gouvernement peut demander à l’Assemblée de statuer définitivement.', 'AN', 'lecture']);
  if (!promulgue && dernier !== 'CC') suite.push(['Conseil constitutionnel (si saisi)', 'Saisine possible par 60 députés ou 60 sénateurs notamment.', 'CC', 'conseil-constitutionnel']);
  if (!promulgue) suite.push(['Promulgation', 'Dans les 15 jours suivant l’adoption définitive.', 'JO', 'promulgation']);
  suite.push(['Entrée en vigueur', 'Certaines mesures attendent des décrets d’application.', 'JO', 'promulgation']);
  suite.forEach(([titre, explication, lieu, notion], i) => {
    etapes.push({ cle: 'suite' + i, titre, explication, lieu, notion, etat: i === 0 && prochaineSuite && !promulgue ? 'confirmee' : 'eventuelle', actes: [], reunion: i === 0 ? prochaineSuite : undefined, debut: i === 0 ? prochaineSuite?.date : undefined });
  });
  return etapes;
}

export interface QuandVote {
  titre: string; detail: string; nature?: string; institution?: string;
  quand?: { date: string; heure: string }; certitude: 'confirme' | 'previsionnel' | 'inconnu' | 'acquis';
  reunion?: Reunion;
  /** Étape de la procédure en cours, en clair (« nouvelle lecture après l'échec de la CMP »…). */
  etape?: string;
  /** Estimation (à défaut de date officielle) du jour du vote en séance, et sur quoi elle repose. */
  estimation?: { date: string; texte: string };
  /** Prochains rendez-vous connus du texte, dans l'ordre : commission, séance, avec leur caractère éventuel. */
  calendrier?: { date: string; heure: string; lieu: string; libelle: string; eventuel: boolean; reunion: Reunion }[];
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
  // Où en est la procédure ? (dernier acte significatif de la chronologie officielle)
  const decCmp = [...chrono].reverse().find((a) => a.code === 'CMP-DEC');
  const cmpEchec = !!decCmp && /d[ée]saccord|[ée]chec/i.test(decCmp.statut ?? '');
  const derniers = chrono.map((a) => a.code);
  const nl = derniers.some((c) => /^ANNLEC/.test(c)) && !derniers.some((c) => /^SNNLEC|^ANLDEF/.test(c));
  const etape = derniers.some((c) => /^ANLDEF/.test(c)) ? 'Lecture définitive : l’Assemblée a le dernier mot'
    : derniers.some((c) => /^SNNLEC/.test(c)) ? 'Nouvelle lecture au Sénat, puis lecture définitive à l’Assemblée'
    : nl || cmpEchec ? `Nouvelle lecture à l’Assemblée${decCmp ? `, après l’échec de la commission mixte paritaire le ${fr(decCmp.date)}` : ''}`
    : decCmp ? `Accord en commission mixte paritaire le ${fr(decCmp.date)} : chaque assemblée vote le texte commun` : undefined;
  // Réunions liées au texte : par référence officielle, ou par son titre dans l'ordre du jour
  // (l'Assemblée inscrit parfois un texte avant que la référence ne soit publiée).
  const nn = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const titre = nn(t.titre);
  const pointDe = (e: Reunion) => [e.objet, ...(e.points ?? [])].find((p) => titre.length > 25 && nn(p).includes(titre)) ?? ((e.textes ?? [e.texte]).includes(t.id) ? e.objet : undefined);
  const futures = data.agenda.filter((e) => pasEncorePassee(e, aujourdhui) && e.etat !== 'annulee' && pointDe(e));
  // « Éventuellement », « sous réserve » : inscription conditionnelle, à ne pas présenter comme acquise.
  const conditionnelBrut = (e: Reunion) => /[ée]ventuellement|sous r[ée]serve|soit sur le rapport|soit en nouvelle lecture/i.test(pointDe(e) ?? '');
  // La « suite de la discussion » d'un examen lui-même éventuel reste éventuelle.
  const premiereEventuelle = futures.find((e) => e.organe === 'seance' && conditionnelBrut(e));
  const eventuel = (e: Reunion) => conditionnelBrut(e) || (!!premiereEventuelle && e.organe === 'seance' && /^suite/i.test(pointDe(e) ?? '') && `${e.date}${e.heure.padStart(5, '0')}` > `${premiereEventuelle.date}${premiereEventuelle.heure.padStart(5, '0')}`);
  const calendrier = futures.slice(0, 6).map((e) => ({ date: e.date, heure: e.heure, lieu: e.organe === 'seance' ? 'Séance publique' : data.organes[e.organe]?.court ?? data.organes[e.organe]?.nom ?? 'Commission', libelle: pointDe(e) ?? e.objet, eventuel: eventuel(e), reunion: e }));
  // Estimation du vote : l'ordre du jour inscrit la « suite de la discussion » jusqu'au jour prévu pour la fin
  // de l'examen ; le vote sur l'ensemble intervient normalement à la dernière séance où le texte figure.
  const seancesTexte = futures.filter((e) => e.organe === 'seance');
  let estimation: QuandVote['estimation'];
  if (seancesTexte.length) {
    const premiere = seancesTexte[0].date;
    const bloc = seancesTexte.filter((e) => e.date <= addJours(premiere, 7));
    const derniere = bloc[bloc.length - 1];
    const jours = [...new Set(bloc.map((e) => e.date))].length;
    estimation = { date: derniere.date, texte: `Vote estimé le ${fr(derniere.date)}${jours > 1 ? `, dernière des ${jours} journées de séance où le texte est inscrit` : ', à la fin de la discussion'}${bloc.some(eventuel) ? ' (inscriptions encore « éventuelles »)' : ''}. Estimation Hémicycle : la date réelle dépend de la durée des débats${/finances|financement de la s[ée]curit[ée] sociale/i.test(t.titre) ? ' et d’un éventuel recours au 49.3' : ''}.` };
  }
  const base = { etape, calendrier, estimation };
  const solennel = futures.find((e) => e.organe === 'seance' && !eventuel(e) && (e.genres?.includes('vote-solennel') || (e.points ?? []).some((p) => /vote (solennel|par scrutin public sur l.ensemble)|explications de vote/i.test(p))));
  if (solennel) return { ...base, titre: `Vote solennel le ${fr(solennel.date)} à ${solennel.heure}`, detail: 'Vote de l’ensemble du texte par l’Assemblée, annoncé par l’ordre du jour officiel.', nature: 'Vote sur l’ensemble du texte', institution: 'Assemblée nationale', quand: { date: solennel.date, heure: solennel.heure }, certitude: 'confirme', reunion: solennel };
  const seanceFerme = futures.find((e) => e.organe === 'seance' && !eventuel(e));
  const seancePossible = futures.find((e) => e.organe === 'seance' && eventuel(e));
  const seance = seanceFerme ?? seancePossible;
  if (seance) {
    const cmpTexte = !cmpEchec && /commission mixte paritaire/i.test(pointDe(seance) ?? '') && !/nouvelle lecture/i.test(pointDe(seance) ?? '');
    const quoi = cmpEchec || nl ? 'la nouvelle lecture' : cmpTexte ? 'le texte de la commission mixte paritaire' : 'le texte';
    const conditionnel = !seanceFerme;
    const finances = /finances|financement de la s[ée]curit[ée] sociale/i.test(t.titre);
    const suiteNl = cmpEchec || nl ? ' Après ce vote, le Sénat procède à sa propre nouvelle lecture, puis l’Assemblée statue définitivement (lecture définitive) : c’est ce dernier vote qui adopte le texte.' : '';
    return {
      ...base,
      titre: conditionnel ? `Possible en séance dès le ${fr(seance.date)} à ${seance.heure}` : `En séance le ${fr(seance.date)} à ${seance.heure}`,
      detail: `${conditionnel ? `L’ordre du jour inscrit ${quoi} « éventuellement » : l’examen n’aura lieu que si les conditions sont réunies (transmission du texte, fin des débats précédents). ` : `Les députés examinent ${quoi}. `}Le vote sur l’ensemble a lieu à la fin des débats.${suiteNl}${finances ? ' Le Gouvernement peut aussi engager sa responsabilité (49.3) : le texte est alors considéré comme adopté sans vote, sauf adoption d’une motion de censure.' : ''}`,
      nature: cmpTexte ? 'Vote sur le texte de la CMP' : cmpEchec || nl ? 'Vote en nouvelle lecture (pas encore définitif)' : 'Vote sur l’ensemble du texte (date prévisionnelle)',
      institution: 'Assemblée nationale', quand: { date: seance.date, heure: seance.heure }, certitude: conditionnel ? 'previsionnel' : 'confirme', reunion: seance,
    };
  }
  const com = futures.find((e) => e.organe !== 'seance');
  if (com) return { ...base, titre: `En commission le ${fr(com.date)} à ${com.heure}`, detail: 'La commission examine et vote le texte et ses amendements. Ce n’est pas encore le vote de l’Assemblée : le texte devra ensuite être inscrit en séance publique.', nature: 'Vote en commission', institution: data.organes[com.organe]?.nom ?? 'Commission', quand: { date: com.date, heure: com.heure }, certitude: 'confirme', reunion: com };
  // Dernier vote de l'Assemblée sur le texte : la suite se joue au Sénat.
  const passe = chrono.filter((a) => a.date <= aujourdhui);
  const derDec = passe[passe.length - 1];
  if (derDec && /^(CMP-DEBATS-AN|AN[A-Z0-9]*-DEBATS)-DEC$/.test(derDec.code) && /adopt|modifi/i.test(derDec.statut ?? '')) {
    const surCmp = derDec.code.startsWith('CMP');
    return { ...base, titre: surCmp ? 'Adopté par l’Assemblée · reste le vote du Sénat' : 'Adopté par l’Assemblée · transmis au Sénat',
      detail: `${surCmp ? `Les députés ont adopté le texte de la commission mixte paritaire le ${fr(derDec.date)}. Il sera définitivement adopté quand le Sénat l’aura voté à son tour.` : `Les députés ont adopté le texte le ${fr(derDec.date)}. Il poursuit son parcours au Sénat.`} Hémicycle ne reprend pas encore l’agenda du Sénat : consultez senat.fr pour ses dates.`,
      institution: 'Sénat', certitude: 'inconnu' };
  }
  // Séance déjà annoncée dans la chronologie officielle du dossier, sans réunion publiée à l'agenda.
  const prevue = chrono.find((a) => a.date > aujourdhui && /^(CMP-DEBATS-AN|AN[A-Z0-9]*-DEBATS).*SEANCE/.test(a.code));
  if (prevue) {
    const cmpTexte = !!decCmp && !cmpEchec && prevue.code.startsWith('CMP');
    return { ...base, titre: `En séance le ${fr(prevue.date)}`, detail: `${cmpTexte ? 'Les députés votent le texte commun de la commission mixte paritaire.' : 'Le texte est inscrit en séance publique ce jour-là.'} L’heure sera connue à la publication de l’ordre du jour.`, nature: cmpTexte ? 'Vote sur le texte de la CMP' : undefined, institution: 'Assemblée nationale', certitude: 'previsionnel' };
  }
  const dernier = chrono[chrono.length - 1]?.code ?? '';
  if (/^SN/.test(dernier)) return { titre: 'Au Sénat', detail: 'Le texte est en cours d’examen au Sénat. Hémicycle ne reprend pas encore l’agenda du Sénat : consultez senat.fr pour ses dates.', institution: 'Sénat', certitude: 'inconnu' };
  if (/^CMP/.test(dernier)) return { ...base, titre: cmpEchec ? 'Nouvelle lecture à venir' : decCmp ? 'Accord en CMP · vote à programmer' : 'Après la commission mixte paritaire', detail: cmpEchec ? 'La CMP n’a pas trouvé d’accord : le texte repart en nouvelle lecture à l’Assemblée, puis au Sénat, avant une lecture définitive à l’Assemblée. Aucune date n’est encore publiée.' : decCmp ? `Députés et sénateurs se sont entendus le ${fr(decCmp.date)} sur un texte commun. Chaque assemblée doit maintenant le voter ; aucune date n’est encore publiée.` : 'La suite du parcours dépendra de l’inscription du texte de la CMP à l’ordre du jour.', certitude: 'inconnu' };
  return { titre: 'Aucune date de vote annoncée', detail: 'Le texte doit être inscrit à l’ordre du jour de l’Assemblée, fixé chaque semaine par la Conférence des présidents. Aucune inscription n’a été publiée à ce jour.', certitude: 'inconnu' };
}

/** Réunion à venir : un jour futur, ou aujourd'hui à une heure pas encore dépassée de plus de 3 heures. */
function pasEncorePassee(e: Reunion, aujourdhui: string) {
  if (e.date !== aujourdhui) return e.date > aujourdhui;
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':').map(Number);
  const [h, m] = e.heure.split('h').map((x) => Number(x || 0));
  return h * 60 + m + 180 > p[0] * 60 + p[1];
}
const addJours = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const frCourt = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const fr = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

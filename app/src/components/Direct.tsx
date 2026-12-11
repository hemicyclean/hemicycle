import * as WebBrowser from 'expo-web-browser';
import { titreCourt } from '@/data/titres';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { maintenantParis, useDirect, useScrutinsRecents, useStatutSeance, type EnDirect } from '@/data/direct';
import { useDetailLive } from '@/data/scrutinsLive';
import { useSeuilCensure } from '@/data/useSeuil';
import { DEROULEUR_PAGE, directPour, PAGE_DIRECTS } from '@/data/seance';
import { useData, useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';
import { BoutonVideo, go } from './items';
import { SyntheseAmendements } from './Journee';
import { Card, Dot, Grow, Icon, Kicker, Row, T1, T2, T3 } from './ui';

/** Fiche de l'amendement en discussion : sort annoncé par eLiasse, sinon « en discussion ». */
const SORTS_DIRECT: Record<string, string> = { adopté: 'adopte', rejeté: 'rejete', tombé: 'tombe', 'non soutenu': 'nonSoutenu', retiré: 'retire' };
export function lienAmendementDirect(d: EnDirect) {
  const a = d.amendement!;
  const etat = SORTS_DIRECT[(a.sort ?? '').toLowerCase()];
  const q = new URLSearchParams({ etat: etat ?? 'aExaminer', raison: etat ? '' : 'en-discussion', dossier: d.dossier ?? '', titre: d.texteLibelle });
  return `/amendement/${a.uid}?${q.toString()}`;
}

export const regarderDirect = () => WebBrowser.openBrowserAsync(PAGE_DIRECTS);

function Progression({ d, sombre }: { d: EnDirect; sombre?: boolean }) {
  const c = useTheme();
  if (!d.total) return null;
  const pct = Math.round((d.examines / d.total) * 100);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: sombre ? '#ffffff26' : c.soft, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 8, backgroundColor: '#E67E22' }} />
      </View>
      <Text style={{ fontFamily: F.ui7, fontSize: 13, color: sombre ? '#C9D1E6' : c.ink2 }}>{`${d.examines} amendement${d.examines > 1 ? 's' : ''} examiné${d.examines > 1 ? 's' : ''} sur ${d.total} · ${d.total - d.examines} restant${d.total - d.examines > 1 ? 's' : ''}`}</Text>
      <Text style={{ fontFamily: F.ui6, fontSize: 12, color: sombre ? '#9AA6C4' : c.mut }}>Amendements déposés pour la séance et encore en discussion (hors irrecevables et retirés, hors amendements de commission), selon eLiasse.</Text>
    </View>
  );
}

const ETATS: Record<string, [string, string]> = {
  'en-cours': ['En séance', '#FF5252'], suspendue: ['Séance suspendue', '#FFB74D'], programmee: ['Séance programmée', '#8FB3FF'],
  terminee: ['Séance levée', '#8C96B4'], annulee: ['Séance annulée', '#FF8A80'], aucune: ['Hémicycle', '#8C96B4'], 'non-confirmee': ['Statut non confirmé', '#FFB74D'],
};
const NOTION_PHASE: Record<string, string> = { 'Discussion générale': 'discussion-generale', 'Discussion des articles': 'discussion-articles', 'Explications de vote': 'explications-vote', 'Vote solennel': 'vote-solennel', 'Questions au Gouvernement': 'qag', 'Motion de rejet préalable': 'motion-rejet' };

/** Carte de la séance publique : statut confirmé par les sources officielles, débat en cours, vidéo. */
/** Statut de la séance en une ligne discrète (accueil) ; le détail est sur la page Séance. */
export function LigneSeance() {
  const c = useTheme();
  const st = useStatutSeance();
  const [etiquette, couleur] = ETATS[st.etat];
  const enCours = st.etat === 'en-cours' || st.etat === 'suspendue';
  const precision = enCours && st.enDiscussion?.texte ? titreCourt(st.enDiscussion.texte).titre
    : st.prochaine?.quand ? `Prochaine : ${st.prochaine.quand.charAt(0).toLowerCase() + st.prochaine.quand.slice(1)}`.replace(/ (janvier|février|mars|avril|juillet|septembre|octobre|novembre|décembre)\b/, (m) => ` ${m.trim().slice(0, m.trim() === 'février' ? 4 : 3)}.`).replace(/(\d+) heures?/, '$1 h')
    : st.detail ?? '';
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${etiquette}. ${precision}`} onPress={() => go('/direct')}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: c.soft, opacity: pressed ? 0.75 : 1 })}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: enCours ? '#C0392B' : couleur }} />
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink }}>{etiquette}</Text>
      {precision ? <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.ui6, fontSize: 13, color: c.mut }}>{precision}</Text> : <View style={{ flex: 1 }} />}
      <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.acc }}>›</Text>
    </Pressable>
  );
}

export function CarteSeance() {
  const { data } = useData();
  const direct = useDirect();
  const st = useStatutSeance();
  const blanc = '#fff';
  const [etiquette, couleur] = ETATS[st.etat];
  // eLiasse ne sert qu'à préciser le débat quand la séance est confirmée en cours.
  // Cohérence : l'amendement « appelé » d'eLiasse n'est montré que s'il porte sur le texte que le
  // dérouleur officiel indique en discussion (jamais pendant une motion de censure, par exemple).
  const normT = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const ed = st.enDiscussion;
  const coherent = !!direct.seance && (!ed?.texte || (!/motions? de censure/i.test(ed.texte) && ((ed.bibard && ed.bibard === direct.seance.texteNumero) || normT(direct.seance.texteLibelle).slice(0, 30).length > 10 && (normT(ed.texte).includes(normT(direct.seance.texteLibelle).slice(0, 30)) || normT(direct.seance.texteLibelle).includes(normT(ed.texte).slice(0, 30))))));
  const amdt = st.etat === 'en-cours' && direct.seance?.examenEnCours && coherent ? direct.seance : null;
  const bibardDossier = st.enDiscussion?.bibard ? Object.entries(data.documents ?? {}).find(([doc]) => new RegExp(`B${st.enDiscussion!.bibard}$`).test(doc))?.[1] : undefined;
  // Le dérouleur écrit les titres en capitales : on retrouve le titre officiel du texte quand c'est possible.
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const phaseNorm = st.enDiscussion?.texte ? norm(st.enDiscussion.texte) : '';
  const texteDerouleur = phaseNorm.length > 10 ? data.textes.find((t) => norm(t.titre).includes(phaseNorm) || phaseNorm.includes(norm(t.titre).replace(/^(projet|proposition) de loi /, ''))) : undefined;
  const dossier = amdt?.dossier ?? bibardDossier ?? texteDerouleur?.id;
  const aujourdhui = maintenantParis().date;
  const derniereSeance = [...data.agenda].reverse().find((e) => e.organe === 'seance' && e.date <= aujourdhui && e.videoUrl);
  const titreBrut = (st.etat === 'en-cours' || st.etat === 'suspendue') && st.enDiscussion?.texte ? texteDerouleur?.titre ?? st.enDiscussion.texte : st.titre;
  const court = (st.etat === 'en-cours' || st.etat === 'suspendue') && st.enDiscussion?.texte ? titreCourt(titreBrut) : { titre: titreBrut, etiquettes: [] as string[] };
  const titre = court.titre;
  const notionPhase = st.enDiscussion?.phase ? NOTION_PHASE[st.enDiscussion.phase] : undefined;

  return (
    <View style={{ backgroundColor: '#14213D', borderRadius: 22, padding: 20, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Dot color={couleur} />
          <Kicker color={couleur}>{etiquette}</Kicker>
        </View>
        {direct.majA ? <Text style={{ fontFamily: F.ui6, fontSize: 12, color: '#8C96B4' }}>{`Vérifié à ${direct.majA.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}</Text> : null}
      </View>

      <Text style={{ fontFamily: F.serifX, fontSize: 25, lineHeight: 29, color: blanc }}>{titre}</Text>
      {st.enDiscussion?.phase && (st.etat === 'en-cours' || st.etat === 'suspendue') ? (
        <Text style={{ fontFamily: F.ui7, fontSize: 15, color: '#FFB74D' }}>{st.enDiscussion.phase}{st.enDiscussion.ligne ? ` · ${st.enDiscussion.ligne}` : ''}</Text>
      ) : null}
      {st.detail ? <Text style={{ fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: '#C9D1E6' }}>{st.detail}</Text> : null}

      {amdt?.amendement ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Ouvrir l’amendement n° ${amdt.amendement.numero}`} disabled={!amdt.amendement.uid} onPress={() => go(lienAmendementDirect(amdt))} style={{ backgroundColor: '#ffffff14', borderRadius: 14, padding: 12, gap: 3 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, color: '#FFB74D', textTransform: 'uppercase' }}>Amendement appelé</Text>
            {amdt.amendement.uid ? <Text style={{ fontFamily: F.ui8, fontSize: 13, color: blanc }}>Le lire →</Text> : null}
          </View>
          <Text style={{ fontFamily: F.ui7, fontSize: 16, color: blanc }}>{`${amdt.amendement.article ? amdt.amendement.article + ' · ' : ''}n° ${amdt.amendement.numero}`}</Text>
          <Text style={{ fontFamily: F.ui6, fontSize: 14, color: '#C9D1E6' }}>{`${amdt.amendement.auteur}${amdt.amendement.sort ? ' · ' + amdt.amendement.sort.toLowerCase() : ''}`}</Text>
        </Pressable>
      ) : null}
      {amdt?.examen ? <SyntheseAmendements uidExamen={amdt.examen} sombre /> : amdt ? <Progression d={amdt} sombre /> : null}

      {court.etiquettes.length ? <Text style={{ fontFamily: F.ui6, fontSize: 13, color: '#8C96B4' }}>{court.etiquettes.join(' · ')}</Text> : null}
      <QuestionsCensure />
      {st.prochaine && st.etat !== 'en-cours' ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, color: '#FFB74D', textTransform: 'uppercase' }}>{`Prochaine séance${st.prochaine.quand ? ' : ' + st.prochaine.quand : ''}`}</Text>
          {[...new Set(st.prochaine.programme.slice(0, 5).map((p) => titreCourt(p).titre))].slice(0, 4).map((p) => <Text key={p} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: '#E3E7F2' }}>{`• ${p}`}</Text>)}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {st.video === 'direct' ? (
          <Pressable accessibilityRole="button" onPress={() => WebBrowser.openBrowserAsync(st.videoUrl ?? PAGE_DIRECTS)} style={bouton('#C62828')}>
            <Icon name="play" size={14} color={blanc} width={2.4} />
            <Text style={texteBouton}>Regarder en direct</Text>
          </Pressable>
        ) : st.etat === 'terminee' && derniereSeance?.videoUrl ? (
          <Pressable accessibilityRole="button" onPress={() => WebBrowser.openBrowserAsync(derniereSeance.videoUrl!)} style={bouton('#ffffff22')}>
            <Icon name="play" size={14} color={blanc} width={2.4} />
            <Text style={texteBouton}>Revoir la dernière séance</Text>
          </Pressable>
        ) : null}
        {dossier ? (
          <Pressable accessibilityRole="button" onPress={() => go(`/texte/${dossier}`)} style={bouton(blanc)}>
            <Text style={[texteBouton, { color: '#14213D' }]}>Le texte →</Text>
          </Pressable>
        ) : null}
        {notionPhase ? (
          <Pressable accessibilityRole="button" onPress={() => go(`/comprendre/${notionPhase}`)} style={bouton('#ffffff22')}>
            <Icon name="spark" size={14} color={blanc} />
            <Text style={texteBouton}>En clair</Text>
          </Pressable>
        ) : null}
      </View>
      {st.etat === 'en-cours' && st.video === 'non-signalee' ? (
        <Text style={{ fontFamily: F.ui6, fontSize: 13, color: '#C9D1E6' }}>Retransmission non signalée sur le portail vidéo pour le moment. La séance n’en est pas moins en cours.</Text>
      ) : null}
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(DEROULEUR_PAGE)}>
        <Text style={{ fontFamily: F.ui6, fontSize: 11, lineHeight: 15, color: '#8C96B4' }}>
          {`Sources : ${st.confirmations.length ? st.confirmations.join(', ') : 'agenda officiel (non confirmé)'}${st.majDerouleur ? ` · dérouleur mis à jour à ${st.majDerouleur}` : ''} · Voir le dérouleur officiel →`}
        </Text>
      </Pressable>
    </View>
  );
}
const bouton = (bg: string) => ({ flexDirection: 'row' as const, gap: 6, alignItems: 'center' as const, backgroundColor: bg, borderRadius: 20, paddingHorizontal: 15, minHeight: 40, justifyContent: 'center' as const });
const texteBouton = { fontFamily: F.ui8, fontSize: 14, color: '#fff' };

/** Examens en cours dans les commissions, avec la couleur de chaque commission. */
export function CommissionsEnDirect() {
  const c = useTheme();
  const { data, profil, suivis } = useData();
  const { commissions: brut, directs } = useDirect();
  // Les commissions de mes députés et celles que je suis passent en premier.
  const miennes = new Set([...(profil?.deputes ?? []).map((id) => data.deputes.find((d) => d.id === id)?.commission), ...suivis.organes]);
  const commissions = [...brut].sort((a, b) => Number(miennes.has(b.organe)) - Number(miennes.has(a.organe)));
  if (!commissions.length) return <Card><T2 style={{ padding: 18 }}>Aucun examen d’amendements en cours dans les commissions.</T2></Card>;
  return (
    <Card>
      {commissions.map((d, i) => {
        const o = data.organes[d.organe];
        return (
          <Row key={d.organe + d.texteNumero} last={i === commissions.length - 1} style={{ alignItems: 'flex-start' }} onPress={d.dossier ? () => go(`/texte/${d.dossier}`) : undefined} label={d.texteLibelle}>
            <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: o?.couleur ?? c.mut }} />
            <Grow gap={4}>
              <Kicker color={o?.couleur ?? c.mut}>{`${o?.court ?? o?.nom ?? 'Commission'}${miennes.has(d.organe) ? ' · suivie' : ''}`}</Kicker>
              <T1>{d.texteLibelle}</T1>
              {d.amendement ? <Pressable accessibilityRole="link" disabled={!d.amendement.uid} onPress={() => go(lienAmendementDirect(d))}><T2 style={{ color: c.acc }}>{`${d.amendement.article ? d.amendement.article + ' · ' : ''}amendement ${d.amendement.numero}${d.amendement.sort ? ' · ' + d.amendement.sort.toLowerCase() : ''} →`}</T2></Pressable> : null}
              {d.examen ? <SyntheseAmendements uidExamen={d.examen} /> : <Progression d={d} />}
              {(() => { const v = directPour(false, o?.nom ?? '', directs); return v ? <BoutonVideo etat="direct" url={v.url} /> : null; })()}
            </Grow>
          </Row>
        );
      })}
    </Card>
  );
}

export function SourceDirect() {
  return <T3>Le statut de la séance croise le dérouleur officiel de la séance, le portail vidéo et eLiasse (suivi des amendements) ; il n’est jamais déduit de la seule absence de vidéo.</T3>;
}

/** Les motions de censure du jour, expliquées en cinq questions (réponses tirées de l'ordre du jour officiel). */
/** Auteurs de chaque motion, avec leur groupe (« Mme Panot » → La France insoumise). */
export function deposantsMotions(points: string[], data: ReturnType<typeof useData>['data']) {
  return points.filter((p) => /^vote sur la motion de censure/i.test(p)).map((p) => {
    const corps = p.replace(/^vote sur la motion de censure déposée par /i, '');
    const autres = Number(corps.match(/ et (\d+) (?:autres )?députés$/i)?.[1] ?? 0);
    const noms = corps.replace(/ et \d+ (?:autres )?députés$/i, '').split(/,\s*| et /).map((x) => x.trim()).filter(Boolean);
    const deps = noms.map((n) => { const fam = n.replace(/^(M\.|Mme|Mmes|MM\.)\s*/, '').toLowerCase(); return data.deputes.find((d) => d.nom.toLowerCase().endsWith(' ' + fam)); });
    const groupes = [...new Set(deps.map((d) => data.groupes.find((g) => g.id === d?.groupe)?.nom).filter(Boolean))] as string[];
    return { noms: noms.join(', '), signataires: noms.length + autres, groupes, deps: deps.filter(Boolean) as NonNullable<(typeof deps)[number]>[] };
  });
}

export function QuestionsCensure({ date }: { date?: string }) {
  const { data } = useData();
  const seuil = useSeuilCensure();
  const nbDeputes = data.deputes.length;
  const recents = useScrutinsRecents();
  const [ouverte, setOuverte] = useState<number | null>(null);
  const auj = date ?? maintenantParis().date;
  const seances = data.agenda.filter((e) => e.organe === 'seance' && e.date === auj && e.etat !== 'annulee');
  const points = seances.flatMap((e) => (e.points?.length ? e.points : [e.objet]).map((p) => ({ p, heure: e.heure })));
  const discussion = points.find((x) => /motions? de censure/i.test(x.p) && !/^vote/i.test(x.p) && !/proposition de loi/i.test(x.p));
  if (!discussion) return null;
  const tc = titreCourt(discussion.p);
  const votes = points.filter((x) => /^vote sur la motion de censure/i.test(x.p));
  const motions = deposantsMotions(votes.map((x) => x.p), data);
  const deposants = motions.map((m) => `${m.groupes.length ? m.groupes.join(', ') : 'Groupe non identifié'} : motion de ${m.noms} (${m.signataires} signataires)`);
  // Résultats : scrutins publics du jour (page des scrutins en direct, puis données ouvertes).
  const scrutins = recents.filter((x) => x.date === auj && /motion de censure/i.test(x.objet)).sort((a, b) => a.numero - b.numero);
  const sur = tc.etiquettes.find((e) => /budget/.test(e));
  const passe = auj < maintenantParis().date;
  const quandJ = passe ? `le ${new Date(auj + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : 'aujourd’hui';
  const qr: [string, string][] = [
    ['Pourquoi ces motions ?', `${tc.etiquettes.includes('après un 49.3') ? `Le Gouvernement a engagé sa responsabilité (article 49.3)${sur ? ` sur le ${sur}` : ''} : le texte est considéré comme adopté sans vote, sauf si une motion de censure est adoptée. ` : ''}La motion de censure est le moyen pour les députés de contester le Gouvernement et de le renverser.`],
    ['Qui les a déposées ?', deposants.length ? `${deposants.map((d) => `• ${d}`).join('\n')}\nUne motion doit être signée par au moins 58 députés (un dixième de l’Assemblée).` : 'Les auteurs ne sont pas encore publiés dans l’ordre du jour officiel. Une motion doit être signée par au moins 58 députés.'],
    ['Qui soutient quoi ?', scrutins.length ? 'Seuls les votes « pour » sont comptés. Le détail par groupe est affiché dans le résultat ci-dessus ; touchez une motion pour la liste des députés.' : 'Seuls les votes « pour » sont comptés. Les positions de chaque groupe seront connues au moment du vote, par scrutin public : Hémicycle les affichera dès leur publication.'],
    [scrutins.length ? 'Quand ont-elles été votées ?' : passe ? 'Quand ont-elles été votées ?' : 'Quand seront-elles votées ?', `${passe ? 'Le vote était prévu' : 'Aujourd’hui'} ${passe ? quandJ + ', ' : ''}à l’issue de la discussion (séance de ${(votes[0] ?? discussion).heure}).`],
    ['Et si elles sont adoptées ou rejetées ?', `Adoptée par au moins ${seuil} députés : le Gouvernement doit démissionner et le texte est rejeté. Rejetée : le Gouvernement reste en place et le texte est considéré comme adopté pour cette lecture.`],
  ];
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: '#E3E7F2' }}>{`${tc.titre} examinée${/^Une/.test(tc.titre) ? '' : 's'} ${quandJ}.${tc.etiquettes.includes('après un 49.3') && sur ? ` Après le recours au 49.3 sur le ${sur}, les députés examinent ${tc.titre.toLowerCase()}.` : ''}`}</Text>
      {scrutins.length ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, color: '#FFB74D', textTransform: 'uppercase' }}>Résultat des votes</Text>
          {scrutins.map((x) => <ResultatMotion key={x.numero} numero={x.numero} objet={x.objet} pour={x.pour} resultat={x.resultat} />)}
          <Text style={{ fontFamily: F.ui6, fontSize: 12, color: '#8C96B4' }}>{`Majorité requise : ${seuil} voix (majorité absolue des ${nbDeputes} députés en exercice).`} Seuls les votes « pour » sont comptés.</Text>
        </View>
      ) : null}
      {deposants.length && !scrutins.length ? (
        <View style={{ gap: 3 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, color: '#FFB74D', textTransform: 'uppercase' }}>Déposées par</Text>
          {deposants.map((d) => <Text key={d} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: '#E3E7F2' }}>{`• ${d}`}</Text>)}
        </View>
      ) : null}
      {qr.map(([q, r], i) => (
        <Pressable key={q} accessibilityRole="button" accessibilityState={{ expanded: ouverte === i }} onPress={() => setOuverte(ouverte === i ? null : i)} style={{ backgroundColor: '#ffffff12', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#FFFFFF' }}>{`${ouverte === i ? '−' : '+'}  ${q}`}</Text>
          {ouverte === i ? <Text style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 20, color: '#C9D1E6' }}>{r}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Résultat d'une motion de censure : voix pour, issue, et d'où viennent ces voix (par groupe). */
function ResultatMotion({ numero, objet, pour, resultat }: { numero: number; objet: string; pour: number; resultat: string }) {
  const seuil = useSeuilCensure();
  const { data } = useData();
  const f = useFichier<{ groupes: { groupe: string; pour: number; membres: number }[] }>(`scrutins/${numero}.json`);
  const live = useDetailLive(numero, !f.chargement && !f.donnees);
  const det = f.donnees ?? live.detail;
  const auteur = objet.match(/par (.+?)(?: et (\d+) (?:autres )?députés)?\.?$/i);
  const groupes = (det?.groupes ?? []).filter((g) => g.pour > 0).sort((a, b) => b.pour - a.pour)
    .map((g) => `${data.groupes.find((x) => x.id === g.groupe)?.abrege ?? g.groupe} ${g.pour}`);
  const adoptee = /adopt/i.test(resultat);
  return (
    <Pressable accessibilityRole="link" onPress={() => go(`/scrutin/${numero}`)} style={{ backgroundColor: '#ffffff12', borderRadius: 12, padding: 12, gap: 4 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#FFFFFF' }}>{`Motion de ${auteur?.[1] ?? '…'}`}</Text>
      <Text style={{ fontFamily: F.serifX, fontSize: 20, color: adoptee ? '#FF8A80' : '#FFFFFF' }}>{`${pour} voix pour · ${adoptee ? 'adoptée : le Gouvernement est renversé' : 'rejetée'}`}</Text>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: '#ffffff22' }}>
        <View style={{ width: `${Math.min(100, (pour / seuil) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: adoptee ? '#FF8A80' : '#FFB74D' }} />
      </View>
      {groupes.length ? <Text style={{ fontFamily: F.ui6, fontSize: 13, color: '#C9D1E6' }}>{`Voix pour : ${groupes.join(' · ')}`}</Text> : null}
      <Text style={{ fontFamily: F.ui7, fontSize: 13, color: '#9FB3FF' }}>Qui a voté quoi →</Text>
    </Pressable>
  );
}

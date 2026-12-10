import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { BoutonEnClair } from '@/components/comprendre';
import { Portrait } from '@/components/deputes';
import { go } from '@/components/items';
import { PastilleEtat } from '@/components/ListeAmendements';
import { Card, H2, Icon, Kicker, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { ETATS_AMDT, expliquerSort, TERMINE, titreCourt, type EtatAmdt } from '@/data/activite';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';

const arr = <T,>(x: T | T[] | undefined | null): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const txt = (x: unknown) => (typeof x === 'string' ? x : '');
const ENT: Record<string, string> = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', rsquo: '’', laquo: '«', raquo: '»' };
const texte = (h: unknown) => txt(h).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
const fr = (iso?: string) => (iso ? new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const SORTS: Record<string, EtatAmdt> = { Adopté: 'adopte', Rejeté: 'rejete', Tombé: 'tombe', 'Non soutenu': 'nonSoutenu', Retiré: 'retire' };

/** Type et version du texte amendé, d'après sa référence officielle (ex. PIONANR5L17BTC2753). */
function natureTexte(ref: string) {
  const m = ref.match(/^(PRJL|PION|PNRE|PPRE|PRJO|PIOO)\w*?B(TC)?(\d+)$/);
  const TYPES: Record<string, string> = { PRJL: 'Projet de loi', PION: 'Proposition de loi', PNRE: 'Proposition de résolution', PPRE: 'Proposition de résolution' };
  const type = m ? TYPES[m[1]] ?? 'Texte de loi' : 'Texte de loi';
  if (!m) return { type, version: '' };
  return { type, version: m[2] ? `texte adopté par la commission, n° ${m[3]}` : `texte n° ${m[3]} (version déposée${/PRJL/.test(m[1]) ? ' par le Gouvernement' : ''} ou transmise)` };
}
/** « après l'article 3, insérer l'article suivant: » → « Nouvel article, inséré après l'article 3 ». */
function articleLisible(a: string) {
  const x = a.replace(/\s*:\s*$/, '').trim();
  const apres = x.match(/^(apr[eè]s|avant) (l'article|l’article|le titre|le chapitre) ([^,]+),? ins[eé]rer/i);
  if (apres) return `Nouvel article, à insérer ${apres[1].toLowerCase()} ${apres[2].replace("'", '’')} ${apres[3]}`;
  return x.charAt(0).toUpperCase() + x.slice(1);
}

interface Officiel {
  numero: string; organe: string; doc: string; auteur: string; auteurType: string; cosignataires: string[]; libelle: string;
  article: string; dispositif: string; expose: string; depot: string; publication: string; dateSort: string; sort: string; etatOfficiel: string; sousEtat: string; parent: string;
}

/** Fiche d'un amendement : objectif, auteur, texte visé, dispositif, exposé, sort expliqué, cheminement. */
export default function FicheAmendement() {
  const c = useTheme();
  const p = useLocalSearchParams<{ uid: string; etat?: string; raison?: string; date?: string; heure?: string; detail?: string; dossier?: string; titre?: string; organe?: string; auteurTexte?: string }>();
  const { data } = useData();
  const [o, setO] = useState<Officiel | null>(null);
  const [erreur, setErreur] = useState(false);
  const url = `https://www.assemblee-nationale.fr/dyn/17/amendements/${p.uid}`;

  useEffect(() => {
    let vivant = true;
    fetch(`https://www.assemblee-nationale.fr/dyn/opendata/${p.uid}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((a) => {
      if (!vivant) return;
      const cy = a.cycleDeVie ?? {}; const et = cy.etatDesTraitements ?? {}; const div = a.pointeurFragmentTexte?.division ?? {};
      setO({
        numero: txt(a.identification?.numeroLong), organe: txt(a.identification?.prefixeOrganeExamen), doc: txt(a.texteLegislatifRef),
        auteur: txt(a.signataires?.auteur?.acteurRef), auteurType: txt(a.signataires?.auteur?.typeAuteur), cosignataires: arr(a.signataires?.cosignataires?.acteurRef).map(txt).filter(Boolean),
        libelle: texte(a.signataires?.libelle), article: txt(div.articleDesignation) || txt(div.titre), dispositif: texte(a.corps?.contenuAuteur?.dispositif), expose: texte(a.corps?.contenuAuteur?.exposeSommaire),
        depot: txt(cy.dateDepot), publication: txt(cy.datePublication), dateSort: txt(cy.dateSort), sort: txt(cy.sort), etatOfficiel: txt(et.etat?.libelle), sousEtat: txt(et.sousEtat?.libelle), parent: txt(a.amendementParentRef),
      });
    }).catch(() => vivant && setErreur(true));
    return () => { vivant = false; };
  }, [p.uid]);

  // Sort : officiel s'il est publié, sinon celui déduit par Hémicycle de l'avancement de la lecture.
  const etat: EtatAmdt = (o?.sort && SORTS[o.sort]) || (p.etat as EtatAmdt) || 'nonConfirme';
  const raison = o?.sort === 'Tombé' ? 'tombe' : o?.sort === 'Non soutenu' ? 'non-soutenu' : o?.sort === 'Retiré' ? 'retire-auteur' : o?.sort ? '' : (p.raison ?? '');
  const explication = expliquerSort(etat, raison, o?.dateSort || p.date, p.heure, p.detail || o?.sousEtat);
  const dossier = p.dossier ?? '';
  const t = data.textes.find((x) => x.id === dossier);
  const auteur = o ? data.deputes.find((d) => d.id === o.auteur) : undefined;
  const cosignataires = (o?.cosignataires ?? []).map((id) => data.deputes.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
  const seance = /PO838901/.test(p.uid);
  const titreTexte = t?.titre ?? p.titre ?? '';
  const nature = natureTexte(o?.doc ?? '');
  const nomOrgane = p.organe ? data.organes[p.organe]?.nom : '';
  const termine = TERMINE.includes(etat);
  const etapes: [string, string, boolean][] = [
    ['Dépôt', o?.depot ? fr(o.depot) : '', true],
    ['Publication', o?.publication ? fr(o.publication) : '', !!o?.publication],
    [termine ? (o?.sort ? `Décision : ${ETATS_AMDT[etat][1].toLowerCase()}` : ETATS_AMDT[etat][1]) : etat === 'aExaminer' ? 'Examen annoncé' : 'Examen', o?.dateSort ? fr(o.dateSort) : p.date ? fr(p.date) : etat === 'depose' ? 'pas encore programmé' : '', termine || etat === 'aExaminer'],
  ];

  return (
    <Screen back>
      <Section gap={8}>
        <Kicker>{`Amendement n° ${o?.numero ?? '…'} · ${seance ? 'séance publique' : 'commission'}${o?.parent ? ' · sous-amendement' : ''}`}</Kicker>
        <Title size={24}>{o ? titreCourt(o.expose, 160) || `Amendement n° ${o.numero}` : 'Chargement…'}</Title>
        <PastilleEtat etat={etat} libelle={raison === 'en-discussion' ? 'En cours d’examen' : undefined} />
      </Section>

      <Card style={{ padding: 16, gap: 8, borderLeftWidth: 5, borderLeftColor: ETATS_AMDT[etat][2] }}>
        <Kicker color={ETATS_AMDT[etat][2]}>Que lui est-il arrivé ?</Kicker>
        <T1 style={{ fontSize: 16, lineHeight: 23 }}>{explication}</T1>
        {o?.sort ? <T3>Sort officiel publié par l’Assemblée.</T3> : <T3>Aucun sort officiel publié : situation établie par Hémicycle à partir du parcours officiel du texte.</T3>}
      </Card>

      <Section>
        <H2>Son cheminement</H2>
        <Card style={{ padding: 14 }}>
          {etapes.map(([titre, date, fait], i) => (
            <View key={titre} style={{ flexDirection: 'row', gap: 12, minHeight: 46 }}>
              <View style={{ alignItems: 'center', width: 20 }}>
                <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: fait ? (i === 2 ? ETATS_AMDT[etat][2] : c.ok) : c.mut, borderStyle: fait ? 'solid' : 'dashed', backgroundColor: fait ? (i === 2 ? ETATS_AMDT[etat][2] : c.ok) : 'transparent' }} />
                {i < etapes.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: c.line, marginVertical: 2 }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: 10 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{titre}</Text>
                {date ? <T3>{date}</T3> : null}
              </View>
            </View>
          ))}
        </Card>
      </Section>

      <Section>
        <H2>Son objectif</H2>
        {o?.expose ? <T2 style={{ fontSize: 15, lineHeight: 22, color: c.ink }}>{o.expose}</T2> : erreur ? <T2>Exposé indisponible pour le moment.</T2> : <ActivityIndicator />}
        <T3>Exposé sommaire rédigé par l’auteur. Un résumé en langage courant et les conséquences concrètes seront rédigés automatiquement dès l’activation des décryptages.</T3>
      </Section>

      <Section>
        <H2>Le texte visé</H2>
        <Card style={{ padding: 14, gap: 8 }}>
          <Kicker>{nature.type}</Kicker>
          {titreTexte ? (
            <Pressable accessibilityRole="link" onPress={() => (t ? go(`/texte/${t.id}`) : WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/dossiers/${dossier}`))}>
              <T1 style={{ fontSize: 16, color: c.acc }}>{`${titreTexte} →`}</T1>
            </Pressable>
          ) : <T1 style={{ fontSize: 15 }}>Texte de rattachement non identifié</T1>}
          {(() => { const a = data.deputes.find((x) => x.id === p.auteurTexte); const g = a ? data.groupes.find((x) => x.id === a.groupe) : undefined;
            return a ? <Pressable onPress={() => go(`/depute/${a.id}`)}><T3 color={c.acc}>{`Texte déposé par ${a.nom}${g ? ` (${g.nom})` : ''} →`}</T3></Pressable> : null; })()}
          {[
            ['Version amendée', nature.version],
            ['Endroit visé', o?.article ? articleLisible(o.article) : ''],
            ['Examiné', seance ? 'en séance publique (dans l’hémicycle)' : `en commission${nomOrgane ? ` : ${nomOrgane}` : ''}`],
          ].filter(([, v]) => v).map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.mut, width: 112 }}>{k}</Text>
              <Text style={{ flex: 1, fontFamily: F.ui, fontSize: 13, color: c.ink }}>{v}</Text>
            </View>
          ))}
          {!t && titreTexte ? <T3>Fiche officielle du dossier sur assemblee-nationale.fr (texte absent de l’actualité récente d’Hémicycle).</T3> : null}
        </Card>
      </Section>

      <Section>
        <H2>Ce qu’il propose de modifier</H2>
        {o?.dispositif ? <Card style={{ padding: 14 }}><T2 style={{ fontSize: 14, lineHeight: 21, color: c.ink }}>{o.dispositif}</T2></Card> : erreur ? <T2>Dispositif indisponible pour le moment.</T2> : <ActivityIndicator />}
        <View style={{ flexDirection: 'row', gap: 8 }}><BoutonEnClair cle="amendement" /></View>
      </Section>

      <Section>
        <H2>Auteur et cosignataires</H2>
        {auteur ? (
          <Pressable onPress={() => go(`/depute/${auteur.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Portrait d={auteur} size={36} /><T1 style={{ color: c.acc }}>{auteur.nom}</T1>
          </Pressable>
        ) : <T2>{o?.libelle || o?.auteurType || '…'}</T2>}
        {o?.libelle ? <T3>{o.libelle}</T3> : null}
        {cosignataires.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {cosignataires.map((d) => <Pressable key={d.id} onPress={() => go(`/depute/${d.id}`)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}><Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.acc }}>{d.nom}</Text></Pressable>)}
          </View>
        ) : null}
      </Section>

      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="doc" size={18} color={c.acc} /><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Amendement officiel sur assemblee-nationale.fr</Text>
      </Pressable>
      {o ? <T3>{`État officiel : ${o.etatOfficiel || 'non indiqué'}${o.sousEtat ? ` (${o.sousEtat})` : ''}${o.sort ? ` · sort : ${o.sort}` : ''}.`}</T3> : null}
      <T3>Source : Assemblée nationale, données officielles de l’amendement, consultées en direct.</T3>
    </Screen>
  );
}

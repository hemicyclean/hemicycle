import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { abonnements, lienGoogle, lienIcs, lienOutlook } from '@/data/calendrier';
import { SIGNALER, useExplication, type Explication } from '@/data/explications';
import { notionsDans, type Notion } from '@/data/glossaire';
import { useData } from '@/data/store';
import type { Reunion } from '@/data/types';
import { F, useTheme } from '@/theme';
import { go } from './items';
import { Card, Chip, Icon, Kicker, T1, T2, T3 } from './ui';

/** Petit bouton « En clair » qui mène à l'explication. */
export function BoutonEnClair({ cle, ia, libelle = 'En clair' }: { cle?: string; ia?: string; libelle?: string }) {
  const c = useTheme();
  const cible = cle ? `/comprendre/${cle}${ia ? `?ia=${encodeURIComponent(ia)}` : ''}` : `/comprendre/ia?ia=${encodeURIComponent(ia ?? '')}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={libelle} onPress={() => go(cible)} hitSlop={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, backgroundColor: c.acc + '18' }}>
      <Icon name="spark" size={13} color={c.acc} />
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>{libelle}</Text>
    </Pressable>
  );
}

/**
 * Encadré « En clair » : l'explication propre à l'élément (IA, si disponible),
 * sinon l'explication de la procédure repérée dans l'intitulé officiel.
 */
export function EnClair({ texte, ia, titre = 'En clair', notions: imposees }: { texte: string; ia?: string; titre?: string; notions?: Notion[] }) {
  const c = useTheme();
  const { explication } = useExplication(ia ?? null);
  const notions = imposees ?? notionsDans(texte);
  if (!explication && !notions.length) return null;
  return (
    <Card style={{ padding: 16, gap: 10, borderColor: c.acc + '55' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="spark" size={15} color={c.acc} />
        <Kicker color={c.acc}>{titre}</Kicker>
      </View>
      {explication ? <T1 style={{ fontSize: 16, lineHeight: 23 }}>{explication.express}</T1> : <T1 style={{ fontSize: 16, lineHeight: 23 }}>{notions[0].express}</T1>}
      {explication ? <MentionIA e={explication} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {explication ? <BoutonEnClair ia={ia} libelle="Explication complète" /> : null}
        {notions.map((n) => <BoutonEnClair key={n.cle} cle={n.cle} ia={explication ? undefined : ia} libelle={n.titre.replace(/^(La |Le |L’|Les )/, '')} />)}
      </View>
    </Card>
  );
}

export function MentionIA({ e }: { e: Explication }) {
  const c = useTheme();
  return (
    <T3 color={c.mut}>{`Rédigé automatiquement à partir des données officielles, le ${new Date(e.genereLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}${e.aRelire ? ' · sujet sensible : relecture recommandée' : ''}.`}</T3>
  );
}

/** Rendu complet d'une explication générée. */
export function ExplicationComplete({ e, contexte }: { e: Explication; contexte: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 14 }}>
      {e.sections.map((s) => (
        <View key={s.titre} style={{ gap: 6 }}>
          <Text style={{ fontFamily: F.serif, fontSize: 21, lineHeight: 25, color: c.ink }}>{s.titre}</Text>
          <T2 style={{ fontSize: 16, lineHeight: 23, color: c.ink }}>{s.texte}</T2>
        </View>
      ))}
      {e.incertitudes?.length ? (
        <Card style={{ padding: 14, gap: 6, borderColor: '#E67E22' }}>
          <Kicker color="#B9770E">Ce qui n’est pas établi</Kicker>
          {e.incertitudes.map((i) => <T2 key={i}>{`• ${i}`}</T2>)}
        </Card>
      ) : null}
      <MentionIA e={e} />
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(SIGNALER(e.titre, contexte))}>
        <Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc }}>Signaler une information inexacte ou incertaine →</Text>
      </Pressable>
    </View>
  );
}

export function SourcesNotion({ n }: { n: Notion }) {
  const c = useTheme();
  return (
    <Card>
      {n.sources.map((s, i) => (
        <Pressable key={s.url} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(s.url)}
          style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderBottomWidth: i === n.sources.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
          <Icon name="doc" size={18} color={c.acc} />
          <Text style={{ flex: 1, fontFamily: F.ui7, fontSize: 14, color: c.acc }}>{s.titre}</Text>
        </Pressable>
      ))}
    </Card>
  );
}

/** Bouton « Ajouter à mon agenda » : Google, Outlook, Apple/ICS. */
export function AjouterAgenda({ e }: { e: Reunion }) {
  const c = useTheme();
  const { data } = useData();
  const [ouvert, setOuvert] = useState(false);
  const nom = e.organe === 'seance' ? 'Séance publique' : data.organes[e.organe]?.court ?? data.organes[e.organe]?.nom ?? 'Assemblée nationale';
  const flux = e.organe;
  const ab = abonnements(flux, e.organe === 'seance' ? 'Séances publiques' : data.organes[e.organe]?.nom ?? nom);
  const ouvrir = (u: string) => { setOuvert(false); (u.startsWith('webcal:') ? Linking.openURL(u) : WebBrowser.openBrowserAsync(u)).catch(() => Linking.openURL(u)); };
  const options: [string, string, string][] = [
    ['Google Agenda', 'Ajoute cet événement, avec ses horaires', lienGoogle(e, nom)],
    ['Outlook (compte personnel)', 'outlook.com, hotmail, live', lienOutlook(e, nom, false)],
    ['Outlook (compte professionnel)', 'Microsoft 365', lienOutlook(e, nom, true)],
    ['Apple Calendrier ou autre agenda', 'Fichier .ics avec rappel', lienIcs(e)],
  ];
  const abos: [string, string][] = [['Apple Calendrier', ab.apple], ['Google Agenda', ab.google], ['Outlook personnel', ab.outlook], ['Outlook professionnel', ab.outlookPro]];
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOuvert(true)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <Icon name="cal" size={16} color={c.ink} />
        <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>Ajouter à mon agenda</Text>
      </Pressable>
      <Modal visible={ouvert} transparent animationType="slide" onRequestClose={() => setOuvert(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setOuvert(false)} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '80%' }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 12, paddingBottom: 36 }}>
            <T1 style={{ fontSize: 18 }}>Ajouter à mon agenda</T1>
            <Card>
              {options.map(([t, d, u], i) => (
                <Pressable key={t} accessibilityRole="link" onPress={() => ouvrir(u)} style={{ padding: 14, gap: 2, borderBottomWidth: i === options.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{t}</Text>
                  <T3>{d}</T3>
                </Pressable>
              ))}
            </Card>
            <Kicker>{`S’abonner à tout l’agenda : ${e.organe === 'seance' ? 'séances publiques' : nom}`}</Kicker>
            <T3>L’abonnement se met à jour tout seul : nouvelles réunions, changements d’horaire et annulations apparaissent dans votre agenda.</T3>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {abos.map(([t, u]) => <Chip key={t} onPress={() => ouvrir(u)}>{t}</Chip>)}
            </View>
            <T3>Rappel inclus : une heure avant une séance, deux heures avant une commission (fichier .ics et abonnements).</T3>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

/** S'abonner au flux d'un organe (séance ou commission) dans son agenda. */
export function AbonnementFlux({ flux, nom }: { flux: string; nom: string }) {
  const c = useTheme();
  const [ouvert, setOuvert] = useState(false);
  const ab = abonnements(flux, nom);
  const ouvrir = (u: string) => { setOuvert(false); (u.startsWith('webcal:') ? Linking.openURL(u) : WebBrowser.openBrowserAsync(u)).catch(() => Linking.openURL(u)); };
  const choix: [string, string][] = [['Apple Calendrier (iPhone, Mac)', ab.apple], ['Google Agenda', ab.google], ['Outlook (compte personnel)', ab.outlook], ['Outlook (compte professionnel)', ab.outlookPro]];
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOuvert(true)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        <Icon name="cal" size={16} color={c.ink} />
        <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{`S’abonner : ${nom}`}</Text>
      </Pressable>
      <Modal visible={ouvert} transparent animationType="slide" onRequestClose={() => setOuvert(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setOuvert(false)} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, gap: 12, paddingBottom: 40 }}>
          <T1 style={{ fontSize: 18 }}>{`Agenda « ${nom} » dans votre calendrier`}</T1>
          <T2>Toutes les réunions apparaîtront dans votre agenda et se mettront à jour automatiquement, y compris les changements d’horaire et les annulations.</T2>
          <Card>
            {choix.map(([t, u], i) => (
              <Pressable key={t} accessibilityRole="link" onPress={() => ouvrir(u)} style={{ padding: 14, borderBottomWidth: i === choix.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{t}</Text>
              </Pressable>
            ))}
          </Card>
          <T3>{`Adresse du flux, pour un autre agenda : ${ab.https}`}</T3>
        </View>
      </Modal>
    </>
  );
}

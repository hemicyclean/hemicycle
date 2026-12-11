/**
 * Une motion de censure : texte et lecture, engagement de responsabilité auquel elle répond,
 * déposants, dates, statut, résultat et conséquences. Chaque donnée indique si elle est
 * officielle ou seulement annoncée ; ce qui n'est pas publié est dit comme tel.
 */
import { useSeuilCensure } from '@/data/useSeuil';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { PastilleMotion } from '@/components/Actu';
import { Empty, go } from '@/components/items';
import { Card, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { jourEnClair, STATUTS_MOTION } from '@/data/dossiersActu';
import { useDossiersActu } from '@/data/useDossiersActu';
import { useData } from '@/data/store';
import { F, useTheme } from '@/theme';

export default function FicheMotion() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tous } = useDossiersActu();
  const seuil = useSeuilCensure();
  const nbDeputes = useData().data.deputes.length;
  const auj = maintenantParis().date;
  const cle = decodeURIComponent(String(id));
  const d = tous.find((x) => x.recours.some((r) => r.motions.some((m) => m.id === cle)));
  const r = d?.recours.find((x) => x.motions.some((m) => m.id === cle));
  const m = r?.motions.find((x) => x.id === cle);
  if (!d || !r || !m) return <Screen back><Empty>Cette motion n’est plus dans l’actualité. Retrouvez-la dans le dossier du texte.</Empty></Screen>;
  const jour = (iso: string) => jourEnClair(iso, auj, true).replace(/^./, (x) => x.toUpperCase());
  const lignes: [string, string, (() => void)?][] = [
    ['Texte concerné', `${d.nom}${r.lecture ? ` · ${r.lecture}` : ''}`, d.texteId ? () => go(`/texte/${d.texteId}`) : undefined],
    ['Engagement de responsabilité', `${r.rang === 1 ? '1er' : `${r.rang}e`} recours au 49.3${r.objet ? ` sur ${r.objet}` : ''}${r.engagement ? ` · ${jourEnClair(r.engagement.date, auj, true)}${r.engagement.moment ? ` ${r.engagement.moment}` : ''}${r.engagement.source === 'annonce' ? ' (annoncé en séance, acte officiel pas encore publié)' : ''}` : ' · date pas encore publiée'}`, () => go(d.lien)],
    ['Déposants', m.auteurs ? `${m.auteurs}${m.groupes?.length ? ` (${m.groupes.join(', ')})` : ''}${m.signataires ? ` · ${m.signataires} signataires` : ''}` : 'Pas encore publiés dans l’ordre du jour officiel.'],
    ['Dépôt', m.depot ? `${jour(m.depot)}${m.depotHeure ? ` à ${m.depotHeure.replace('h00', ' h')}` : ''} (officiel)` : m.statut === 'annoncee' ? 'Annoncée en séance ; dépôt officiel pas encore publié.' : 'Date pas encore publiée.', m.document ? () => WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/textes/${m.document}_motion-censure`) : undefined],
    ['Examen', m.examen ? `${jour(m.examen.date)}${m.examen.heure ? `, séance de ${m.examen.heure.replace('h00', ' h')}` : ''} · ${m.examen.confirme ? 'inscrit à l’ordre du jour officiel' : 'annoncé par l’Assemblée, pas encore inscrit à l’ordre du jour officiel'}` : 'Pas encore programmé.'],
    ['Seuil', `${seuil} voix « pour » : majorité absolue des ${nbDeputes} députés en exercice (sièges vacants exclus). Seuls les votes favorables à la motion sont comptés.`],
    ['Résultat', m.scrutin ? `${m.scrutin.adoptee ? 'Adoptée' : 'Rejetée'} : ${m.scrutin.pour} voix pour, ${m.scrutin.adoptee ? 'au moins' : 'moins que'} les ${seuil} nécessaires` : 'Le vote n’a pas encore eu lieu.', m.scrutin ? () => go(`/scrutin/${m.scrutin!.numero}`) : undefined],
  ];
  const consequences = m.statut === 'adoptee' ? 'La motion est adoptée : le Premier ministre doit remettre la démission du Gouvernement, et le texte (ou la partie) sur lequel il avait engagé sa responsabilité est rejeté.'
    : m.statut === 'rejetee' ? `La motion est rejetée : le Gouvernement reste en place${r.motions.every((x) => x.statut === 'rejetee') ? `, et ${r.objet ? `${r.objet} du texte est considérée comme adoptée` : 'le texte est considéré comme adopté'}${r.lecture ? ` en ${r.lecture}` : ''}` : ''}.`
    : `Si elle obtient au moins ${seuil} voix (majorité absolue des membres de l’Assemblée), le Gouvernement doit démissionner et le texte est rejeté. Sinon, le Gouvernement reste en place et le texte est considéré comme adopté. Seuls les votes « pour » sont comptés.`;
  return (
    <Screen back>
      <Section gap={8}>
        <Kicker>{d.nom}</Kicker>
        <Title size={24}>{m.auteurs ? `Motion de censure de ${m.auteurs}` : `Motion de censure n° ${m.rang}`}</Title>
        <PastilleMotion statut={m.statut} />
        <T3>{STATUTS_MOTION[m.statut].explication}</T3>
      </Section>
      <Card style={{ paddingHorizontal: 16 }}>
        {lignes.map(([l, v, ouvrir], k) => (
          <Pressable key={l} disabled={!ouvrir} accessibilityRole={ouvrir ? 'link' : undefined} onPress={ouvrir} style={{ paddingVertical: 12, gap: 3, borderBottomWidth: k === lignes.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.6, color: c.mut }}>{l.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ flex: 1, fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: c.ink }}>{v}</Text>
              {ouvrir ? <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.acc }}>›</Text> : null}
            </View>
          </Pressable>
        ))}
      </Card>
      <Section gap={6}>
        <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.ink }}>Conséquences</Text>
        <T2>{consequences}</T2>
      </Section>
      {r.url ? <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(r.url!)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Annonce officielle du dépôt (Assemblée nationale) →</Text></Pressable> : null}
      {m.document ? <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(`https://www.assemblee-nationale.fr/dyn/17/textes/${m.document}_motion-censure`)}><Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Lire le texte de la motion →</Text></Pressable> : null}
      <T3>Sources : actualités de la séance publique, actes du dossier législatif, ordre du jour et dérouleur de la séance, scrutins publics (Assemblée nationale).</T3>
    </Screen>
  );
}

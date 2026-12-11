import { Text, View } from 'react-native';
import { useSeuilCensure } from '@/data/useSeuil';
import { F, lisible, useTheme } from '@/theme';

/** Schémas pédagogiques des procédures (dessinés, sans données). */

function Boite({ titre, texte, couleur, fond }: { titre: string; texte?: string; couleur?: string; fond?: string }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: 12, borderWidth: 1.5, borderColor: couleur ?? c.line, backgroundColor: fond ?? c.card, padding: 10, gap: 3 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: couleur ? lisible(couleur, c, c.card) : c.ink }}>{titre}</Text>
      {texte ? <Text style={{ fontFamily: F.ui6, fontSize: 12, lineHeight: 16, color: c.ink2 }}>{texte}</Text> : null}
    </View>
  );
}
const Fleche = ({ libelle }: { libelle?: string }) => {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 2 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.mut, lineHeight: 20 }}>↓</Text>
      {libelle ? <Text style={{ fontFamily: F.ui7, fontSize: 11, color: c.mut }}>{libelle}</Text> : null}
    </View>
  );
};
const Points = ({ n, couleur }: { n: number; couleur: string }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
    {Array.from({ length: n }, (_, i) => <View key={i} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: couleur }} />)}
  </View>
);

export function SchemaCMP() {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, alignItems: 'center', gap: 6, padding: 10, borderRadius: 12, backgroundColor: c.card, borderWidth: 1, borderColor: c.line }}>
          <Points n={7} couleur="#1F3A93" />
          <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink }}>7 députés</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', gap: 6, padding: 10, borderRadius: 12, backgroundColor: c.card, borderWidth: 1, borderColor: c.line }}>
          <Points n={7} couleur="#C0392B" />
          <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink }}>7 sénateurs</Text>
        </View>
      </View>
      <Fleche libelle="cherchent un texte commun sur les points en désaccord" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Boite titre="Accord" texte="Le texte commun est soumis au vote des deux assemblées." couleur="#1E8449" />
          <Fleche />
          <Boite titre="Adoption définitive" texte="Si les deux assemblées l’adoptent." />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Boite titre="Désaccord" texte="Nouvelle lecture dans chaque assemblée." couleur="#C0392B" />
          <Fleche />
          <Boite titre="Dernier mot à l’Assemblée" texte="Le Gouvernement peut lui demander de statuer définitivement." />
        </View>
      </View>
    </View>
  );
}

export function Schema493() {
  const seuil = useSeuilCensure();
  return (
    <View style={{ gap: 4 }}>
      <Boite titre="Conseil des ministres" texte="Il autorise le Premier ministre à engager la responsabilité du Gouvernement." />
      <Fleche />
      <Boite titre="49.3 engagé à l’Assemblée" texte="Le débat s’arrête. Le texte sera considéré comme adopté…" couleur="#1F3A93" />
      <Fleche libelle="dans les 24 heures" />
      <Boite titre="… sauf si une motion de censure est déposée" texte="Signée par au moins 58 députés (un dixième)." />
      <Fleche libelle="vote au plus tôt 48 heures après" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boite titre="Motion rejetée" texte={`Moins de ${seuil} voix : le texte est adopté à cette lecture, le Gouvernement reste.`} couleur="#1E8449" />
        <Boite titre="Motion adoptée" texte={`${seuil} voix ou plus : le texte est rejeté et le Gouvernement doit démissionner.`} couleur="#C0392B" />
      </View>
    </View>
  );
}

export function SchemaNavette() {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boite titre="Assemblée nationale" texte="Commission puis séance" couleur="#1F3A93" />
        <Boite titre="Sénat" texte="Commission puis séance" couleur="#C0392B" />
      </View>
      <Fleche libelle="allers-retours tant que les deux versions diffèrent" />
      <Boite titre="Commission mixte paritaire" texte="Après 2 lectures (ou 1 en procédure accélérée)." />
      <Fleche />
      <Boite titre="Adoption définitive" texte="Puis éventuel Conseil constitutionnel, promulgation et décrets d’application." couleur="#1E8449" />
    </View>
  );
}

export function SchemaCensure() {
  const seuil = useSeuilCensure();
  return (
    <View style={{ gap: 4 }}>
      <Boite titre="Dépôt de la motion" texte="Au moins 58 députés la signent." />
      <Fleche libelle="48 heures au moins" />
      <Boite titre="Vote" texte="Seuls les votes pour sont comptés." couleur="#1F3A93" />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <Boite titre={`Moins de ${seuil} voix`} texte="Rejetée : le Gouvernement reste en place." couleur="#1E8449" />
        <Boite titre={`${seuil} voix ou plus`} texte="Adoptée : le Gouvernement doit démissionner." couleur="#C0392B" />
      </View>
    </View>
  );
}

export const SCHEMAS: Record<string, () => React.JSX.Element> = {
  cmp: SchemaCMP, 'bureau-cmp': SchemaCMP, '49-3': Schema493, navette: SchemaNavette, lecture: SchemaNavette, 'motion-censure': SchemaCensure, 'procedure-acceleree': SchemaNavette,
};

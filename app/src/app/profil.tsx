import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChampRecherche, DeputeRow, useRechercheDeputes } from '@/components/deputes';
import { go } from '@/components/items';
import { Button, Card, H2, Icon, Kicker, Screen, Section, T2, T3, Title } from '@/components/ui';
import { useData, type TypeProfil } from '@/data/store';
import { F, useTheme } from '@/theme';

const CHOIX: { type: TypeProfil; titre: string; texte: string; icone: string }[] = [
  { type: 'citoyen', titre: 'Citoyen', texte: 'Je suis l’actualité de l’Assemblée, les textes et les députés qui m’intéressent.', icone: 'home' },
  { type: 'collaborateur', titre: 'Collaborateur parlementaire', texte: 'Je travaille pour un ou plusieurs députés : leur agenda, leurs commissions, leurs votes.', icone: 'doc' },
  { type: 'depute', titre: 'Député', texte: 'Mon tableau de bord : mon agenda, ma commission, mes votes, mes textes.', icone: 'shield' },
];

export default function ProfilEcran() {
  const c = useTheme();
  const { data, profil, enregistrerProfil } = useData();
  const [type, setType] = useState<TypeProfil | null>(profil?.type ?? null);
  const [choisis, setChoisis] = useState<string[]>(profil?.deputes ?? []);
  const [q, setQ] = useState('');
  const resultats = useRechercheDeputes(q);
  useEffect(() => { if (profil) { setType(profil.type); setChoisis(profil.deputes); } }, [profil]);

  const unSeul = type === 'depute';
  const basculer = (id: string) => setChoisis((l) => (unSeul ? [id] : l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const besoinDepute = type === 'collaborateur' || type === 'depute';
  const pret = type && (!besoinDepute || choisis.length > 0);
  const enregistrer = () => {
    if (!type) return;
    enregistrerProfil({ type, deputes: besoinDepute ? choisis : [] });
    go('/');
  };

  return (
    <Screen back entete={besoinDepute ? <ChampRecherche value={q} onChange={setQ} placeholder={unSeul ? 'Rechercher votre nom' : 'Rechercher un député : nom, département, groupe'} /> : undefined}>
      <Section gap={4}>
        <Kicker>Mon profil</Kicker>
        <Title>Qui êtes-vous ?</Title>
        <T2>Aucun code ni compte : toutes les informations de l’appli sont publiques. Votre choix reste sur ce téléphone et adapte l’accueil.</T2>
      </Section>

      {q && besoinDepute ? null : <View style={{ gap: 10 }}>
        {CHOIX.map((x) => {
          const on = type === x.type;
          return (
            <Pressable key={x.type} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { setType(x.type); if (x.type === 'depute') setChoisis((l) => l.slice(0, 1)); }}
              style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16, borderRadius: 18, borderWidth: 2, borderColor: on ? c.acc : c.line, backgroundColor: c.card }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? c.acc : c.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={x.icone} size={21} color={on ? '#fff' : c.ink2} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 17, color: c.ink }}>{x.titre}</Text>
                <Text style={{ fontFamily: F.ui, fontSize: 14, color: c.ink2, lineHeight: 19 }}>{x.texte}</Text>
              </View>
              {on ? <Icon name="check" color={c.acc} width={2.6} /> : null}
            </Pressable>
          );
        })}
      </View>}

      {besoinDepute ? (
        <Section>
          <H2>{unSeul ? 'Quel député êtes-vous ?' : 'Pour quel(s) député(s) travaillez-vous ?'}</H2>
          {choisis.length ? (
            <Card>
              {choisis.map((id, i) => {
                const d = data.deputes.find((x) => x.id === id);
                return d ? <DeputeRow key={id} d={d} last={i === choisis.length - 1} onPress={() => basculer(id)} right={<Text style={{ fontFamily: F.ui7, color: c.live, fontSize: 14 }}>Retirer</Text>} /> : null;
              })}
            </Card>
          ) : null}
          {resultats.length ? (
            <Card>
              {resultats.filter((d) => !choisis.includes(d.id)).map((d, i, a) => (
                <DeputeRow key={d.id} d={d} last={i === a.length - 1} onPress={() => { basculer(d.id); setQ(''); }} right={<Text style={{ fontFamily: F.ui8, color: c.acc, fontSize: 14 }}>Choisir</Text>} />
              ))}
            </Card>
          ) : q ? <T3>Aucun député ne correspond.</T3> : null}
          <T3>{unSeul ? 'Votre fiche, votre commission et vos votes seront mis en avant.' : 'Leurs agendas, leurs commissions et leurs votes seront suivis automatiquement.'}</T3>
        </Section>
      ) : null}

      {pret ? <Button onPress={enregistrer} icon="check">Enregistrer mon profil</Button> : null}
      {profil ? <Button ghost onPress={() => { enregistrerProfil(null); setType(null); setChoisis([]); }}>Effacer mon profil</Button> : null}
      <Button ghost small icon="user" onPress={() => go('/deputes')}>Annuaire des députés</Button>
    </Screen>
  );
}

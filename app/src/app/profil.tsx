import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChampRecherche, DeputeRow, useRechercheDeputes } from '@/components/deputes';
import { go } from '@/components/items';
import { SLOGAN } from '@/components/Ouverture';
import { Button, Card, H2, Icon, Kicker, Logo, Screen, Section, T2, T3, Title } from '@/components/ui';
import { useData, type TypeProfil } from '@/data/store';
import { F, useTheme } from '@/theme';

const CHOIX: { type: TypeProfil; titre: string; texte: string; icone: string }[] = [
  { type: 'citoyen', titre: 'Citoyen', texte: 'Je suis l’actualité de l’Assemblée, les textes et les députés qui m’intéressent.', icone: 'home' },
  { type: 'collaborateur', titre: 'Collaborateur parlementaire', texte: 'Je travaille pour un ou plusieurs députés : leur agenda, leurs commissions, leurs votes.', icone: 'doc' },
  { type: 'depute', titre: 'Député', texte: 'Mon tableau de bord : mon agenda, ma commission, mes votes, mes textes.', icone: 'shield' },
];

export default function ProfilEcran() {
  const c = useTheme();
  const { data, profil, enregistrerProfil, profilsEnregistres, changerProfil } = useData();
  const { accueil } = useLocalSearchParams<{ accueil?: string }>();
  const premiere = accueil === '1' || !profil;
  const autres = profilsEnregistres.filter((x) => x.type !== profil?.type);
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
    <Screen back={!premiere} entete={besoinDepute ? <ChampRecherche value={q} onChange={setQ} placeholder={unSeul ? 'Rechercher votre nom' : 'Rechercher un député : nom, département, groupe'} /> : undefined}>
      {premiere ? (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
          <Logo size={84} />
          <Title size={32} style={{ textAlign: 'center' }}>Bienvenue sur Hémicycle</Title>
          <Text style={{ fontFamily: F.ui7, fontSize: 16, color: c.ink2, textAlign: 'center' }}>{SLOGAN}</Text>
        </View>
      ) : null}
      <Section gap={4}>
        <Kicker>{premiere ? 'Pour commencer' : 'Mon profil'}</Kicker>
        <Title>Qui êtes-vous ?</Title>
        <T2>Aucun code ni compte : toutes les informations de l’appli sont publiques. Chaque profil garde ses propres suivis et alertes, enregistrés sur ce téléphone : passer de « Citoyen » à « Député » ne mélange rien.</T2>
      </Section>

      {autres.length && !q ? (
        <Section>
          <H2>Mes profils enregistrés</H2>
          <Card>
            {autres.map((x, i) => {
              const ch = CHOIX.find((y) => y.type === x.type)!;
              const noms = x.deputes.map((id) => data.deputes.find((d) => d.id === id)?.nom).filter(Boolean).join(', ');
              return (
                <Pressable key={x.type} accessibilityRole="button" onPress={() => { changerProfil(x.type); go('/'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                  <Icon name={ch.icone} size={20} color={c.ink2} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{ch.titre}</Text>
                    <T3>{[noms, `${x.nbSuivis} élément${x.nbSuivis > 1 ? 's' : ''} suivi${x.nbSuivis > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</T3>
                  </View>
                  <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Passer à ce profil</Text>
                </Pressable>
              );
            })}
          </Card>
        </Section>
      ) : null}

      {q && besoinDepute ? null : <View style={{ gap: 10 }}>
        {CHOIX.map((x) => {
          const on = type === x.type;
          return (
            <Pressable key={x.type} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { setType(x.type); setChoisis(x.type === profil?.type ? profil.deputes : profilsEnregistres.find((y) => y.type === x.type)?.deputes ?? []); }}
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

      {pret ? <Button onPress={enregistrer} icon="check">{type === profil?.type ? 'Enregistrer mon profil' : profilsEnregistres.some((y) => y.type === type) ? 'Reprendre ce profil' : 'Créer ce profil'}</Button> : null}
      {premiere ? <Button ghost onPress={() => go('/')}>Découvrir sans profil</Button> : null}
      {profil ? <Button ghost onPress={() => { enregistrerProfil(null); setType(null); setChoisis([]); }}>Effacer ce profil et ses suivis</Button> : null}
      <Button ghost small icon="user" onPress={() => go('/deputes')}>Annuaire des députés</Button>
    </Screen>
  );
}

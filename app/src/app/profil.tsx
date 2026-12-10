import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { SLOGAN } from '@/components/Ouverture';
import { DeputeRow, Portrait, useRechercheDeputes } from '@/components/deputes';
import { go } from '@/components/items';
import { Button, Card, Chip, H2, Icon, Kicker, Logo, Screen, Section, T2, T3, Title } from '@/components/ui';
import { deputesDuCodePostal, THEMES_INTERET } from '@/data/profil';
import { useData, type TypeProfil } from '@/data/store';
import { F, useTheme } from '@/theme';

const CHOIX: { type: TypeProfil; titre: string; texte: string; icone: string }[] = [
  { type: 'citoyen', titre: 'Citoyen', texte: 'Comprendre ce qui se décide à l’Assemblée, sur les sujets qui me concernent.', icone: 'home' },
  { type: 'collaborateur', titre: 'Collaborateur parlementaire', texte: 'Suivre l’agenda, les commissions, les textes et les amendements de mes députés.', icone: 'doc' },
  { type: 'depute', titre: 'Député', texte: 'Mon espace de travail : ma commission, la séance, mes textes, mes amendements.', icone: 'shield' },
];

function Champ({ label, value, onChange, placeholder, clavier, aide }: { label: string; value: string; onChange: (s: string) => void; placeholder: string; clavier?: 'number-pad'; aide?: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.mut} keyboardType={clavier} autoCapitalize="words" maxLength={clavier ? 5 : 40}
        style={{ fontFamily: F.ui, fontSize: 16, color: c.ink, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }} />
      {aide ? <T3>{aide}</T3> : null}
    </View>
  );
}

/**
 * Création et modification du profil. Chaque profil garde ses propres informations et suivis.
 * Choisir un député personnalise l'interface : ce n'est pas une vérification d'identité.
 */
export default function ProfilEcran() {
  const c = useTheme();
  const { data, profil, enregistrerProfil, profilsEnregistres, changerProfil } = useData();
  const { accueil } = useLocalSearchParams<{ accueil?: string }>();
  const premiere = accueil === '1' || !profil;
  const [type, setType] = useState<TypeProfil | null>(profil?.type ?? null);
  const [choisis, setChoisis] = useState<string[]>(profil?.deputes ?? []);
  const [prenom, setPrenom] = useState(profil?.prenom ?? '');
  const [cp, setCp] = useState(profil?.codePostal ?? '');
  const [interets, setInterets] = useState<string[]>(profil?.interets ?? []);
  const [q, setQ] = useState('');
  const resultats = useRechercheDeputes(q, 12);
  useEffect(() => { if (profil) { setType(profil.type); setChoisis(profil.deputes); setPrenom(profil.prenom ?? ''); setCp(profil.codePostal ?? ''); setInterets(profil.interets ?? []); } }, [profil]);
  const autres = profilsEnregistres.filter((x) => x.type !== profil?.type);
  const trouve = useMemo(() => (type === 'citoyen' && cp.length === 5 ? deputesDuCodePostal(cp, data.deputes) : { deputes: [], exact: false }), [type, cp, data.deputes]);
  const prochesCp = trouve.deputes;
  // Un seul député possible : il est sélectionné d'office (modifiable).
  useEffect(() => { if (trouve.exact && type === 'citoyen') setChoisis([trouve.deputes[0].id]); }, [trouve, type]);

  const choisirType = (t: TypeProfil) => {
    setType(t); setQ('');
    const s = t === profil?.type ? profil : profilsEnregistres.find((y) => y.type === t);
    setChoisis(s?.deputes ?? []);
  };
  const unSeul = type === 'depute';
  const basculer = (id: string) => setChoisis((l) => (unSeul || type === 'citoyen' ? (l[0] === id ? [] : [id]) : l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const pret = type === 'citoyen' || (type && choisis.length > 0);
  const enregistrer = () => {
    if (!type) return;
    enregistrerProfil({ type, deputes: choisis, prenom: type === 'depute' ? undefined : prenom, codePostal: type === 'citoyen' ? cp : undefined, interets: type === 'citoyen' ? interets : undefined });
    go('/');
  };
  const moi = unSeul ? data.deputes.find((d) => d.id === choisis[0]) : undefined;

  // Fonction (et non composant) : le champ garde le focus pendant la saisie.
  const rechercheDepute = (placeholder: string) => (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: 12 }}>
        <Icon name="search" size={18} color={c.mut} />
        <TextInput value={q} onChangeText={setQ} placeholder={placeholder} placeholderTextColor={c.mut} autoCorrect={false} style={{ flex: 1, fontFamily: F.ui, fontSize: 16, color: c.ink, paddingVertical: 12 }} />
      </View>
      {q && resultats.length ? (
        <Card>
          {resultats.filter((d) => !choisis.includes(d.id)).map((d, i, a) => (
            <DeputeRow key={d.id} d={d} last={i === a.length - 1} onPress={() => { basculer(d.id); setQ(''); }} right={<Text style={{ fontFamily: F.ui8, color: c.acc, fontSize: 14 }}>Choisir</Text>} />
          ))}
        </Card>
      ) : q ? <T3>Aucun député ne correspond.</T3> : null}
    </View>
  );

  return (
    <Screen back={!premiere}>
      {premiere ? (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 10 }}>
          <Logo size={84} />
          <Title size={30} style={{ textAlign: 'center' }}>Bienvenue sur Hémicycle</Title>
          <Text style={{ fontFamily: F.ui7, fontSize: 16, color: c.ink2, textAlign: 'center' }}>{SLOGAN}</Text>
        </View>
      ) : null}
      <Section gap={4}>
        <Kicker>{premiere ? 'Étape 1 · Votre profil' : 'Mon profil'}</Kicker>
        <Title size={28}>Qui êtes-vous ?</Title>
        <T2>Votre choix adapte l’accueil, le menu et le briefing du jour. Aucun compte : tout reste sur ce téléphone, et chaque profil garde ses propres suivis.</T2>
      </Section>

      {autres.length && !type ? (
        <Section>
          <H2>Reprendre un profil enregistré</H2>
          <Card>
            {autres.map((x, i) => {
              const ch = CHOIX.find((y) => y.type === x.type)!;
              const d0 = data.deputes.find((d) => d.id === x.deputes[0]);
              return (
                <Pressable key={x.type} accessibilityRole="button" onPress={() => { changerProfil(x.type); go('/'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                  {x.type === 'depute' && d0 ? <Portrait d={d0} size={36} /> : <Icon name={ch.icone} size={20} color={c.ink2} />}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: F.ui8, fontSize: 15, color: c.ink }}>{ch.titre}</Text>
                    <T3>{`${x.nbSuivis} élément${x.nbSuivis > 1 ? 's' : ''} suivi${x.nbSuivis > 1 ? 's' : ''}`}</T3>
                  </View>
                  <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Reprendre</Text>
                </Pressable>
              );
            })}
          </Card>
        </Section>
      ) : null}

      <View style={{ gap: 10 }}>
        {CHOIX.map((x) => {
          const on = type === x.type;
          return (
            <Pressable key={x.type} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => choisirType(x.type)}
              style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16, borderRadius: 18, borderWidth: 2, borderColor: on ? c.acc : c.line, backgroundColor: c.card }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? c.acc : c.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={x.icone} size={21} color={on ? c.onAcc : c.ink2} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontFamily: F.ui8, fontSize: 17, color: c.ink }}>{x.titre}</Text>
                <Text style={{ fontFamily: F.ui, fontSize: 14, color: c.ink2, lineHeight: 19 }}>{x.texte}</Text>
              </View>
              {on ? <Icon name="check" color={c.acc} width={2.6} /> : null}
            </Pressable>
          );
        })}
      </View>

      {type === 'citoyen' ? (
        <Section>
          <Kicker>Étape 2 · Faisons connaissance</Kicker>
          <Champ label="Votre prénom" value={prenom} onChange={setPrenom} placeholder="Prénom" />
          <Champ label="Votre code postal (facultatif)" value={cp} onChange={(x) => setCp(x.replace(/\D/g, ''))} placeholder="ex. 13015" clavier="number-pad" aide="Pour vous proposer votre député. Il n’est utilisé que sur ce téléphone." />
          {trouve.exact ? (
            <View style={{ gap: 6 }}>
              <T2>Votre député :</T2>
              <Card>{prochesCp.map((d) => <DeputeRow key={d.id} d={d} last onPress={() => go(`/depute/${d.id}`)} right={<Icon name="check" color={c.acc} width={2.6} />} />)}</Card>
              <T3>{`${prochesCp[0].circonscription} · d’après la table officielle des communes et circonscriptions.`}</T3>
            </View>
          ) : prochesCp.length ? (
            <View style={{ gap: 6 }}>
              <T2>{`Votre code postal couvre ${prochesCp.length} circonscriptions (commune découpée entre plusieurs députés). Lequel est le vôtre ?`}</T2>
              <Card>
                {prochesCp.map((d, i) => (
                  <DeputeRow key={d.id} d={d} last={i === prochesCp.length - 1} onPress={() => basculer(d.id)}
                    right={choisis.includes(d.id) ? <Icon name="check" color={c.acc} width={2.6} /> : <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.mut }}>{`${d.numCirco ?? ''}e circ.`}</Text>} />
                ))}
              </Card>
              <T3>Dans les grandes villes, la circonscription dépend de la rue : la carte officielle des circonscriptions permet de vérifier.</T3>
            </View>
          ) : cp.length === 5 ? <T3>Aucun député trouvé pour ce code postal.</T3> : null}
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>Vos centres d’intérêt</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {THEMES_INTERET.map((t) => <Chip key={t.cle} selected={interets.includes(t.cle)} onPress={() => setInterets((l) => (l.includes(t.cle) ? l.filter((x) => x !== t.cle) : [...l, t.cle]))}>{t.libelle}</Chip>)}
          </View>
          <T3>Les textes et débats sur ces sujets seront mis en avant dans votre accueil.</T3>
        </Section>
      ) : null}

      {type === 'depute' ? (
        <Section>
          <Kicker>Étape 2 · Votre fiche officielle</Kicker>
          {moi ? (
            <Card style={{ padding: 16, gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <Portrait d={moi} size={64} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontFamily: F.serifX, fontSize: 22, color: c.ink }}>{moi.nom}</Text>
                  <T3>{data.groupes.find((g) => g.id === moi.groupe)?.nom ?? ''}</T3>
                  <T3>{moi.circonscription}</T3>
                </View>
              </View>
              <T2>{`Commission : ${data.organes[moi.commission]?.nom ?? 'non renseignée'}`}</T2>
              <T3>Seront suivis automatiquement : votre commission, la séance publique et les textes dont vous êtes l’auteur. Modifiable à tout moment.</T3>
              <Chip onPress={() => setChoisis([])}>Changer de député</Chip>
            </Card>
          ) : rechercheDepute('Rechercher votre nom')}
          <T3>Choisir une fiche personnalise l’interface ; ce n’est pas une vérification d’identité. Toutes les informations affichées sont publiques.</T3>
        </Section>
      ) : null}

      {type === 'collaborateur' ? (
        <Section>
          <Kicker>Étape 2 · Vos députés</Kicker>
          <Champ label="Votre prénom" value={prenom} onChange={setPrenom} placeholder="Prénom" />
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>Pour quel(s) député(s) travaillez-vous ?</Text>
          {choisis.length ? (
            <Card>
              {choisis.map((id, i) => {
                const d = data.deputes.find((x) => x.id === id);
                return d ? <DeputeRow key={id} d={d} last={i === choisis.length - 1} onPress={() => basculer(id)} right={<Text style={{ fontFamily: F.ui7, color: c.live, fontSize: 14 }}>Retirer</Text>} /> : null;
              })}
            </Card>
          ) : null}
          {rechercheDepute(choisis.length ? 'Ajouter un député' : 'Rechercher un député : nom, département…')}
          <T3>Pour chacun : sa commission, ses textes et la séance publique seront suivis automatiquement. Ce choix personnalise l’interface ; ce n’est pas une vérification d’identité.</T3>
        </Section>
      ) : null}

      {pret ? <Button onPress={enregistrer} icon="check">{type === profil?.type ? 'Enregistrer' : type === 'depute' ? 'Accéder à mon espace' : 'Créer mon espace'}</Button> : null}
      {premiere ? <Button ghost onPress={() => go('/')}>Découvrir sans profil</Button> : null}
      {profil ? <Button ghost onPress={() => { enregistrerProfil(null); setType(null); setChoisis([]); }}>Effacer ce profil et ses suivis</Button> : null}
    </Screen>
  );
}

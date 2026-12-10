import { useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, Text, View } from 'react-native';
import { Portrait } from '@/components/deputes';
import { Empty, go, ReunionItem } from '@/components/items';
import { BoutonNotion } from '@/components/Terme';
import { Button, Card, Dot, Grow, H2, Icon, Kicker, Pill, Row, Screen, Section, T1, T2, T3, Title } from '@/components/ui';
import { ETATS_AMDT, TERMINE, useActivite, useAmendements, type EtatAmdt } from '@/data/activite';
import { dateLongue, useData, useFichier } from '@/data/store';
import { F, useTheme } from '@/theme';

const url = (v: string, base: string) => (/^https?:\/\//.test(v) ? v : base + v.replace(/^@/, ''));

/** Tuile d'indicateur cliquable. */
function Indicateur({ valeur, libelle, detail, couleur, onPress }: { valeur: string; libelle: string; detail?: string; couleur: string; onPress?: () => void }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, padding: 14, gap: 2 }}>
      <Text style={{ fontFamily: F.serifX, fontSize: 28, color: couleur }}>{valeur}</Text>
      <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.ink }}>{libelle}</Text>
      {detail ? <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>{detail}</Text> : null}
      {onPress ? <Text style={{ fontFamily: F.ui8, fontSize: 12, color: c.acc, marginTop: 4 }}>Voir →</Text> : null}
    </Pressable>
  );
}

/** Fiche député en tableau de bord : identité, fonctions, indicateurs cliquables, sujets de travail. */
export default function FicheDepute() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, suit, basculer, profil } = useData();
  const act = useActivite(id);
  const votes = useFichier<{ votes: string }>(id ? `votes/${id}.json` : null);
  const d = data.deputes.find((x) => x.id === id);
  if (!d) return <Screen back><Empty>Député introuvable.</Empty></Screen>;

  const g = data.groupes.find((x) => x.id === d.groupe);
  const com = d.commission ? data.organes[d.commission] : undefined;
  const suivi = suit('deputes', d.id);
  const moi = profil?.type === 'depute' && profil.deputes[0] === d.id;
  const pourMoi = profil?.type === 'collaborateur' && profil.deputes.includes(d.id);
  const age = d.naissance ? Math.floor((Date.now() - new Date(d.naissance).getTime()) / 31557600000) : null;
  const v = (votes.donnees?.votes ?? '').replace(/\./g, '');
  const participation = v.length ? Math.round((v.replace(/[^PCApca]/g, '').length / v.length) * 1000) / 10 : null;
  const s = act.donnees?.stats;
  const a = s?.amendements.auteur;
  const themes = act.donnees?.themes.slice(0, 6) ?? [];
  const maxTheme = Math.max(1, ...themes.map((t) => t.score ?? t.n));
  const agenda = data.agenda.filter((e) => e.organe === d.commission && e.date >= data.aujourdhui && e.etat !== 'annulee').slice(0, 3);
  const ouvrir = (q: string) => go(`/depute/${d.id}/activite?${q}`);

  const liens: [string, string, string][] = [];
  if (d.contacts?.mail) liens.push(['mail', d.contacts.mail, 'mailto:' + d.contacts.mail]);
  if (d.contacts?.site) liens.push(['link', 'Site internet', url(d.contacts.site, 'https://')]);
  if (d.contacts?.x) liens.push(['link', `X · @${d.contacts.x}`, url(d.contacts.x, 'https://x.com/')]);
  if (d.contacts?.facebook) liens.push(['link', 'Facebook', url(d.contacts.facebook, 'https://www.facebook.com/')]);
  if (d.contacts?.instagram) liens.push(['link', `Instagram · @${d.contacts.instagram}`, url(d.contacts.instagram, 'https://www.instagram.com/')]);
  if (d.contacts?.linkedin) liens.push(['link', 'LinkedIn', url(d.contacts.linkedin, 'https://www.linkedin.com/in/')]);

  return (
    <Screen back right={<Button small ghost={suivi} icon={suivi ? 'check' : 'mark'} onPress={() => basculer('deputes', d.id)}>{suivi ? 'Suivi' : 'Suivre'}</Button>}>
      {/* Identité */}
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <Portrait d={d} size={88} />
        <View style={{ flex: 1, gap: 5 }}>
          {moi ? <Pill tone="com">Mon profil</Pill> : pourMoi ? <Pill tone="com">Mon député</Pill> : null}
          <Title size={26}>{d.nom}</Title>
          <T2>{`${d.civ === 'Mme' ? 'Députée' : 'Député'} · ${d.circonscription}`}</T2>
        </View>
      </View>
      <Card>
        <Row onPress={g ? () => go(`/groupe/${g.id}`) : undefined} label={g?.nom}>
          <Dot color={g?.couleur ?? c.mut} size={12} />
          <Grow><T3>Groupe</T3><T1 style={{ fontSize: 15 }}>{g?.nom ?? 'Non inscrit'}</T1>{d.qualiteGroupe ? <T2>{d.qualiteGroupe}</T2> : null}</Grow>
          <Icon name="next" size={16} />
        </Row>
        {com ? (
          <Row onPress={() => go(`/organe/${d.commission}`)} label={com.nom}>
            <Dot color={com.couleur} size={12} />
            <Grow><T3>Commission</T3><T1 style={{ fontSize: 15 }}>{com.nom}</T1>{d.qualiteCommission ? <T2>{d.qualiteCommission}</T2> : null}</Grow>
            <Icon name="next" size={16} />
          </Row>
        ) : null}
        <Row last>
          <Icon name="cal" color={c.mut} />
          <Grow><T3>Mandat</T3><T1 style={{ fontSize: 15 }}>{d.depuis ? `Depuis le ${dateLongue(d.depuis)}` : 'En cours'}</T1>{d.profession || age ? <T2>{[d.profession, age ? `${age} ans` : ''].filter(Boolean).join(' · ')}</T2> : null}</Grow>
        </Row>
      </Card>

      {/* Indicateurs */}
      <Section>
        <H2>Son activité depuis le début du mandat</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Indicateur valeur={participation != null ? `${String(participation).replace('.', ',')} %` : '…'} libelle="Participation aux scrutins publics" detail={v.length ? `sur ${v.length.toLocaleString('fr-FR')} scrutins` : undefined} couleur={c.acc} onPress={() => go(`/depute/${d.id}/votes`)} />
          <Indicateur valeur={a ? String(a.total) : '…'} libelle="Amendements déposés" detail={a ? `en auteur principal · ${s!.amendements.cosigne.total.toLocaleString('fr-FR')} cosignés` : undefined} couleur="#2E86C1" onPress={() => ouvrir('vue=amendements&role=A')} />
          <Indicateur valeur={s ? String(s.questionsEcrites) : '…'} libelle="Questions écrites" detail={s ? `${s.questionsEcritesRepondues} avec réponse du Gouvernement` : undefined} couleur="#7D3C98" onPress={() => ouvrir('vue=questions&type=QE')} />
          <Indicateur valeur={s ? String(s.qag) : '…'} libelle="Questions au Gouvernement" couleur="#C0392B" onPress={() => ouvrir('vue=questions&type=QG')} />
          <Indicateur valeur={s ? String(s.qosd) : '…'} libelle="Questions orales sans débat" couleur="#E67E22" onPress={() => ouvrir('vue=questions&type=QOSD')} />
          <Indicateur valeur={s ? String(s.propositions) : '…'} libelle="Propositions de loi" detail="en premier signataire" couleur="#1E8449" onPress={() => ouvrir('vue=propositions&type=ppl')} />
          <Indicateur valeur={s?.ppr != null ? String(s.ppr) : '…'} libelle="Propositions de résolution" detail="en premier signataire" couleur="#7D3C98" onPress={() => ouvrir('vue=propositions&type=ppr')} />
          <Indicateur valeur={s?.rapports != null ? String(s.rapports) : '…'} libelle="Rapports et avis" detail={s?.rapports != null ? `dont ${s.rapportsBudget ?? 0} budgétaire${(s.rapportsBudget ?? 0) > 1 ? 's' : ''}` : undefined} couleur="#2E86C1" onPress={() => ouvrir(`vue=propositions&type=${s?.rapportsBudget ? 'budget' : 'rapports'}`)} />
        </View>
        {a && a.total ? (
          <Card style={{ padding: 14, gap: 8 }}>
            <Kicker>Que deviennent ses amendements ?</Kicker>
            <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' }}>
              {(Object.keys(ETATS_AMDT) as EtatAmdt[]).map((k) => a[k] ? <View key={k} style={{ flex: a[k], backgroundColor: ETATS_AMDT[k][2] }} /> : null)}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(ETATS_AMDT) as EtatAmdt[]).filter((k) => a[k]).map((k) => (
                <Pressable key={k} accessibilityRole="button" onPress={() => ouvrir(`vue=amendements&role=A&etat=${k}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 }}>
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: ETATS_AMDT[k][2] }} />
                  <Text style={{ fontFamily: F.ui7, fontSize: 13, color: c.ink }}>{`${ETATS_AMDT[k][0]} ${a[k]}`}</Text>
                </Pressable>
              ))}
            </View>
            <T3>Amendements dont il ou elle est l’auteur principal (cosignatures non comprises).</T3>
          </Card>
        ) : null}
        <AmendementsADefendre id={d.id} ouvrir={ouvrir} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button small icon="check" onPress={() => go(`/depute/${d.id}/votes`)}>Consulter ses votes</Button>
          <BoutonNotion cle="scrutin-public" libelle="Participation ≠ présence" />
        </View>
        <T3>La participation compte les votes exprimés (délégations comprises) sur tous les scrutins publics depuis le début du mandat. Ne pas voter à un scrutin ne signifie pas être absent : aucune donnée officielle ne mesure la présence physique dans l’hémicycle.</T3>
        {act.erreur ? <T3>Les données d’activité (amendements, questions) ne sont pas encore publiées pour ce député.</T3> : null}
      </Section>

      {/* Sujets */}
      {themes.length ? (
        <Section>
          <H2>Ses principaux sujets de travail</H2>
          <Card style={{ padding: 14, gap: 10 }}>
            {themes.map((t) => (
              <Pressable key={t.theme} accessibilityRole="button" onPress={() => ouvrir(`vue=sujet&theme=${t.theme}`)} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{t.nom}</Text>
                  <Text style={{ fontFamily: F.ui6, fontSize: 12, color: c.mut }}>{[t.questions ? `${t.questions} questions` : '', t.propositions ? `${t.propositions} PPL` : '', t.amendements ? `${t.amendements} amendements` : ''].filter(Boolean).join(' · ')}</Text>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft }}><View style={{ width: `${Math.round(((t.score ?? t.n) / maxTheme) * 100)}%`, height: 8, borderRadius: 4, backgroundColor: c.acc }} /></View>
              </Pressable>
            ))}
          </Card>
          <T3>Calculé à partir de l’indexation officielle de ses questions (rubriques de l’Assemblée), de ses propositions de loi et du contenu de ses amendements (une question ou une proposition pèse plus qu’un amendement). La fréquence d’un sujet ne dit rien de ses positions.</T3>
        </Section>
      ) : null}

      {com ? (
        <Section>
          <H2>Prochaines réunions de sa commission</H2>
          <Card>{agenda.length ? agenda.map((e, i) => <ReunionItem key={e.id} e={e} withDate last={i === agenda.length - 1} />) : <Empty>Aucune réunion annoncée.</Empty>}</Card>
        </Section>
      ) : null}

      <Section>
        <H2>{`Collaborateurs (${d.collaborateurs.length})`}</H2>
        <T2>{d.collaborateurs.length ? d.collaborateurs.join(', ') : 'Aucun collaborateur déclaré.'}</T2>
      </Section>

      <Section>
        <H2>Contact et comptes officiels</H2>
        <Card>
          {liens.map(([ic, lib, href]) => (
            <Row key={href} onPress={() => Linking.openURL(href)} label={lib}><Icon name={ic} size={18} color={c.acc} /><Grow><T1 style={{ fontSize: 15, color: c.acc }}>{lib}</T1></Grow></Row>
          ))}
          <Row last onPress={() => d.page && Linking.openURL(d.page)} label="Page officielle"><Icon name="shield" size={18} color={c.acc} /><Grow><T1 style={{ fontSize: 15, color: c.acc }}>Page officielle sur assemblee-nationale.fr</T1></Grow></Row>
        </Card>
      </Section>
      {!profil || profil.type === 'citoyen' ? (
        <Pressable accessibilityRole="link" onPress={() => go('/profil')}><Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc }}>Vous travaillez pour ce député ? Choisissez le profil collaborateur →</Text></Pressable>
      ) : null}
      <T3>{`Source : Assemblée nationale, open data (députés, scrutins, amendements, questions)${act.donnees ? `, activité calculée le ${new Date(act.donnees.genereLe).toLocaleDateString('fr-FR')}` : ''}.`}</T3>
    </Screen>
  );
}

/** « Amendements à défendre » : ce qui reste à jouer, avec la prochaine échéance connue. */
function AmendementsADefendre({ id, ouvrir }: { id: string; ouvrir: (q: string) => void }) {
  const c = useTheme();
  const { lignes, titres } = useAmendements(id);
  const a = lignes.filter((l) => l.role === 'A');
  if (!a.length) return null;
  const avenir = a.filter((l) => l.etat === 'aExaminer').sort((x, y) => (x.dateEtat < y.dateEtat ? -1 : 1));
  const prochain = avenir[0];
  const blocs: [string, number, string, string, string][] = [
    ['Prochainement examinés', avenir.length, ETATS_AMDT.aExaminer[2], 'avenir', prochain ? `Prochaine échéance : ${new Date(prochain.dateEtat + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}${prochain.heure ? ` à ${prochain.heure}` : ''}${titres[prochain.dossier] ? ` · ${titres[prochain.dossier]}` : ''}` : 'Aucun examen programmé à l’ordre du jour publié.'],
    ['Déposés, pas encore programmés', a.filter((l) => l.etat === 'depose').length, ETATS_AMDT.depose[2], 'depose', 'Le texte n’est pas encore inscrit à l’ordre du jour.'],
    ['Sort incertain', a.filter((l) => l.etat === 'nonConfirme').length, ETATS_AMDT.nonConfirme[2], 'incertain', 'L’examen semble terminé mais aucun sort officiel n’est publié.'],
    ['Examen terminé', a.filter((l) => TERMINE.includes(l.etat)).length, '#5D6D7E', 'termine', 'Adoptés, rejetés, retirés, tombés, non soutenus, irrecevables ou non examinés.'],
  ];
  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <Kicker>Amendements à défendre</Kicker>
      {blocs.map(([nom, n, col, g, detail]) => (
        <Pressable key={g} accessibilityRole="button" disabled={!n || g === 'termine'} onPress={() => ouvrir(`vue=amendements&role=A&groupe=${g}`)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Text style={{ fontFamily: F.serif, fontSize: 24, color: col, minWidth: 44 }}>{n}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.ink }}>{nom}</Text>
            <T3>{detail}</T3>
          </View>
        </Pressable>
      ))}
    </Card>
  );
}

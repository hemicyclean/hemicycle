import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { AbonnementFlux } from '@/components/comprendre';
import { ChampRecherche } from '@/components/deputes';
import { Empty, ReunionItem } from '@/components/items';
import { Card, Chip, H2, Icon, Kicker, Screen, Section, T1, T3, Title } from '@/components/ui';
import { maintenantParis } from '@/data/direct';
import { ajouterJours, formatJour, normaliser, useData, versDate } from '@/data/store';
import type { Reunion } from '@/data/types';
import { F, useTheme } from '@/theme';

type Mode = 'jour' | 'semaine' | 'mois';
// Les filtres s'additionnent : « Séances publiques » + « Commission des affaires étrangères »
// montre les deux. Une commission précise est notée « org:PO… ».
const FILTRES: { k: string; l: string }[] = [
  { k: 'seance', l: 'Séances publiques' }, { k: 'qag', l: 'Questions au Gouvernement' }, { k: 'vote-solennel', l: 'Votes solennels' },
  { k: 'commission', l: 'Toutes les commissions' }, { k: 'cmp', l: 'CMP' },
  { k: 'textes-suivis', l: 'Textes suivis' }, { k: 'commissions-suivies', l: 'Commissions suivies' }, { k: 'deputes-suivis', l: 'Députés suivis' },
];
/** « Mon agenda » : la séance, les commissions de mes députés, ce que je suis. */
const MON_AGENDA = ['seance', 'mes-commissions', 'commissions-suivies', 'textes-suivis'];
const memes = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const JOURS_COURTS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export default function Agenda() {
  const c = useTheme();
  const { data, suit, suivis, profil, prefs, reglerPref } = useData();
  const aujourdhui = maintenantParis().date;
  const aMonAgenda = !!profil?.deputes.length || suivis.organes.length > 0 || suivis.textes.length > 0;
  // Filtres et vue mémorisés pour chaque profil ; un député ou collaborateur démarre sur « Mon agenda ».
  const filtresDefaut = Array.isArray(prefs.agendaFiltres) ? (prefs.agendaFiltres as string[]) : profil?.deputes.length ? MON_AGENDA : [];
  const [filtres, setFiltresLocal] = useState<string[]>(filtresDefaut);
  const [mode, setModeLocal] = useState<Mode>((prefs.agendaVue as Mode) ?? 'semaine');
  useEffect(() => { setFiltresLocal(filtresDefaut); setModeLocal((prefs.agendaVue as Mode) ?? 'semaine'); }, [profil?.type]); // eslint-disable-line react-hooks/exhaustive-deps
  const setFiltres = (f: string[] | ((l: string[]) => string[])) => { const n = typeof f === 'function' ? f(filtres) : f; setFiltresLocal(n); reglerPref('agendaFiltres', n); };
  const setMode = (m: Mode) => { setModeLocal(m); reglerPref('agendaVue', m); };
  const [jour, setJour] = useState(aujourdhui);
  // L'appli peut rester ouverte plusieurs jours : on revient sur aujourd'hui quand la date change.
  useEffect(() => { setJour(aujourdhui); }, [aujourdhui]);
  const [q, setQ] = useState('');
  const [choixCom, setChoixCom] = useState(false);
  const mesCommissions = useMemo(() => new Set((profil?.deputes ?? []).map((id) => data.deputes.find((d) => d.id === id)?.commission).filter(Boolean) as string[]), [profil, data.deputes]);
  const comsChoisies = filtres.filter((f) => f.startsWith('org:')).map((f) => f.slice(4));
  const basculerFiltre = (k: string) => setFiltres((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));

  // Commissions des députés suivis : l'agenda officiel ne liste pas les députés présents.
  const commissionsDeputes = useMemo(() => new Set(suivis.deputes.map((id) => data.deputes.find((d) => d.id === id)?.commission).filter(Boolean) as string[]), [suivis.deputes, data.deputes]);
  // Les réunions annulées sont masquées par défaut (signalées par un compteur, affichables).
  const [voirAnnulees, setVoirAnnulees] = useState(false);
  const passe = (e: Reunion) => {
    if (e.etat === 'annulee' && !voirAnnulees) return false;
    if (!filtres.length) return true;
    return filtres.some((f) => {
      if (f.startsWith('org:')) return e.organe === f.slice(4);
      if (f === 'mes-commissions') return mesCommissions.has(e.organe);
      if (f === 'textes-suivis') return (e.textes ?? [e.texte]).some((t) => t && suit('textes', t));
      if (f === 'commissions-suivies') return suit('organes', e.organe);
      if (f === 'deputes-suivis') return commissionsDeputes.has(e.organe);
      return (e.genres ?? [e.organe === 'seance' ? 'seance' : 'commission']).includes(f);
    });
  };
  const recherche = normaliser(q.trim());
  const correspond = (e: Reunion) => !recherche || recherche.split(/\s+/).every((m) => normaliser([e.objet, ...(e.points ?? []), data.organes[e.organe]?.nom ?? (e.organe === 'seance' ? 'séance publique' : '')].join(' ')).includes(m));
  const evts = data.agenda.filter((e) => passe(e) && correspond(e));
  const parJour = (d: string) => evts.filter((e) => e.date === d);

  const x = versDate(jour);
  const lundi = ajouterJours(jour, -((x.getDay() + 6) % 7));
  const semaine = [0, 1, 2, 3, 4, 5, 6].map((i) => ajouterJours(lundi, i));
  const premier = `${jour.slice(0, 7)}-01`;
  const decalage = (versDate(premier).getDay() + 6) % 7;
  const nbJours = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  const cases = [...Array(decalage).fill(null), ...Array.from({ length: nbJours }, (_, i) => `${jour.slice(0, 7)}-${String(i + 1).padStart(2, '0')}`)];
  const pas = mode === 'jour' ? 1 : mode === 'semaine' ? 7 : 0;
  const deplacer = (sens: number) => {
    if (mode === 'mois') { const d = new Date(x.getFullYear(), x.getMonth() + sens, 1); setJour(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`); }
    else setJour(ajouterJours(jour, sens * pas));
  };
  const titrePeriode = mode === 'jour' ? formatJour(jour, aujourdhui) : mode === 'semaine' ? `Semaine du ${versDate(lundi).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : x.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const premierJour = data.agenda[0]?.date, dernierJour = data.agenda[data.agenda.length - 1]?.date;
  const couleurJour = (d: string) => { const l = parJour(d); return { seance: l.some((e) => e.organe === 'seance'), cmp: l.some((e) => e.genres?.includes('cmp')), com: l.some((e) => e.organe !== 'seance' && !e.genres?.includes('cmp')) }; };

  const Liste = ({ jours }: { jours: string[] }) => {
    const avec = jours.filter((d) => parJour(d).length);
    if (!avec.length) return <Card><Empty>{recherche || filtres.length ? 'Aucune réunion ne correspond à ces critères.' : 'Aucune réunion annoncée.'}</Empty></Card>;
    return <>{avec.map((d) => (
      <Section key={d}>
        <H2>{formatJour(d, aujourdhui)}</H2>
        <Card>{parJour(d).map((e, i, l) => <ReunionItem key={e.id} e={e} last={i === l.length - 1} />)}</Card>
      </Section>
    ))}</>;
  };

  return (
    <Screen entete={<ChampRecherche value={q} onChange={setQ} placeholder="Rechercher : texte, commission, sujet…" />}>
      <Section gap={4}>
        <Kicker>Agenda officiel de l’Assemblée</Kicker>
        <Title>Agenda</Title>
      </Section>

      <View style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 13, padding: 3, gap: 3 }}>
        {([['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois']] as const).map(([k, l]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: mode === k }} onPress={() => setMode(k)}
            style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === k ? c.card : 'transparent' }}>
            <Text style={{ fontFamily: mode === k ? F.ui8 : F.ui7, fontSize: 14, color: mode === k ? c.ink : c.ink2 }}>{l}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
        {aMonAgenda ? <Chip selected={memes(filtres, MON_AGENDA)} onPress={() => setFiltres(MON_AGENDA)}>{profil?.type === 'depute' ? '★ Mon agenda' : profil?.type === 'collaborateur' ? '★ Agenda de mes députés' : '★ Mon agenda'}</Chip> : null}
        <Chip selected={!filtres.length} onPress={() => setFiltres([])}>Tout</Chip>
        <Chip selected={filtres.includes('seance')} onPress={() => basculerFiltre('seance')}>Séances publiques</Chip>
        <Chip selected={comsChoisies.length > 0} onPress={() => setChoixCom(true)}>{comsChoisies.length === 1 ? `${data.organes[comsChoisies[0]]?.court ?? data.organes[comsChoisies[0]]?.nom ?? 'Commission'} ▾` : comsChoisies.length ? `${comsChoisies.length} commissions ▾` : 'Commissions ▾'}</Chip>
        {FILTRES.filter((f) => f.k !== 'seance').map((f) => <Chip key={f.k} selected={filtres.includes(f.k)} onPress={() => basculerFiltre(f.k)}>{f.l}</Chip>)}
      </ScrollView>

      {filtres.length ? <T3>{`Affiché : ${[
        ...filtres.filter((f) => f !== 'mes-commissions' && !f.startsWith('org:')).map((f) => FILTRES.find((x) => x.k === f)?.l.toLowerCase()),
        filtres.includes('mes-commissions') ? (mesCommissions.size ? [...mesCommissions].map((o) => data.organes[o]?.court ?? data.organes[o]?.nom).join(', ') : 'commission de mon député (non renseignée)') : '',
        ...comsChoisies.map((o) => data.organes[o]?.court ?? data.organes[o]?.nom),
      ].filter(Boolean).join(' + ')}. Votre choix est enregistré pour ce profil.`}</T3> : null}
      {(() => { const nb = data.agenda.filter((e) => e.etat === 'annulee' && e.date >= aujourdhui && e.date.slice(0, 7) === aujourdhui.slice(0, 7)).length; return nb ? (
        <Pressable accessibilityRole="button" onPress={() => setVoirAnnulees(!voirAnnulees)}>
          <T3 color={c.acc}>{voirAnnulees ? 'Masquer les réunions annulées' : `${nb} réunion${nb > 1 ? 's' : ''} annulée${nb > 1 ? 's' : ''} ce mois-ci, masquée${nb > 1 ? 's' : ''} (l’ordre du jour a changé). Afficher →`}</T3>
        </Pressable>
      ) : null; })()}

      {recherche ? (
        <>
          <T3>{`${evts.length} résultat${evts.length > 1 ? 's' : ''} du ${premierJour ? formatJour(premierJour, aujourdhui).toLowerCase() : ''} au ${dernierJour ? formatJour(dernierJour, aujourdhui).toLowerCase() : ''}`}</T3>
          <Liste jours={[...new Set(evts.map((e) => e.date))]} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Période précédente" onPress={() => deplacer(-1)} style={{ padding: 10 }}><Icon name="back" size={18} /></Pressable>
            <Pressable onPress={() => setJour(aujourdhui)} accessibilityLabel="Revenir à aujourd’hui">
              <Text style={{ fontFamily: F.ui8, fontSize: 16, color: c.ink, textTransform: mode === 'mois' ? 'capitalize' : 'none' }}>{titrePeriode}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Période suivante" onPress={() => deplacer(1)} style={{ padding: 10 }}><Icon name="next" size={18} /></Pressable>
          </View>

          {mode === 'semaine' ? (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {semaine.map((d) => {
                const n = parJour(d).length; const on = d === jour;
                return (
                  <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${formatJour(d, aujourdhui)}, ${n} réunion${n > 1 ? 's' : ''}`} onPress={() => { setJour(d); setMode('jour'); }}
                    style={{ flex: 1, minHeight: 62, borderRadius: 12, borderWidth: d === aujourdhui ? 2 : 1, borderColor: d === aujourdhui ? c.acc : c.line, backgroundColor: on ? c.soft : c.card, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                    <Text style={{ fontFamily: F.ui7, fontSize: 11, color: c.mut }}>{JOURS_COURTS[(versDate(d).getDay() + 6) % 7]}</Text>
                    <Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.ink }}>{versDate(d).getDate()}</Text>
                    <Text style={{ fontFamily: F.ui7, fontSize: 11, color: n ? c.acc : c.mut }}>{n || '–'}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {mode === 'mois' ? (
            <Card style={{ padding: 10 }}>
              <View style={{ flexDirection: 'row' }}>{JOURS_COURTS.map((j, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: F.ui7, fontSize: 12, color: c.mut, paddingBottom: 6 }}>{j}</Text>)}</View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {cases.map((d, i) => {
                  if (!d) return <View key={'v' + i} style={{ width: `${100 / 7}%`, height: 54 }} />;
                  const k = couleurJour(d); const n = parJour(d).length;
                  return (
                    <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${formatJour(d, aujourdhui)}, ${n} réunion${n > 1 ? 's' : ''}`} onPress={() => { setJour(d); setMode('jour'); }}
                      style={{ width: `${100 / 7}%`, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                      <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: d === aujourdhui ? c.acc : 'transparent' }}>
                        <Text style={{ fontFamily: n ? F.ui8 : F.ui, fontSize: 15, color: d === aujourdhui ? '#fff' : n ? c.ink : c.mut }}>{Number(d.slice(8))}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 2, height: 6 }}>
                        {k.seance ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.live }} /> : null}
                        {k.com ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.acc }} /> : null}
                        {k.cmp ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#7D3C98' }} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center', paddingTop: 6 }}>
                {[[c.live, 'Séance'], [c.acc, 'Commission'], ['#7D3C98', 'CMP']].map(([col, l]) => (
                  <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: col }} /><T3>{l}</T3></View>
                ))}
              </View>
            </Card>
          ) : null}

          {mode === 'jour' ? <Liste jours={[jour]} /> : mode === 'semaine' ? <Liste jours={semaine} /> : <><T3>Touchez un jour pour voir ses réunions, ou parcourez le mois ci-dessous.</T3><Liste jours={cases.filter((d): d is string => !!d)} /></>}
        </>
      )}

      <Modal visible={choixCom} transparent animationType="slide" onRequestClose={() => setChoixCom(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setChoixCom(false)} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '75%' }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 8, paddingBottom: 36 }}>
            <T1 style={{ fontSize: 18 }}>Choisir des commissions</T1>
            <T3>Vous pouvez en cocher plusieurs : elles s’ajoutent aux autres filtres (par exemple aux séances publiques).</T3>
            {[
              [profil?.type === 'depute' ? 'Ma commission' : 'Commissions de mes députés', [...new Set([...mesCommissions, ...commissionsDeputes])]],
              ['Mes commissions suivies', suivis.organes.filter((o) => o !== 'seance')],
              ['Toutes les commissions permanentes', Object.entries(data.organes).filter(([, o]) => o.court && o.court !== 'CMP').map(([id]) => id)],
            ].map(([titre, ids]) => (ids as string[]).length ? (
              <View key={titre as string} style={{ gap: 6 }}>
                <Kicker>{titre as string}</Kicker>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {(ids as string[]).map((id) => <Chip key={id} selected={comsChoisies.includes(id)} onPress={() => basculerFiltre('org:' + id)}>{data.organes[id]?.court ?? data.organes[id]?.nom ?? id}</Chip>)}
                </View>
              </View>
            ) : null)}
            <View style={{ flexDirection: 'row', gap: 8, paddingTop: 6 }}>
              <Chip selected onPress={() => setChoixCom(false)}>Valider</Chip>
              {comsChoisies.length ? <Chip onPress={() => setFiltres((l) => l.filter((x) => !x.startsWith('org:')))}>Aucune commission</Chip> : null}
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Section>
        <H2>Dans votre agenda personnel</H2>
        <T3>Chaque réunion peut être ajoutée à Google Agenda, Outlook ou Apple Calendrier depuis sa fiche. Vous pouvez aussi vous abonner à un agenda complet, mis à jour automatiquement :</T3>
        <View style={{ gap: 8 }}>
          <AbonnementFlux flux="seance" nom="Séances publiques" />
          {[...new Set([...mesCommissions, ...comsChoisies, ...suivis.organes])].filter((o) => o !== 'seance' && data.organes[o]).map((o) => <AbonnementFlux key={o} flux={o} nom={data.organes[o].court ?? data.organes[o].nom} />)}
        </View>
      </Section>
      <T3>{`Agenda officiel de l’Assemblée nationale (open data), du ${premierJour ? formatJour(premierJour, aujourdhui).toLowerCase() : '…'} au ${dernierJour ? formatJour(dernierJour, aujourdhui).toLowerCase() : '…'}, mis à jour à ${data.maintenant}. Les ordres du jour peuvent changer : la séance en cours est vérifiée sur le dérouleur officiel.`}</T3>
    </Screen>
  );
}

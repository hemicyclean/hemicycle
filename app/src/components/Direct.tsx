import * as WebBrowser from 'expo-web-browser';
import { Pressable, Text, View } from 'react-native';
import { maintenantParis, useDirect, VIDEO_DIRECT, type EnDirect } from '@/data/direct';
import { formatJour, minutes, useData } from '@/data/store';
import { F, useTheme } from '@/theme';
import { go } from './items';
import { Card, Dot, Grow, Icon, Kicker, Row, T1, T2, T3 } from './ui';

export const regarderDirect = () => WebBrowser.openBrowserAsync(VIDEO_DIRECT);

/** La séance est-elle en train de siéger ? D'après l'agenda du jour et l'heure de Paris. */
export function useSeanceEnCours() {
  const { data } = useData();
  const n = maintenantParis();
  const seances = data.agenda.filter((e) => e.organe === 'seance' && e.date === n.date).sort((a, b) => minutes(a.heure) - minutes(b.heure));
  const commencees = seances.filter((e) => minutes(e.heure) <= n.minutes);
  const courante = commencees[commencees.length - 1];
  const siege = !!courante && n.minutes - minutes(courante.heure) < 300;
  const prochaine = data.agenda.find((e) => e.organe === 'seance' && (e.date > n.date || (e.date === n.date && minutes(e.heure) > n.minutes)));
  return { siege, courante, prochaine };
}

function Progression({ d, sombre }: { d: EnDirect; sombre?: boolean }) {
  const c = useTheme();
  if (!d.total) return null;
  const pct = Math.round((d.examines / d.total) * 100);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: sombre ? '#ffffff26' : c.soft, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 8, backgroundColor: '#E67E22' }} />
      </View>
      <Text style={{ fontFamily: F.ui7, fontSize: 13, color: sombre ? '#C9D1E6' : c.ink2 }}>{`${d.examines} amendements examinés sur ${d.total} · ${d.total - d.examines} restants`}</Text>
    </View>
  );
}

/** Carte « en direct de l'hémicycle » : texte, article et amendement en discussion, vidéo. */
export function CarteSeance() {
  const { data } = useData();
  const direct = useDirect();
  const { siege, courante, prochaine } = useSeanceEnCours();
  // eLiasse donne le dernier texte appelé en séance. S'il est marqué « Terminé », ce n'est plus
  // celui qui est discuté : on s'en tient alors à l'ordre du jour officiel de la séance.
  const s = direct.seance?.examenEnCours ? direct.seance : null;
  const termine = direct.seance && !direct.seance.examenEnCours ? direct.seance : null;
  const dossier = s?.dossier;
  const titre = s?.texteLibelle ?? (siege ? courante?.objet : null) ?? 'Séance publique';
  const odj = siege && !s ? (courante?.points ?? []).filter((p) => p !== courante?.objet) : [];
  const blanc = '#fff';
  return (
    <View style={{ backgroundColor: '#14213D', borderRadius: 22, padding: 20, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Dot color={siege ? '#FF5252' : '#8C96B4'} />
          <Kicker color={siege ? '#FF8A80' : '#C9D1E6'}>{siege ? 'En séance maintenant' : 'Hémicycle'}</Kicker>
        </View>
        {direct.majA ? <Text style={{ fontFamily: F.ui6, fontSize: 12, color: '#8C96B4' }}>{`À jour ${direct.majA.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`}</Text> : null}
      </View>

      {siege || s ? (
        <>
          <Text style={{ fontFamily: F.serifX, fontSize: 25, lineHeight: 29, color: blanc }}>{titre}</Text>
          {siege && courante && !s ? <Text style={{ fontFamily: F.ui6, fontSize: 15, color: '#C9D1E6' }}>{`Séance ouverte à ${courante.heure}`}</Text> : null}
          {odj.length ? (
            <View style={{ gap: 4 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, color: '#FFB74D', textTransform: 'uppercase' }}>Ensuite à l’ordre du jour</Text>
              {odj.slice(0, 5).map((p) => <Text key={p} style={{ fontFamily: F.ui6, fontSize: 14, lineHeight: 19, color: '#E3E7F2' }}>{`• ${p}`}</Text>)}
            </View>
          ) : null}
          {termine && siege ? <Text style={{ fontFamily: F.ui6, fontSize: 13, color: '#8C96B4' }}>{`Examen des amendements terminé : ${termine.texteLibelle}`}</Text> : null}
          {s?.amendement ? (
            <View style={{ backgroundColor: '#ffffff14', borderRadius: 14, padding: 12, gap: 3 }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 12, letterSpacing: 0.8, color: '#FFB74D', textTransform: 'uppercase' }}>{siege ? 'En discussion' : 'Dernier amendement appelé'}</Text>
              <Text style={{ fontFamily: F.ui7, fontSize: 16, color: blanc }}>{`${s.amendement.article ? s.amendement.article + ' · ' : ''}amendement n° ${s.amendement.numero}`}</Text>
              <Text style={{ fontFamily: F.ui6, fontSize: 14, color: '#C9D1E6' }}>{`${s.amendement.auteur}${s.amendement.sort ? ' · ' + s.amendement.sort.toLowerCase() : ''}`}</Text>
            </View>
          ) : null}
          {s ? <Progression d={s} sombre /> : null}
        </>
      ) : (
        <Text style={{ fontFamily: F.serifX, fontSize: 23, lineHeight: 27, color: blanc }}>Pas de séance en ce moment</Text>
      )}

      {!siege && prochaine ? (
        <Text style={{ fontFamily: F.ui7, fontSize: 15, color: '#C9D1E6' }}>{`Prochaine séance : ${formatJour(prochaine.date, maintenantParis().date).toLowerCase()} à ${prochaine.heure} · ${prochaine.objet}`}</Text>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Pressable accessibilityRole="button" onPress={regarderDirect} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: siege ? '#C62828' : '#ffffff22', borderRadius: 20, paddingHorizontal: 15, minHeight: 40 }}>
          <Icon name="play" size={14} color={blanc} width={2.4} />
          <Text style={{ fontFamily: F.ui8, fontSize: 14, color: blanc }}>{siege ? 'Regarder en direct' : 'Vidéos de l’Assemblée'}</Text>
        </Pressable>
        {dossier ? (
          <Pressable accessibilityRole="button" onPress={() => go(`/texte/${dossier}`)} style={{ backgroundColor: blanc, borderRadius: 20, paddingHorizontal: 15, minHeight: 40, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.ui8, fontSize: 14, color: '#14213D' }}>Le texte →</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={{ fontFamily: F.ui6, fontSize: 11, color: '#8C96B4' }}>{direct.erreur ?? 'Source : eLiasse, Assemblée nationale · actualisé toutes les 30 secondes'}</Text>
    </View>
  );
}

/** Examens en cours dans les commissions, avec la couleur de chaque commission. */
export function CommissionsEnDirect() {
  const c = useTheme();
  const { data } = useData();
  const { commissions } = useDirect();
  if (!commissions.length) return <Card><T2 style={{ padding: 18 }}>Aucun examen d’amendements en cours dans les commissions.</T2></Card>;
  return (
    <Card>
      {commissions.map((d, i) => {
        const o = data.organes[d.organe];
        return (
          <Row key={d.organe + d.texteNumero} last={i === commissions.length - 1} style={{ alignItems: 'flex-start' }} onPress={d.dossier ? () => go(`/texte/${d.dossier}`) : undefined} label={d.texteLibelle}>
            <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: o?.couleur ?? c.mut }} />
            <Grow gap={4}>
              <Kicker color={o?.couleur ?? c.mut}>{o?.court ?? o?.nom ?? 'Commission'}</Kicker>
              <T1>{d.texteLibelle}</T1>
              {d.amendement ? <T2>{`${d.amendement.article ? d.amendement.article + ' · ' : ''}amendement ${d.amendement.numero}${d.amendement.sort ? ' · ' + d.amendement.sort.toLowerCase() : ''}`}</T2> : null}
              <Progression d={d} />
            </Grow>
          </Row>
        );
      })}
    </Card>
  );
}

export function SourceDirect() {
  return <T3>Le direct vient d’eLiasse, l’outil officiel de l’Assemblée nationale qui suit les amendements au fil de la discussion.</T3>;
}

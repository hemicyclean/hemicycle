import { useMemo, useState } from 'react';
import { Image, Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { normaliser, useData } from '@/data/store';
import type { Depute } from '@/data/types';
import { F, useTheme } from '@/theme';
import { go } from './items';
import { Grow, Icon, Row, T1, T2 } from './ui';

/** Photo officielle du député ; à défaut, ses initiales sur la couleur de son groupe. */
export function Portrait({ d, size = 44 }: { d: Depute; size?: number }) {
  const { data } = useData();
  const [erreur, setErreur] = useState(false);
  const couleur = data.groupes.find((g) => g.id === d.groupe)?.couleur ?? '#5D6D7E';
  const initiales = d.nom.split(/[\s-]+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: couleur, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: couleur }}>
      {d.photo && !erreur ? (
        <Image source={{ uri: d.photo }} onError={() => setErreur(true)} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      ) : (
        <Text style={{ fontFamily: F.ui8, fontSize: size * 0.36, color: '#fff' }}>{initiales}</Text>
      )}
    </View>
  );
}

export function DeputeRow({ d, last, onPress, right }: { d: Depute; last?: boolean; onPress?: () => void; right?: React.ReactNode }) {
  const { data } = useData();
  const g = data.groupes.find((x) => x.id === d.groupe);
  return (
    <Row last={last} onPress={onPress ?? (() => go(`/depute/${d.id}`))} label={d.nom}>
      <Portrait d={d} />
      <Grow>
        <T1 style={{ fontSize: 16 }}>{d.nom}</T1>
        <T2>{`${g?.abrege || g?.nom || 'Non inscrit'} · ${d.circonscription}`}</T2>
      </Grow>
      {right ?? <Icon name="next" size={18} />}
    </Row>
  );
}

export function ChampRecherche({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (s: string) => void; placeholder: string; autoFocus?: boolean }) {
  const c = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: 12, minHeight: 48 }}>
      <Icon name="search" size={18} color={c.mut} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.mut} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing"
        returnKeyType="search" submitBehavior="blurAndSubmit" autoFocus={autoFocus} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        accessibilityLabel={placeholder} style={{ flex: 1, fontFamily: F.ui, fontSize: 16, color: c.ink, paddingVertical: 10 }} />
      {value && Platform.OS !== 'ios' ? <Pressable accessibilityLabel="Effacer" hitSlop={10} onPress={() => onChange('')}><Text style={{ fontFamily: F.ui8, fontSize: 18, color: c.mut }}>×</Text></Pressable> : null}
      {focus ? <Pressable accessibilityRole="button" accessibilityLabel="Fermer le clavier" hitSlop={8} onPress={() => Keyboard.dismiss()}><Text style={{ fontFamily: F.ui7, fontSize: 14, color: c.acc }}>OK</Text></Pressable> : null}
    </View>
  );
}

/** Filtre les députés par nom, département, numéro de département ou groupe. */
export function useRechercheDeputes(q: string, max = 30) {
  const { data } = useData();
  return useMemo(() => {
    const n = normaliser(q.trim());
    if (!n) return [];
    const mots = n.split(/\s+/);
    return data.deputes.filter((d) => {
      const g = data.groupes.find((x) => x.id === d.groupe);
      const h = normaliser(`${d.nom} ${d.departement ?? ''} ${d.numDepartement ?? ''} ${d.circonscription} ${g?.abrege ?? ''} ${g?.nom ?? ''} ${data.organes[d.commission]?.nom ?? ''} ${data.organes[d.commission]?.court ?? ''} ${d.qualiteCommission ?? ''} ${d.qualiteGroupe ?? ''}`);
      return mots.every((m) => h.includes(m));
    }).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).slice(0, max);
  }, [q, data.deputes, data.groupes, data.organes, max]);
}

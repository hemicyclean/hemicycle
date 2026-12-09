import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type TextStyle } from 'react-native';
import { NOTIONS, notion, type Notion } from '@/data/glossaire';
import { F, useTheme } from '@/theme';
import { go } from './items';
import { SCHEMAS } from './Schemas';
import { T1 } from './ui';

/** Panneau d'explication d'une notion, sans quitter la page. */
export function PanneauNotion({ n, onClose }: { n: Notion | null; onClose: () => void }) {
  const c = useTheme();
  const Schema = n ? SCHEMAS[n.cle] : undefined;
  return (
    <Modal visible={!!n} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={onClose} accessibilityLabel="Fermer" />
      {n ? (
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '82%' }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 12, paddingBottom: 36 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.line }} />
            <Text style={{ fontFamily: F.serifX, fontSize: 22, color: c.ink }}>{n.titre}</Text>
            <T1 style={{ fontSize: 16, lineHeight: 23 }}>{n.express}</T1>
            {Schema ? <Schema /> : null}
            <Pressable accessibilityRole="link" onPress={() => { onClose(); go(`/comprendre/${n.cle}`); }}>
              <Text style={{ fontFamily: F.ui8, fontSize: 14, color: c.acc }}>Pour aller plus loin et documents officiels →</Text>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}
    </Modal>
  );
}

/**
 * Texte dont les termes parlementaires sont soulignés et explicables d'un geste.
 * Chaque notion n'est soulignée qu'à sa première occurrence.
 */
export function TexteExplique({ texte, style, max = 4 }: { texte: string; style?: TextStyle; max?: number }) {
  const c = useTheme();
  const [ouverte, setOuverte] = useState<Notion | null>(null);
  const morceaux: { t: string; n?: Notion }[] = [];
  let reste = texte;
  let trouvees = 0;
  // Découpe : on cherche, à chaque tour, la notion qui apparaît le plus tôt dans le reste du texte.
  const dejaVues = new Set<string>();
  while (reste && trouvees < max) {
    let meilleur: { i: number; l: number; n: Notion } | null = null;
    for (const n of NOTIONS) {
      if (dejaVues.has(n.cle)) continue;
      const m = reste.match(n.motif);
      if (m && m.index != null && m[0].length > 2 && (!meilleur || m.index < meilleur.i)) meilleur = { i: m.index, l: m[0].length, n };
    }
    if (!meilleur) break;
    morceaux.push({ t: reste.slice(0, meilleur.i) });
    morceaux.push({ t: reste.slice(meilleur.i, meilleur.i + meilleur.l), n: meilleur.n });
    dejaVues.add(meilleur.n.cle);
    reste = reste.slice(meilleur.i + meilleur.l);
    trouvees++;
  }
  morceaux.push({ t: reste });
  return (
    <>
      <Text style={[{ fontFamily: F.ui6, fontSize: 15, lineHeight: 21, color: c.ink }, style]}>
        {morceaux.map((m, i) => m.n ? (
          <Text key={i} accessibilityRole="button" accessibilityHint="Explique ce terme" onPress={() => setOuverte(m.n!)}
            style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: c.acc, color: c.acc }}>{m.t}</Text>
        ) : <Text key={i}>{m.t}</Text>)}
      </Text>
      <PanneauNotion n={ouverte} onClose={() => setOuverte(null)} />
    </>
  );
}

/** Bouton qui ouvre directement l'explication d'une notion dans un panneau. */
export function BoutonNotion({ cle, libelle }: { cle: string; libelle?: string }) {
  const c = useTheme();
  const [o, setO] = useState(false);
  const n = notion(cle);
  if (!n) return null;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setO(true)} hitSlop={6} style={{ alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, backgroundColor: c.acc + '18' }}>
        <Text style={{ fontFamily: F.ui8, fontSize: 13, color: c.acc }}>{libelle ?? n.titre}</Text>
      </Pressable>
      <PanneauNotion n={o ? n : null} onClose={() => setO(false)} />
    </>
  );
}

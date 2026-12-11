/** Dossiers d'actualité, recalculés dès qu'une source change (dérouleur, scrutins, veille). */
import { useMemo } from 'react';
import { lireAnnonces, type AnnonceMotions } from './annonces';
import { maintenantParis, useDirect, useScrutinsRecents, useStatutSeance } from './direct';
import { construireDossiers, type Hierarchie } from './dossiersActu';
import { useData } from './store';
import { useAlertesVeille, useEngagementsVeille } from './veille';

export function useDossiersActu(): Hierarchie {
  const { data } = useData();
  const d = useDirect();
  const recents = useScrutinsRecents();
  const veille = useAlertesVeille();
  const engagements = useEngagementsVeille();
  const st = useStatutSeance();
  const motionEnDiscussion = st.etat === 'en-cours' && /motions? de censure/i.test(`${st.enDiscussion?.texte ?? ''} ${st.enDiscussion?.ligne ?? ''}`);
  const auj = maintenantParis().date;
  return useMemo(() => {
    const annonces = [...lireAnnonces(d.derouleur), ...veille.map((a) => (a as { annonce?: AnnonceMotions }).annonce).filter((a): a is AnnonceMotions => !!a)];
    const uniques = [...new Map(annonces.map((a) => [a.cle, a])).values()];
    return construireDossiers(data, recents, uniques, auj, veille, motionEnDiscussion, engagements);
  }, [data, d.derouleur, recents, veille, auj, motionEnDiscussion, engagements]);
}

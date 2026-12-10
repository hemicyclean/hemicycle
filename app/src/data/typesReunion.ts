import type { TypeOrgane } from './types';

/** Nature d'une réunion : libellé, pictogramme et couleur, identiques dans toute l'appli. */
export const TYPES_REUNION: Record<TypeOrgane, { libelle: string; icone: string; couleur: string }> = {
  seance: { libelle: 'Séance publique', icone: 'hemi', couleur: '#C0392B' },
  permanente: { libelle: 'Commission permanente', icone: 'users', couleur: '#1F3A93' },
  speciale: { libelle: 'Commission spéciale', icone: 'users', couleur: '#1F3A93' },
  cmp: { libelle: 'Commission mixte paritaire', icone: 'link', couleur: '#7D3C98' },
  enquete: { libelle: 'Commission d’enquête', icone: 'loupe', couleur: '#B9770E' },
  amitie: { libelle: 'Groupe d’amitié', icone: 'globe', couleur: '#16A085' },
  etudes: { libelle: 'Groupe d’études', icone: 'doc', couleur: '#5D6D7E' },
  delegation: { libelle: 'Délégation', icone: 'doc', couleur: '#5D6D7E' },
  mission: { libelle: 'Mission d’information', icone: 'loupe', couleur: '#5D6D7E' },
  office: { libelle: 'Office parlementaire', icone: 'doc', couleur: '#5D6D7E' },
  conference: { libelle: 'Conférence des présidents', icone: 'cal', couleur: '#5D6D7E' },
  autre: { libelle: 'Autre réunion', icone: 'cal', couleur: '#5D6D7E' },
};
export const typeReunion = (organe: string, organes: Record<string, { type?: TypeOrgane; court?: string }>) =>
  TYPES_REUNION[organe === 'seance' ? 'seance' : organes[organe]?.type ?? (organes[organe]?.court === 'CMP' ? 'cmp' : 'autre')];

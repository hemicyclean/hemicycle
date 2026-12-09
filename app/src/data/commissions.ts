/** Rôle des huit commissions permanentes (domaines fixés par l'article 36 du Règlement de l'Assemblée). */
export const ROLES: [RegExp, string][] = [
  [/culturelles/i, 'Enseignement et recherche, jeunesse, sports, culture, audiovisuel et communication, propriété intellectuelle.'],
  [/économiques/i, 'Agriculture et pêche, énergie et industrie, innovation, consommation, commerce, communications électroniques, tourisme, urbanisme et logement.'],
  [/étrangères/i, 'Politique étrangère et européenne, traités et accords internationaux, organisations internationales, coopération et développement, francophonie.'],
  [/sociales/i, 'Emploi et travail, formation professionnelle, santé, solidarité, personnes âgées et handicapées, famille, protection sociale et budget de la Sécurité sociale.'],
  [/défense/i, 'Organisation de la défense, programmation militaire, personnels civils et militaires, gendarmerie, industries d’armement, anciens combattants.'],
  [/développement durable/i, 'Aménagement du territoire, transports et infrastructures, construction, environnement, mer, chasse.'],
  [/finances/i, 'Recettes et dépenses de l’État, lois de finances et contrôle de leur exécution, fiscalité, conjoncture économique, banque et assurances, participations de l’État.'],
  [/lois/i, 'Constitution et lois organiques, droit électoral, libertés publiques, sécurité, justice et droit civil, commercial et pénal, fonction publique, collectivités territoriales.'],
];
export const roleDe = (nom: string) => ROLES.find(([re]) => re.test(nom))?.[1];
/** Ordre d'affichage des fonctions au sein du bureau d'une commission. */
export const rangFonction = (q?: string) => (!q ? 9 : /^pr[ée]sident/i.test(q) ? 0 : /rapporteur g/i.test(q) ? 1 : /vice/i.test(q) ? 2 : /secr/i.test(q) ? 3 : 5);

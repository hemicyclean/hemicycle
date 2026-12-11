/** Détail d'un scrutin public (fichier scrutins/<numero>.json) et nature des votes. */
export interface DetailScrutin {
  id: string; numero: number; date: string; objet: string; type: string; resultat: string; categorie: string; dossier: string; titreDossier: string; demandeur: string;
  votants: number; exprimes: number; requis: number; pour: number; contre: number; abstention: number; url: string;
  groupes: { groupe: string; membres: number; position: string; pour: number; contre: number; abstention: number; nonVotants: number; pours: string[]; contres: string[]; abstentions: string[]; nonVotantsListe: string[] }[];
}
export const NATURES: Record<string, [string, string]> = {
  ensemble: ['Vote sur l’ensemble d’un texte', 'Les députés se prononcent sur le texte entier, tel qu’il résulte des débats.'],
  article: ['Vote sur un article', 'Les députés adoptent ou suppriment un article du texte. Ce n’est pas le vote sur le texte entier.'],
  amendement: ['Vote sur un amendement', 'Les députés se prononcent sur une proposition de modification. Voter contre un amendement n’est pas voter contre le texte.'],
  motion: ['Vote sur une motion de procédure', 'Par exemple une motion de rejet préalable ou de renvoi en commission.'],
  censure: ['Motion de censure', 'Seuls les votes pour la censure sont comptés ; il faut la majorité absolue des députés en exercice pour renverser le Gouvernement.'],
  autre: ['Autre vote', 'Résolution, déclaration du Gouvernement ou vote de procédure.'],
};


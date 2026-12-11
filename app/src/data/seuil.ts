/**
 * Seuil d'adoption d'une motion de censure : majorité absolue des membres COMPOSANT l'Assemblée
 * (article 49 de la Constitution), c'est-à-dire des sièges pourvus, pas des 577 sièges.
 * 577 sièges pourvus → 289 ; 574 députés en exercice (3 sièges vacants) → 288.
 * Calculé à partir de la liste officielle des députés en exercice : jamais une valeur fixe.
 */
export const seuilCensure = (membres: number) => {
  // Garde-fou : une liste manifestement incomplète (moins de 500 députés) ne doit pas abaisser le seuil.
  const m = membres >= 500 && membres <= 577 ? membres : 577;
  return Math.floor(m / 2) + 1;
};

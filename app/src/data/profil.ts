/**
 * Outils de personnalisation : centres d'intérêt, député de sa circonscription à partir du code
 * postal, député « en cours » pour un collaborateur. Choisir un député personnalise l'interface :
 * ce n'est pas une vérification d'identité.
 */
import { useData } from './store';
import CP_CIRCO from './cpCirco.json';
import type { Depute } from './types';

/** Centres d'intérêt proposés au citoyen, avec les mots qui permettent de repérer les textes liés. */
export const THEMES_INTERET: { cle: string; libelle: string; motif: RegExp }[] = [
  { cle: 'retraites', libelle: 'Retraites', motif: /retraite|pension de (?:retraite|vieillesse|réversion)|minimum vieillesse|âge légal/i },
  { cle: 'pouvoir-achat', libelle: 'Pouvoir d’achat', motif: /pouvoir d.achat|prix|salaire|smic|carburant|loyer|consommat/i },
  { cle: 'immigration', libelle: 'Immigration', motif: /immigr|étranger|asile|nationalit|titre de séjour/i },
  { cle: 'ecole', libelle: 'École et éducation', motif: /école|scolaire|éducation|enseign|élève|universit|étudiant/i },
  { cle: 'sante', libelle: 'Santé', motif: /santé|hôpita|médic|soins|maladie|sécurité sociale|patient/i },
  { cle: 'logement', libelle: 'Logement', motif: /logement|locatai|loyer|habitat|copropriét|rénovation (?:énergétique )?des (?:logements|bâtiments)|HLM|bailleur/i },
  { cle: 'securite', libelle: 'Sécurité et justice', motif: /sécurité|police|gendarm|justice|pénal|délinqu|prison|terror/i },
  { cle: 'environnement', libelle: 'Environnement et climat', motif: /environnement|climat|biodiversit|pollution|forêt|eau|déchet|énergie/i },
  { cle: 'agriculture', libelle: 'Agriculture', motif: /agricult|agricole|paysan|élevage|alimentation|pêche/i },
  { cle: 'travail', libelle: 'Travail et emploi', motif: /travail|emploi|chômage|salari|entreprise|dirigeant/i },
  { cle: 'budget', libelle: 'Impôts et budget', motif: /finances|budget|impôt|fiscal|taxe|dette/i },
  { cle: 'numerique', libelle: 'Numérique', motif: /numérique|internet|données|intelligence artificielle|réseaux sociaux|cyber/i },
  { cle: 'defense', libelle: 'Défense', motif: /défense|armée|militaire/i },
  { cle: 'culture', libelle: 'Culture', motif: /culture|cinéma|audiovisuel|patrimoine|presse|sport/i },
  { cle: 'famille', libelle: 'Famille et égalité', motif: /famille|enfant|parent|égalité|femmes|violences|handicap/i },
  { cle: 'territoires', libelle: 'Territoires et outre-mer', motif: /collectivit|commune|outre-mer|ruralit|territoire|Corse|Calédonie/i },
];
export const correspondInterets = (titre: string, interets: string[] = []) => THEMES_INTERET.filter((t) => interets.includes(t.cle) && t.motif.test(titre));

/** Département d'un code postal (Corse : 2A et 2B possibles ; outre-mer : trois chiffres). */
export function departementsDuCodePostal(cp: string): string[] {
  const x = cp.replace(/\s/g, '');
  if (!/^\d{5}$/.test(x)) return [];
  if (x.startsWith('97') || x.startsWith('98')) return [x.slice(0, 3)];
  if (x.startsWith('20')) return ['2A', '2B'];
  return [x.slice(0, 2)];
}
const sansZero = (s?: string) => (s ?? '').replace(/^0+(?=\d)/, '');
/**
 * Député(s) d'un code postal : table officielle communes → circonscriptions (ministère de l'Intérieur,
 * découpage de 2010 toujours en vigueur) croisée avec la base des codes postaux de La Poste.
 * Un seul député dans 84 % des cas ; sinon, les seuls députés possibles (grandes villes découpées).
 */
export function deputesDuCodePostal(cp: string, deputes: Depute[]): { deputes: Depute[]; exact: boolean } {
  const x = cp.replace(/\s/g, '');
  const circos = (CP_CIRCO as Record<string, string[]>)[x];
  if (circos?.length) {
    const l = deputes.filter((d) => circos.includes(`${sansZero(d.numDepartement)}-${sansZero(d.numCirco)}`)).sort((a, b) => Number(a.numCirco ?? 0) - Number(b.numCirco ?? 0));
    if (l.length) return { deputes: l, exact: l.length === 1 };
  }
  const deps = departementsDuCodePostal(x).map(sansZero);
  return { deputes: deputes.filter((d) => deps.includes(sansZero(d.numDepartement))).sort((a, b) => Number(a.numCirco ?? 0) - Number(b.numCirco ?? 0)), exact: false };
}

/** Député sur lequel un collaborateur se concentre (« tous » par défaut), mémorisé dans son profil. */
export function useFocusCollaborateur() {
  const { profil, prefs, reglerPref, data } = useData();
  const ids = profil?.type === 'collaborateur' ? profil.deputes : profil?.type === 'depute' ? profil.deputes.slice(0, 1) : [];
  const brut = typeof prefs.focus === 'string' && ids.includes(prefs.focus) ? prefs.focus : 'tous';
  const focus = ids.length === 1 ? ids[0] : brut;
  const deputes = ids.map((id) => data.deputes.find((d) => d.id === id)).filter((d): d is Depute => !!d);
  return {
    deputes, focus, choisir: (id: string) => reglerPref('focus', id),
    /** Députés concernés par la vue courante. */
    actifs: focus === 'tous' ? deputes : deputes.filter((d) => d.id === focus),
  };
}

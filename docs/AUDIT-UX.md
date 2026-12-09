# Audit UX d'Hémicycle — 10 décembre 2026

Version auditée : branche `sauvegarde-v1-2026-12-09`. Méthode : parcours complets d'un citoyen, d'un collaborateur et d'un député, sur un écran de téléphone de 390 px, avec les données réelles. Pour chaque écran, cinq questions : est-ce que l'utilisateur comprend tout de suite, sait-il où toucher, peut-il obtenir sa réponse plus vite, un graphique serait-il plus clair, un néophyte comprendrait-il ?

## Constats par écran

| Écran | Points forts | Problèmes | Décision |
|---|---|---|---|
| Accueil | Carte de séance claire et sourcée, « À la une » hiérarchisé | Rien de personnel en tête ; la journée à venir n'est pas résumée | Programme du jour en « stories » autour de l'avatar ; accès direct à la recherche |
| Direct | Séance et commissions séparées | Fil chronologique dense, sans visuel | Les votes ouvrent une fiche de scrutin avec l'hémicycle |
| Fiche texte | Parcours, chronologie, votes | L'essentiel arrive tard ; « quand sera-t-il voté ? » n'est pas mis en avant ; parcours théorique identique pour tous ; pas d'explication des étapes | Ordre en 9 sections, frise réelle et cliquable, bloc « Quand sera-t-il voté ? » |
| Fiche député | Identité, votes complets | Liste de scrutins très longue sur la fiche ; aucune donnée d'activité (amendements, questions) ; noms des collaborateurs seulement | Tableau de bord avec indicateurs cliquables ; votes déplacés dans « Consulter ses votes » ; sujets de travail |
| Votes d'un député | Filtres, méthode expliquée | Impossible de distinguer un vote sur l'ensemble d'un texte d'un vote sur un amendement | Filtre par nature du vote (ensemble, article, amendement, motion, censure) |
| Qui défend quoi | Positions constatées | Liste textuelle, aucun visuel, pas de détail par groupe | Schéma de l'hémicycle par scrutin, vue par groupe avec les députés |
| Annuaire | Recherche efficace | Difficile à trouver (caché dans le profil) | Accessible depuis la recherche, l'accueil et les suivis ; recherche par commission et fonction |
| Commissions | Fiche avec réunions et replays | Pas d'annuaire, pas de rôle expliqué, pas de membres | Annuaire des commissions avec rôle, membres, réunions, textes, replays |
| Mes suivis | Recherche globale | Trop de blocs (8 catégories, 3 rangées de suggestions) ; on ne voit pas d'un coup d'œil ce qui est nouveau | Une liste unique « Mes suivis », triée par nouveauté ; ajout par la recherche ; suggestions repliées |
| Agenda | Jour / semaine / mois, calendriers | Pas de filtre par commission précise | Sélecteur de commission (suivies, de mon député, toutes) |
| Recherche | Tolère les accents | Recherche par écran, pas de recherche globale ; aucune compréhension des questions | Écran de recherche unique, résultats par catégorie, questions courantes comprises |
| Explications | Procédures sourcées | Pas de schémas ; on quitte la page pour comprendre un mot | Schémas (CMP, 49.3, navette) ; termes expliqués dans un panneau sans quitter la page |

## Parcours testés

- **Citoyen** : « Que se passe-t-il aujourd'hui ? » → accueil (carte de séance) → « Comprendre » → fiche pédagogique. Avant : 2 gestes, mais la fiche est textuelle. Après : schéma et termes expliqués sur place.
- **Collaborateur** : « Quels amendements mon député a-t-il déposés, et où en sont-ils ? » → avant : impossible. Après : fiche député → indicateur « Amendements » → liste filtrée.
- **Député** : « Quel est mon programme aujourd'hui ? » → avant : agenda filtré à la main. Après : stories du jour depuis l'avatar.
- **Tout public** : « Textes sur lesquels tel député a voté contre » → avant : des centaines d'amendements mélangés. Après : recherche comprise, ou filtre « Votes sur l'ensemble des textes » + « Contre ».

## Limites connues (données)

- Présence physique en hémicycle : aucune donnée officielle fiable ne la mesure ; non affichée.
- Déclarations et arguments des groupes : non publiés en données structurées ; seules les positions constatées dans les votes sont montrées.
- Agenda personnel non public d'un député : non disponible, jamais inventé.
- Notifications : préférences enregistrées, envoi non encore en service.

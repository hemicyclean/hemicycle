# Audit des parcours par profil (10 décembre 2026)

## Constats avant modification

| Parcours | Difficulté constatée | Correction |
|---|---|---|
| Inscription | « Qui êtes-vous ? » ne demandait rien d'autre que le type ; aucune différence ensuite hormis deux suivis automatiques. | Étape 2 propre à chaque profil : prénom, code postal et centres d'intérêt (citoyen) ; fiche officielle avec photo, groupe, circonscription et commission (député) ; prénom et plusieurs députés (collaborateur). |
| Accueil | Même page pour tous ; le bloc « Mon espace » arrivait après la séance, « À la une » et les nouveautés. | Salutation personnelle, puis l'espace du profil en premier : commission et amendements (député), sélecteur de députés et une carte par député (collaborateur), journée expliquée, sujets et député de la circonscription (citoyen). |
| Navigation | Cinq onglets identiques pour tous, dont « Assistant » qui n'affichait qu'un message « Bientôt ». Recherche seulement en haut de l'écran. | Menu propre à chaque profil (cinq onglets) ; « Mon activité » et « Mes députés » pour les professionnels, « Comprendre » et « Rechercher » pour le citoyen. L'Assistant revient quand il sera fonctionnel. |
| Swipe Agenda | Jusqu'à 15 diapositives pour tous ; trop détaillé pour un professionnel. | Briefing professionnel en 3 à 4 diapositives (horaires, séance, amendements à défendre, votes et changements), photo du député concerné, choix « Tous / un député ». Le briefing pédagogique reste pour le citoyen, avec les positions des groupes et les conséquences. |
| Lisibilité | Couleurs de commissions et de groupes (bleus marine #14213D, #1B4F72, #1F3A93…) utilisées telles quelles pour du texte : illisibles en mode sombre ; jaune trop pâle en mode clair. | Fonction `lisible()` : éclaircit ou fonce chaque couleur d'entité jusqu'à un contraste de 4,5:1 avec le fond, en gardant sa teinte. Appliquée aux surtitres, textes secondaires, libellés de commission, pictogrammes de réunion et statuts. |
| Priorités | Commissions en direct dans un ordre arbitraire. | Les commissions de mes députés et mes commissions suivies d'abord, marquées « suivie ». |
| Avatar | Initiale « D » ou « C ». | Photo officielle du député, ou celle du député sélectionné par le collaborateur (avec le nombre de députés) ; cercle agrandi. |

## Principes conservés
- Choisir un député personnalise l'interface : ce n'est pas une vérification d'identité (rappelé à l'écran).
- Aucune réunion n'est présentée comme une obligation de présence : l'agenda officiel ne le dit pas.
- Les suivis automatiques reposent sur les fonctions officielles (commission, textes déposés, séance) et restent modifiables.

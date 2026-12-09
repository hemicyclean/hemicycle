# Hémicycle

Application mobile (iPhone et Android) pour suivre l’Assemblée nationale : ce qui est examiné, où en est chaque texte, les votes, l’agenda et les commissions.

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `app/` | L’application, construite avec Expo (React Native). Voir `app/README.md`. |
| `collecte/` | Le module qui transforme l’open data de l’Assemblée nationale en un fichier lu par l’application. |
| `.github/workflows/` | Les tâches automatiques : collecte des données toutes les 30 minutes, vérifications à chaque envoi de code. |
| `prototype/` | Le prototype V1.0 figé (une page HTML) et son test, comme référence de conception. |

## Comment circulent les données

1. Toutes les 30 minutes (de 6h à minuit), GitHub Actions télécharge l’open data de l’Assemblée nationale (17e législature) : députés et organes, agenda, scrutins, dossiers législatifs.
2. `collecte/build.mjs` les transforme en un seul fichier, `hemicycle.json`.
3. Ce fichier est publié dans la branche `donnees` du dépôt.
4. L’application le télécharge à l’adresse :
   `https://raw.githubusercontent.com/hemicyclean/hemicycle/donnees/hemicycle.json`
   Si le fichier n’est pas disponible, elle affiche les données de démonstration.

Pour lancer la collecte à la main : onglet **Actions** → **Collecte des données de l’Assemblée** → **Run workflow**.

## Source des données

Open data de l’Assemblée nationale (data.assemblee-nationale.fr), sous Licence Ouverte. Les flashs du fil sont générés à partir de faits (scrutins, réunions, dépôts), sans commentaire éditorial. Les décryptages et les positions rédigées seront relus avant publication.

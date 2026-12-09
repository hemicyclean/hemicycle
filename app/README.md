# Hémicycle — application mobile

Application iPhone et Android de suivi de l’Assemblée nationale, construite avec **Expo** (React Native, SDK 58) et **Expo Router**.
Elle reprend à l’identique la direction artistique du prototype V1.0 : Newsreader pour les titres, Inter Tight pour l’interface, et les six couleurs de l’hémicycle.

## Où en est le projet

| Étape | Contenu | État |
|---|---|---|
| 1 | Socle de l’appli : design, navigation, accueil, fil en direct, fiches texte (vue d’ensemble, parcours, votes, positions), décryptages, agenda, pages commission, suivis | **Fait** (données de démonstration) |
| 2 | Collecte automatique de l’open data de l’Assemblée (GitHub Actions) vers un fichier JSON ; branchement de l’appli dessus ; articles et amendements | À faire |
| 3 | Comptes et profils (citoyen, collaborateur, député, journaliste), notifications push | À faire |
| 4 | Assistant IA sur les vraies données, décryptages relus | À faire |
| 5 | Publication sur l’App Store et Google Play (EAS Build, sans Xcode en local) | À faire |

## Organisation du code

```
src/
  app/                 écrans (un fichier = une route)
    _layout.tsx        racine : polices, données, navigation
    (tabs)/            onglets : Accueil, Direct, Assistant, Suivis, Agenda
    texte/[id].tsx     fiche législative
    decryptage/[id].tsx
    organe/[id].tsx    commission ou hémicycle
    +not-found.tsx     toute adresse inconnue ramène à l’accueil
  components/          composants d’interface (ui.tsx, items.tsx, TabBar.tsx)
  data/
    types.ts           modèle de données (le format que produira la collecte)
    demo.ts            données de démonstration (fictives)
    store.tsx          chargement des données, suivis enregistrés sur le téléphone
  theme/               couleurs (clair et sombre) et polices
scripts/web-relatif.mjs  rend l’aperçu web autonome (chemins relatifs)
```

## Brancher les vraies données (étape 2)

L’appli lit les données de démonstration tant que la variable `EXPO_PUBLIC_DATA_URL` n’est pas définie.
Une fois la collecte en place, il suffira d’indiquer l’adresse du fichier JSON produit (même format que `src/data/types.ts`) :

```
EXPO_PUBLIC_DATA_URL=https://…/hemicycle.json
```

## Commandes

Ces commandes nécessitent Node.js. Elles peuvent tourner dans un environnement en ligne (par exemple GitHub Codespaces), sans rien installer sur l’ordinateur.

```bash
npm install
npx expo start          # puis scanner le QR code avec l’appli Expo Go sur le téléphone
npm run typecheck       # vérification TypeScript
npx expo export --platform web && node scripts/web-relatif.mjs dist   # aperçu web
```

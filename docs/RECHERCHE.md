# Recherche intelligente d'Hémicycle

## Ce qui tourne
- **Moteur** (`app/src/data/moteur.ts`) : comprend la demande (sujets et synonymes, sigles, fautes, périodes, statuts, député nommé ou « mon député », commune ou code postal, collaborateur, commission « comdef »…) et l'applique aux vraies données. Il tourne sur le téléphone, instantanément, sans IA.
- **Index des archives** (`collecte/index.mjs`, workflow « Index de recherche et archives », chaque nuit, branche `index`) :
  - dossiers législatifs XIV à XVII avec leur issue ;
  - scrutins publics XIV à XVI avec la position des groupes et les votes nominatifs ;
  - questions écrites XV à XVII ;
  - communes vers circonscriptions ;
  - collaborateurs publiés sur les fiches des députés (relevés chaque lundi).
- **Amendements adoptés** de la législature en cours : `index/amendements-adoptes.json`, dans la branche `donnees`.
- **Serveur IA** (`ia/worker.mjs`, Cloudflare Workers) :
  - Claude dispose d'outils qui lisent ces mêmes données et le même moteur, et rend une réponse structurée et sourcée ;
  - cache de 6 h pour les premières questions ;
  - limite de 30 questions par heure et par adresse.

## Activer l'IA (une seule fois, sans rien installer)
1. Créer un compte gratuit sur dash.cloudflare.com.
2. Dans Cloudflare, onglet « My Profile » puis « API Tokens » : créer un jeton à partir du modèle **Edit Cloudflare Workers**.
3. Relever l'**Account ID**, affiché sur la page « Workers & Pages ».
4. Dans GitHub, ouvrir Settings → Secrets and variables → Actions et ajouter trois secrets :
   - `CLOUDFLARE_API_TOKEN` ;
   - `CLOUDFLARE_ACCOUNT_ID` ;
   - `ANTHROPIC_API_KEY` (clé créée sur console.anthropic.com).
5. Lancer le workflow « Serveur IA ». Il publie l'adresse du serveur dans `config/ia.json` : l'appli la lit d'elle-même, sans nouvelle publication.

Les clés ne passent jamais par le téléphone ni par le dépôt.

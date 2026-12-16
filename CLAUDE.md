# Conventions du projet fveilleux

## CSDB — Bande de valeurs (banner)

Quand une adresse CSDB contient **plusieurs valeurs décodables** (ex : code ATC + altitude, fréquence + distance, etc.), toutes les valeurs doivent apparaître dans la bande du haut (`banner-values`). Depuis le 11 novembre 2026, chaque champ est décrit dans `csdb-adresses.js` : un champ qui porte `ban` va dans la bande (`getBannerValues()` de `csdb.js` les lit), avec `banLabel` comme libellé au besoin.

Ordre d'affichage : valeur la plus "principale" à droite, valeurs secondaires à gauche (le `ban` le plus grand est le plus à droite).

Exemple appliqué : adresse 0x1E affiche **CODE ALT** (gauche) et **CODE ATC** (droite).

## Git

- Travailler et pousser directement sur `master` : Hostinger déploie automatiquement `master` à chaque push.
- **Toujours, et seulement, `master`** : commit et push sur `master` après chaque modification, jamais de branche de travail (demande de l'utilisateur, 27 octobre 2026).
- Ne jamais faire de push forcé sur `master` (ça casse le déploiement Hostinger) sans prévenir l'utilisateur au préalable.
- Ne jamais committer de manuels (PDF P&WC, etc.) ni d'identifiants : le dépôt est public.

## Simulateur PT6A-21

`pt6a21.html` charge ses modules (`pt6a21-eclate.js`, `-rgb.js`, `-turbines.js`, `-gg.js`) avec `?v=<empreinte>` (8 premiers caractères du sha256 du fichier) : sans ça, le navigateur garde l'ancien module après une mise à jour. Après toute modification d'un module, remettre l'empreinte à jour : `for m in eclate rgb turbines gg; do h=$(sha256sum pt6a21-$m.js | cut -c1-8); sed -i -E "s#pt6a21-$m\.js(\?v=[0-9a-f]+)?\"#pt6a21-$m.js?v=$h\"#" pt6a21.html; done`.

## Sécurité — scripts externes (CDN)

Chaque `<script src="https://…">` / `<link href="https://…">` vers un CDN porte un attribut `integrity="sha384-…"` et `crossorigin="anonymous"` (SRI). Pour changer de version d'une bibliothèque, recalculer l'empreinte :
`curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A` (préfixer par `sha384-`). Sans ça, le navigateur bloque le fichier.

## Barre du haut 2.0 — par défaut sur toute nouvelle page

Une seule barre en haut de chaque page : celle de `topbar.js` (demande de l'utilisateur, 4 novembre 2026). Toute nouvelle page (sauf archivée) :
- charge `<script src="topbar.js" defer></script>` et **ne fait pas sa propre barre du haut** (pas de bouton de thème, de menu, de logo ni de badge à elle) ;
- donne son retour par un lien « ← Nom » vers la page parente, ou `<body data-retour="page.html" data-retour-nom="Nom">` ;
- si elle a un titre court à montrer dans la barre : `<div data-topbar><h1>Titre</h1></div>` en haut du `body` ; `topbar.js` met ce titre au milieu de la barre (retour, logo et version à gauche), et les boutons ou champs laissés dans ce bloc restent en rangée sous la barre. Sans titre : logo et « Outils de Frank » au milieu.
Les pages de catégorie et le tableau de bord ont la même barre dans leur balisage (`.haut`). Détails : `docs/site.md`, « Barre du haut 2.0 ».

## Aperçus des raccourcis du tableau de bord

Toute nouvelle page ajoutée au tableau de bord (`GROUPES` de `dashboard.js`) reçoit son aperçu **dans le même commit** (demande de l'utilisateur, 4 novembre 2026) : `node outils/apercus.js ma-page.html` filme la page et écrit `tableau/ma-page.jpg` (image de la tuile) et `tableau/ma-page.webm` (vidéo de 5 s jouée au survol), et l'ajoute à `tableau/apercus.json`. Si la page a une partie visuelle (carte, 3D, hémicycle…), la cadrer dans `REGLAGES` du script. Regarder l'image et la vidéo avant de committer. Pas pour les pages archivées.

## Documentation détaillée (`docs/`) — à lire seulement quand la tâche le demande

- `docs/DEMARRAGE.md` : **à lire au début d'une nouvelle conversation** (l'utilisateur, la façon de travailler, l'état du site, les tests, les pièges connus).
- `docs/site.md` : architecture (Hostinger, déploiement et workflow de secours, connexion, permissions, API PHP, ajout d'une page).
- `docs/intentions-de-vote.md` : section « Intentions de vote et simulations », avec tous les détails des pages et des données.
- `docs/en-direct.md` : soirées électorales en direct, archivage, **vérifications à faire le soir de chaque vote**.
- `docs/pt6a21.md` : simulateur PT6A-21 (modules, conventions, manuels, tests).
- `docs/information-monde.md` : page Information Monde (globe, drapeaux, statistiques), avec tous les détails.
- `docs/autres-pages.md` : RONA, CSDB, ARINC 429, moteurs, jeux et autres pages.

Garder ces documents à jour : quand une demande de l'utilisateur change une règle ou un comportement décrit, corriger le document concerné dans le même commit.

## Section « Intentions de vote et simulations » et « En direct » — règles essentielles

- Toutes les pages de la section, y compris les soirées En direct et les anciennes soirées, sortent du gabarit `votes-quebec/outils/pages.src.html`, transformé par `cd votes-quebec/outils && /usr/bin/python3 pages.py --bascule`. **Ne jamais modifier ces .html à la main.** Pour modifier une page, on touche le gabarit, `pages.py`, ou `votes-<pays>/outils/page.py` (Allemagne, Suisse, Alberta, Royaume-Uni), puis on relance le script.
- `votes-quebec/loi39.js`, `loi39.css` et `fragment.html` sont générés depuis `outils/page.author.html` par `outils/build_site.py`.
- Onglets et cartes de l'accueil groupés par continent (Amérique du Nord : Québec, Alberta | Canada, États-Unis ; Europe : France, Allemagne, Suisse, Royaume-Uni). Tout nouvel endroit va dans le groupe de son continent, avec un libellé court.
- Hémicycles : pas de règle générale, on décide au cas par cas ; seule règle à garder, l'ordre gauche-droite (le même classement que la bande des partis).
- **Règles des pages d'intentions de vote** (détails dans `docs/intentions-de-vote.md`) — à garder sur toute nouvelle page ou carte :
  - sur chaque graphique d'évolution : le bouton « ⓘ Moyenne lissée » (`lissage.js`) et le zoom vertical (`zoom-y.js`) ;
  - sur chaque carte : le plein écran avec « ⓘ Info » (`plein.js`), des contrôles uniformes, et les contrôles repliés sur téléphone ;
  - sur une carte de scrutin proportionnel par région : l'anneau des sièges ;
  - le fond en dégradé fixe ;
  - la bande « Partis en lice », avec chaque nouveau parti ajouté à `partis.js` à sa place sur l'axe ;
  - les axes multiples (2 axes au minimum ; le 3e est facultatif, absent en Alberta faute de source).
- **Règles des pages En direct** (détails dans `docs/en-direct.md`), distinctes des précédentes (besoins différents, demande de l'utilisateur) : cadre `gen` du gabarit, cartes `lv-*` avec leurs propres contrôles (zooms, modes), non soumises aux contrôles uniformes des pages d'intentions de vote ; fond en dégradé fixe de gauche à droite (bleu → rouge).
- Soirées En direct de novembre 2026 : une page par soirée, cadre `gen`, `DIRECTS` et `PRETES` de pages.py ; plus d'onglet « En direct » depuis le 16 décembre 2026, toutes dans « Anciennes élections » ; voir `docs/en-direct.md`.

## Information Monde — règles essentielles

Page `information-monde.html` (module `monde/monde.js`, permission `monde`). Tous les détails, et les nombreuses demandes de l'utilisateur sur le globe, les drapeaux et la fluidité, sont dans `docs/information-monde.md` : le lire avant toute modification de cette page. Test du rendu : `node monde/outils/essai_globe.mjs`.

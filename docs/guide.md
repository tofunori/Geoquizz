# Installer et adapter Geoquizz

[Accueil du dépôt](../README.md) · [Démo individuelle](https://tofunori.github.io/Geoquizz/#demo) · [Exemples en classe](https://tofunori.github.io/Geoquizz/#classe)

Pour montrer le projet à un collègue, envoie le lien de la démo. Pour projeter une partie et gérer les réponses de ta classe, installe une instance avec tes propres accès.

## Installer sa propre copie

Prévois Git, Node.js avec npm et, pour la mise en ligne, un compte Cloudflare avec Workers et Durable Objects.

```sh
git clone https://github.com/tofunori/Geoquizz.git
cd Geoquizz
npm install
test -e evalq.js || cp evalq.example.js evalq.js
```

Le fichier privé `evalq.js` contient les évaluations du cours. Le modèle suffit pour une installation neuve. Lors d’une mise à jour, conserve ton fichier existant. Garde `evalq.js` et `.dev.vars` hors de Git.

### Tester en local

Dans le fichier local `.dev.vars` à la racine, définis les variables suivantes avec des valeurs réservées aux essais.

```dotenv
HOST_USER="prof-local"
HOST_PIN="remplacer-par-un-mot-de-passe-local"
INVITE_CLASSE="00000000000000000000000000000001"
INVITE_ATELIER="00000000000000000000000000000002"
```

Lance `npm run dev`, puis ouvre [l’espace prof](http://localhost:8787/host) et [la page des équipes](http://localhost:8787/) dans deux fenêtres. Choisis un quiz, rejoins la salle avec son code, envoie une réponse et vérifie le résultat sur les deux écrans.

Pour tester seulement la démo, ouvre `docs/index.html` dans un navigateur. Les trois questions et les illustrations sont locales. Les réponses disparaissent au rechargement.

### Mettre en ligne

Choisis un nom de Worker unique dans `wrangler.toml`. Vérifie le compte cible avec `npx wrangler whoami` après connexion. Configure un identifiant et un mot de passe uniques pour cette instance en suivant les invites de Wrangler.

```sh
npx wrangler login
npx wrangler whoami
npx wrangler secret put HOST_USER
npx wrangler secret put HOST_PIN
npx wrangler secret put INVITE_CLASSE
npx wrangler secret put INVITE_ATELIER
npm run deploy
```

`INVITE_CLASSE` et `INVITE_ATELIER` sont les codes placés dans le lien et le code QR des deux activités de la séance 1. Crée chaque code avec `openssl rand -hex 16`, qui donne les 32 caractères attendus. Changer un code rend l’ancien lien inutilisable : garde la même valeur lors d’une mise à jour si le lien est déjà distribué.

Si Wrangler propose de créer le Worker, vérifie son nom avant de confirmer. Lors d’une mise à jour du même Worker, conserve les secrets existants. Utilise l’adresse affichée par Wrangler pour tester une partie sur téléphone avant le cours.

Après 10 mots de passe refusés en 5 minutes, l’entrée du prof se ferme pour cette connexion jusqu’à la fin des 5 minutes, même avec le bon mot de passe. Un navigateur où le prof est déjà entré garde un témoin et a son propre compteur : les essais d’une autre personne sur le même réseau ne le bloquent pas. Entre donc une première fois avant le cours sur l’ordinateur que tu utiliseras en classe.

Évite de déployer pendant une partie en direct : les connexions sont coupées le temps de la mise à jour.

| Chemin | Usage |
|---|---|
| `/` | Rejoindre une partie en équipe |
| `/host` | Choisir le quiz, ouvrir la salle et projeter les questions |
| `/corrige` | Consulter le corrigé avec les accès prof |
| `/evaluation` | Préparer et gérer une évaluation |
| `/e` | Participer à une évaluation individuelle |
| `/classe/prof` | Séance 1 : présenter et modérer le portrait géographique de la classe |
| `/classe#<code>` | Séance 1 : l’étudiant place son lieu d’origine et sa destination de rêve |
| `/atelier/prof` | Séance 1 : galerie des cartes historiques choisies par les équipes |
| `/atelier#<code>` | Séance 1 : l’équipe envoie une carte de la collection David Rumsey |

## Ajouter un quiz ou une question

Dans `worker.js`, ajoute un objet à l’un des tableaux `Q1` à `Q11`. Pour créer un quiz, définis un tableau avant `QUIZZES` et inscris-le dans cet objet avec une clé unique, un titre, une description et le champ `questions`.

```js
const DISTANCES = [{
  type: "num", kind: "Échelle", dur: 45,
  q: "Sur une carte au 1 : 25 000, un sentier mesure 8 cm. Quelle est sa longueur réelle en kilomètres ?",
  ans: 2, unit: "km",
  why: "Chaque centimètre représente 250 m. Le sentier mesure donc 2 000 m, soit 2 km."
}];
// Entrée à insérer dans l’objet QUIZZES
// distances: { title: "Distances", desc: "Lire une échelle", questions: DISTANCES },
```

| Type | Données propres à la question |
|---|---|
| `qcm` | `choices` et `ans`, indice de la bonne réponse à partir de zéro |
| `clic` | `lat`, `lon`, seuils `tol` et `max` en kilomètres et carte `proj`, `topo` ou `sat`. Si la réponse est une zone, `zone` (voir `zones.js`) : la distance se mesure alors à la zone |
| `num` | `ans` et `unit`, avec une tolérance de 2 % de la valeur attendue, ou `tol` pour fixer l’écart accepté |
| `climat` | `ville`, une clé de l’objet `CLIMAT` |

La précision rapporte jusqu’à 1 000 points et la rapidité jusqu’à 500 points supplémentaires. Le champ `why` explique le raisonnement après la réponse.

## Fonctionnement

Un Worker Cloudflare sert les pages. Un Durable Object garde l’état de chaque partie et communique avec les appareils par WebSocket. Le serveur programme la suppression de la partie en direct huit heures après sa création. Les évaluations individuelles suivent un cycle distinct.

| Fichier | Rôle |
|---|---|
| `worker.js` | Routage, questions, normales climatiques et calcul des points |
| `host.html` et `play.html` | Projection, salle d’attente, classement et écran des équipes |
| `evalprof.html`, `eval.html` et `corrige.html` | Évaluation et corrigé |
| `common.txt` | Cartes et graphiques servis par `/common.js` |
| `build.txt` | Préparation des fonds de carte via `/build.js` |
| `acces.js` | Limite des essais du mot de passe du prof |
| `style.txt` | Styles de l’application servis par `/style.css` |
| `classe/` | Portrait géographique de la classe : `module.js` (serveur), `ui.txt` (écrans), fonds de carte et polices |
| `atelier/` | Galerie des cartes historiques : `module.js` (serveur) et `ui.txt` (écrans) |

Au premier lancement d’un quiz topographique ou satellitaire, le navigateur du prof prépare les cartes et les envoie au Worker sous `/a/<clé>`. Lance ces quiz à l’avance pour réutiliser les cartes en classe. Pour régénérer une carte, change sa clé dans `worker.js`, par exemple de `topo-fuji-1` à `topo-fuji-2`.

Les scénarios historiques Playwright se trouvent dans `tests/`. Avec le serveur local en marche, `npm test` lance les scénarios de partie et d’accueil. `QZ=topo node tests/partie.js` cible le quiz topographique. `npm run test:seance1` vérifie les deux activités de la séance 1. `npm run test:securite` vérifie l’identité des équipes, la limite des essais et le chrono du serveur. `npm run test:zones` vérifie les points des questions dont la réponse est une zone. `npm run test:affichage` rejoue tous les quiz au tableau et sur téléphone, puis signale un texte de figure trop petit, un choix hors de l’écran ou un texte coupé ; `npm run test:affichage -- topo` se limite à un quiz. Vérifie les identifiants fictifs et les sélecteurs de ces scripts avant de les utiliser avec une nouvelle interface.

## Activités de la séance 1

- **Portrait de la classe.** Chaque étudiant donne un prénom ou un pseudonyme, deux lieux, une phrase sur sa destination, son programme d’études et ce qui le motive à enseigner. La présentation tient sur une seule page : la carte, un graphique des origines par région, un graphique des destinations par continent et les totaux du groupe. Aucun prénom n’apparaît à l’ouverture. Un clic sur une barre ou sur un point montre les personnes de ce lieu ; un clic sur un prénom montre son trajet, son programme et ses deux phrases. La touche Échap ramène au groupe. Le serveur arrondit les coordonnées au dixième de degré. Les autres étudiants reçoivent seulement des totaux par région ou par pays. Le bouton Monde ou Québec change la carte. Le serveur efface toutes les réponses le 1er mai 2027 à minuit. Cette date et le nom du groupe sont écrits dans `classe/module.js` : change-les pour une autre session.
- **Cartes historiques.** Huit équipes au plus envoient une carte publiée avant 1950 et cinq réponses. Le serveur efface la galerie 48 heures après la première ouverture des envois.

Les pages `/classe/prof#demo` et `/atelier/prof#demo` montrent des réponses fictives, sans connexion.

## Version en ligne et connecteur ChatGPT

La [proposition nº 1](https://github.com/tofunori/Geoquizz/pull/1) regroupe les fonctionnalités suivantes. Pour les essayer sur ta copie, vérifie que ta version contient bien les fichiers de cette proposition.

- **Téléphone.** Utilise **Agrandir** pour zoomer de 100 à 500 %, déplace la carte, pose le repère, puis touche **Terminé** et valide la position.
- **Bilan de la classe.** Sur le podium, ouvre une question pour relire son explication. La précision tient compte des points partiels et exclut la rapidité. Le bilan se réinitialise quand on rejoue.
- **Évaluation.** En cas de coupure, garde la page ouverte et réessaie avant la clôture. Seules les réponses reçues par le serveur sont comptées.
- **ChatGPT.** Le [guide du connecteur](https://github.com/tofunori/Geoquizz/blob/e1807e7740155dc00c1e49c9c4099e4f7689df06/docs/connecteur-chatgpt.md) explique comment créer, réviser et publier un quiz en direct. Les évaluations notées restent séparées.
- **Test à 25.** Sur une instance locale isolée au port 8787, utilise les identifiants fictifs des tests du connecteur. Installe Chromium via `npx playwright install chromium` ou indique son exécutable dans `CHROMIUM_PATH`. Lance `node tests/classe.cjs` pour simuler la partie, le bilan et une remise avec sauvegarde retardée. Le réseau de la salle reste à tester sur place.
- **Portrait de classe, carte projetée.** La carte utilise la carte graphique de l’ordinateur. Sans elle, elle revient à l’ancienne carte. Ajoute `?rendu=gpu` à l’adresse pour forcer le nouveau moteur pendant un essai. `npm run test:carte` vérifie la position des terres, des mers et des étiquettes, le zoom et ce repli. `npm run test:portrait` vérifie la page de présentation à cinq tailles d’écran : pas de prénom à l’ouverture, clics, retour au groupe et mise en page.

## Sources des données

- Fonds de carte et silhouettes de la démo — Natural Earth via [world-atlas](https://github.com/topojson/world-atlas), projections avec [D3 Geo](https://d3js.org/d3-geo).
- Élévations — Mapzen, [Terrain Tiles sur AWS](https://registry.opendata.aws/terrain-tiles/).
- Portrait de classe projeté — côtes, eau et frontières détaillées d’[OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, © contributeurs OpenStreetMap. Triangulation avec [earcut](https://github.com/mapbox/earcut) (ISC).
- Images — [Sentinel-2 L2A](https://registry.opendata.aws/sentinel-2-l2a-cogs/). Contient des données Copernicus Sentinel modifiées.
- Population — Banque mondiale, population de 2023 et densité de 2022. ONU, *World Population Prospects 2019*.
- Normales climatiques de 1991 à 2020 — Environnement et Changement climatique Canada, OMM, NOAA et Observatoire national d’Athènes. La démo reprend les températures mensuelles de Kuujjuaq fournies par ECCC.

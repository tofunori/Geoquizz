[![Geoquizz — Une carte au tableau. Toute la classe en jeu. 11 quiz, 120 questions, 4 formats.](docs/visuels/geoquizz.svg)](https://tofunori.github.io/Geoquizz/)

<p align="center">
  <a href="https://tofunori.github.io/Geoquizz/#demo"><strong>Essayer 3 questions</strong></a>　·　
  <a href="https://tofunori.github.io/Geoquizz/creer.html"><strong>Créer mon quiz</strong></a>　·　
  <a href="https://quiz-carto.tofunori.workers.dev/">J’ai un code de partie</a>　·　
  <a href="https://quiz-carto.tofunori.workers.dev/host">Espace prof</a>　·　
  <a href="docs/guide.md">Installer Geoquizz</a>
</p>

**Où la pente est-elle la plus forte ? Pourquoi ces champs sont-ils ronds ?** Geoquizz transforme des cartes, des graphiques et des images satellites en questions à résoudre en équipe. Le prof projette la question, les équipes répondent sur leur téléphone et la classe compare ses choix.

**11 quiz sont inclus. Tu peux aussi [créer le tien](https://tofunori.github.io/Geoquizz/creer.html) sans compte.** Rédige tes questions à choix multiples, explique les réponses et partage un lien pour que chacun puisse s’exercer à son rythme.

Avec un accès prof, tu peux aussi [créer tes quiz directement dans ChatGPT](#créer-un-quiz-avec-chatgpt-et-mcp) grâce au connecteur MCP de Geoquizz.

| Lire le relief | Interpréter une image satellite |
|:---|:---|
| [![Questions sur les courbes de niveau et les pentes](docs/captures/carte-topo.png)](docs/captures/carte-topo.png) | [![Quatre questions sur des images Sentinel-2 en couleurs naturelles et en fausses couleurs](docs/captures/images-satellitaires.png)](docs/captures/images-satellitaires.png) |
| Cherche les courbes de niveau les plus rapprochées. C’est là que la pente est la plus forte. | Repère les cercles verts dans le désert. Leur forme révèle une irrigation par pivot central. |

## Une partie en classe

1. **Rejoindre la salle.** Chaque équipe scanne le code QR ou entre les quatre lettres affichées au tableau, puis choisit un surnom. Aucun compte étudiant requis.
2. **Répondre.** Place un point sur la carte, choisis une réponse, entre une valeur ou identifie une ville à partir de son climatogramme.
3. **Discuter.** Compare les votes avant de passer à la suite. Sur la carte ci-dessous, quel indice permet de trancher entre 78° est et 78° ouest ?

| Les votes au tableau | Le bilan après la partie |
|:---|:---|
| [![Le repère est sur l’équateur, en Amérique du Sud, à 78° ouest](docs/visuels/coordonnees.webp)](docs/visuels/coordonnees.webp) | [![La participation et la précision par question permettent de choisir une notion à revoir](docs/visuels/bilan.webp)](docs/visuels/bilan.webp) |

*Simulation avec 25 équipes fictives. Le bilan de la version en ligne distingue la précision du bonus de rapidité.*

## Explorer les 11 quiz inclus

| Thème | Quiz | Questions |
|:---|:---|---:|
| Cartographie | Les bases de la carte · [Projections](docs/captures/projections.png) · [Sémiologie graphique](docs/captures/semiologie.png) | 30 |
| Terrain | Lire une carte topo · [GPS et coordonnées](docs/captures/gps.png) | 20 |
| Observation de la Terre | Images satellitaires · Sciences de l’environnement | 26 |
| Données | [Graphiques mystères](docs/captures/graphiques-mysteres.png) | 10 |
| Défis | Formes de pays · Formes de pays, niveau difficile · Spécial Noël | 34 |

## Utiliser Geoquizz dans son cours

Pour un entraînement, [crée un quiz de pratique](https://tofunori.github.io/Geoquizz/creer.html). Le lien contient les questions et le corrigé. Les scores restent sur les appareils des participants.

La [démo individuelle](https://tofunori.github.io/Geoquizz/#demo) est ouverte à tous. L’espace prof de GEO1118 est réservé au cours. Pour animer tes propres parties, suis le [guide d’installation](docs/guide.md) et découvre [comment ajouter tes questions](docs/guide.md#ajouter-un-quiz-ou-une-question).

## Créer un quiz avec ChatGPT et MCP

Le connecteur Geoquizz utilise le **Model Context Protocol (MCP)** pour relier ChatGPT à ton espace prof. Une fois le connecteur configuré et ton compte prof connecté, tu peux créer un brouillon privé à partir de tes notes de cours ou adapter l’un des 11 quiz inclus.

> À partir de mon diaporama, crée un brouillon de 10 questions sur les projections cartographiques dans Geoquizz. Explique chaque réponse et montre-moi le corrigé avant de publier.

Relis les questions, demande les modifications souhaitées, puis donne ton accord pour publier le quiz. Tu choisis ensuite quand lancer la partie dans ton espace prof. Les évaluations notées restent séparées.

[Guide de configuration du connecteur](https://github.com/tofunori/Geoquizz/blob/e1807e7740155dc00c1e49c9c4099e4f7689df06/docs/connecteur-chatgpt.md) · [Code du connecteur et tests](https://github.com/tofunori/Geoquizz/pull/1)

---

Créé par **Thierry Laurent St-Pierre** pour **GEO1118 · Introduction aux techniques géographiques** à l’Université du Québec à Trois-Rivières. [Sources des données](docs/guide.md#sources-des-données) · [Partager Geoquizz](https://tofunori.github.io/Geoquizz/)

# Geoquizz dans ChatGPT et Claude

Les deux clients utilisent la même adresse, les mêmes outils et le même écran d’autorisation. Ce guide parle surtout de ChatGPT, le premier client accepté. Pour Claude, voir [Connexion depuis Claude](#connexion-depuis-claude).

## Objectif et scénario de cours

Préparer un jeu en direct pour GEO1118 depuis la conversation, le relire et le rendre accessible dans le portail du prof sans redéployer le site à chaque nouveau quiz.

> À partir du diaporama joint, prépare un brouillon de 10 questions sur les projections pour GEO1118. Propose quatre choix plausibles par QCM et explique chaque réponse. Réutilise deux cartes du quiz intégré projections. Signale les faits que tu ne peux pas vérifier et attends mon accord avant de publier.

ChatGPT lit la pièce jointe dans la conversation. Le connecteur reçoit les champs des questions et les conserve sur le Worker. Aucune clé API OpenAI à installer sur le site. Ne pas joindre de listes d'étudiants. Relire les énoncés, résultats de calcul et coordonnées avant publication.

## Gérer les quiz notés de GEO1118

> Prépare un nouveau questionnaire privé pour une évaluation individuelle de GEO1118 avec creer_evaluation_privee. Rédige huit questions sur les échelles de carte à partir de mes notes, avec corrigé et explications. Ne publie rien dans les jeux en direct.

Retrouve le questionnaire sous **Questionnaires privés et essai** dans le [portail prof](https://quiz-carto.tofunori.workers.dev/evaluation). Vérifie le barème et les questions avant de lancer la salle. [Guide des évaluations](evaluations.md)

Pour gérer les évaluations existantes, reconnecte Geoquizz puis coche **Gérer les évaluations privées** sur l’écran d’autorisation. Une ancienne autorisation ne donne aucun droit de lecture sur la banque. Si les nouveaux outils sont absents, actualise le connecteur dans ChatGPT. Une lecture communique les questions et leur corrigé à ChatGPT. Ne partage pas la conversation avec les étudiants.

> Liste mes évaluations pour la séance 3. Relis le quiz 2 et signale les ambiguïtés, les distracteurs trop faciles et les questions qui risquent de dépasser les 10 minutes. Propose des corrections et attends ma validation.

> Dans le quiz que je viens de valider, corrige uniquement la question 4. Garde la carte, les autres questions et la pondération de 2 %. Indique la nouvelle révision.

Chaque enregistrement conserve la version précédente, y compris depuis le portail. Pour annuler, demande par exemple « Rétablis la version 2 de ce questionnaire en conservant l’historique ». L’historique commence avec la version disponible lors de la première modification. Une salle conserve le questionnaire et le barème choisis à son ouverture.

## Plan de réalisation et critères de validation

| Étape | Réalisation | Critère |
| --- | --- | --- |
| 1. Isoler les données | Dans live.js, réserver LIVE-BANK-v1 dans la liaison ROOM. Séparer le brouillon, sa fiche, la copie publiée et sa fiche. | Aucun jeu personnel dans les évaluations. Aucun brouillon dans le catalogue public. |
| 2. Autoriser le prof | Dans oauth.js, utiliser le fournisseur OAuth Cloudflare, une liaison KV dédiée, une URL de retour exacte, le consentement du prof et PKCE S256. | Le serveur refuse les appels anonymes et les redirections non autorisées. Le mot de passe reste sur le site. |
| 3. Décrire les outils | Dans connector.js, déclarer les treize outils avec le SDK MCP et valider les données avec Zod. | Rejeter un quiz invalide en entier. Permettre de copier une carte intégrée sans transmettre de code à exécuter. |
| 4. Réviser | Dans preview.html, présenter les questions une à une, révéler les réponses à la demande et modifier les textes. | Enregistrer crée une nouvelle révision. Une modification concurrente impose une relecture. |
| 5. Publier | Publier la révision choisie par transaction. Ajouter les jeux publiés au catalogue et au corrigé. | Une édition ultérieure reste privée jusqu'à sa publication. Le lien vers /host sélectionne le jeu, le prof lance la salle. |
| 6. Jouer | Dans worker.js, copier la version publiée dans la partie et conserver le moteur de correction existant. | La partie continue avec les mêmes questions après une republication. Le téléphone reçoit le corrigé après la révélation. |
| 7. Activer | Déployer depuis la copie privée complète, connecter ChatGPT puis réaliser la recette ci-dessous. | Un vrai compte professeur lance une partie de démonstration et vérifie le rendu sur un téléphone. Cette étape reste à faire. |

## Contrat des outils

| Outil | Entrées et effet |
| --- | --- |
| creer_evaluation_privee | Même contenu que creer_quiz avec seance, minutes et poids facultatifs. Dépose un questionnaire distinct, sans ouvrir de salle. |
| lister_evaluations_privees | Filtre facultatif par seance. Donne les identifiants et les révisions, sans les questions. |
| lire_evaluation_privee | quiz et revision facultative. Affiche énoncés, corrigé, paramètres et types de supports. |
| analyser_evaluation_privee | quiz et revision facultative. Durée, répétitions, explications, choix et charge indicative. Le prof valide la difficulté et l’exactitude. |
| modifier_evaluation_privee | quiz, revision actuelle et motif. Champs facultatifs title, desc, seance, minutes, poids et questions. Si questions est fourni, passer la liste complète. Utiliser `{"type":"conserver","numero":4,"ans":1}` pour changer le corrigé du quatrième QCM en gardant sa carte. Les choix commencent à 0. |
| historique_evaluation_privee | quiz, puis avant pour les pages suivantes. Affiche les révisions par groupes de 20. |
| restaurer_evaluation_privee | quiz, revision actuelle, cible et motif. Recopie une révision antérieure en créant une nouvelle version. |
| lister_quiz | Aucun argument. Retourne le catalogue intégré et les titres, identifiants et révisions personnels. |
| lire_quiz | id. Retourne les questions et le corrigé, ainsi que source pour les modifications. |
| creer_quiz | title, desc facultatif, questions. Crée un identifiant et la révision 1, privés. |
| dupliquer_quiz | id et nouveau title. Crée un brouillon indépendant. Pour un jeu personnel, la copie reprend le dernier brouillon. |
| modifier_quiz | id, revision et source dépliée avec toutes les questions. Remplace le brouillon, sans historique des anciennes versions privées. |
| publier_quiz | id et revision. Rend le titre, la description, le nombre de questions et les métadonnées des ressources visibles publiquement. Fournit les liens host et corrige. |

Les quiz intégrés sont en lecture seule. Dupliquer avant de les modifier. Un compte professeur unique partage la banque entre toutes ses connexions autorisées. Toute connexion autorisée avec la portée OAuth quiz peut publier. Le bouton de l'aperçu demande confirmation, sans approbation indépendante côté serveur. Laisser la confirmation des actions d'écriture activée dans ChatGPT.

### Exemple d'arguments de création

```json
{
  "title": "Échelles et projections",
  "desc": "GEO1118 · Révision",
  "questions": [
    {"type":"qcm","q":"Quelle propriété conserve une projection équivalente ?","choices":["Les aires","Les angles","Toutes les distances","Tous les azimuts"],"ans":0,"why":"Les surfaces restent proportionnelles à leur aire réelle."},
    {"type":"num","q":"À 1/25 000, combien de mètres représentent 4 cm ?","ans":1000,"unit":"m","why":"4 × 25 000 cm = 1 000 m."},
    {"type":"clic","q":"Situe Quito sur le planisphère.","lat":-0.22,"lon":-78.51,"tol":150,"max":2500,"why":"La capitale de l’Équateur se trouve juste au sud de l’équateur."},
    {"type":"climat","q":"Quelle ville présente ce climatogramme ?","ville":"Quito (Équateur)","why":"La proximité de l’équateur limite les variations saisonnières de température."},
    {"type":"reference","quiz":"projections","numero":1}
  ]
}
```

- Pour les jeux en direct, entre 1 et 30 questions, 95 000 octets après préparation et 100 quiz personnels par banque. Aucune suppression dans cette version. Réutiliser un brouillon si la banque est pleine.
- Pour les nouvelles questions, dur vaut 45 secondes par défaut, de 10 à 180. QCM à quatre réponses distinctes, index de 0 à 3. Tolérance numérique de 2 %. Un clic se fait sur le planisphère Equal Earth, avec tol et max en km. Les villes admissibles figurent dans le schéma de l'outil.
- Une référence désigne une question complète du catalogue intégré, numérotée à partir de 1. La copie publiée garde son contenu. En réenregistrant la source après une mise à jour du catalogue intégré, revérifier les références.
- L'aperçu montre les textes et les réponses. Les cartes et graphiques complets se consultent dans le corrigé après publication. Pour changer les choix ou les paramètres, passer par la conversation. Les outils d’évaluation restent séparés des jeux en direct. Aucun accès MCP aux copies, notes, identités ou salles.

## Essai local reproductible

Dans une copie de test, avec Node 24 et npm, sans remplacer un fichier privé existant, lancer les commandes suivantes.

```sh
npm ci
test -f evalq.js || cp evalq.example.js evalq.js
test -f .dev.vars || printf 'HOST_USER=prof\nHOST_PIN=test\nINVITE_CLASSE=00000000000000000000000000000001\nINVITE_ATELIER=00000000000000000000000000000002\nMCP_ORIGIN=http://127.0.0.1:8787\n' > .dev.vars
npx wrangler dev --local --ip 127.0.0.1 --port 8787 --persist-to "$(mktemp -d)"
```

Dans un autre terminal, lancer les tests. Chaque exécution ajoute des jeux de démonstration au stockage local. Les identifiants ci-dessus sont réservés à cet essai.

```sh
npm run test:connector
npx playwright install chromium
TEST_UI=1 npm run test:connector
```

Le test d'interface accepte CHROMIUM_PATH. Il récupère la ressource MCP et simule les messages du client ChatGPT dans une iframe. Il utilise ensuite les vrais écrans locaux du prof. Il ne vérifie ni le compte OpenAI ni le réseau Cloudflare de production.

## Déploiement et connexion

1. Partir du répertoire de déploiement qui contient le vrai evalq.js ignoré par Git. Sauvegarder ce fichier en privé et relever la version active du Worker. Ne jamais déployer avec le fichier exemple à la place des évaluations. Vérifier les secrets HOST_USER, HOST_PIN, INVITE_CLASSE et INVITE_ATELIER et les liaisons existantes. Ne mettre aucun secret dans Git ou le chat.
2. Installer les dépendances avec npm ci. Vérifier la cible quiz-carto avec npx wrangler deploy --dry-run. La liaison OAUTH_KV doit disposer de son propre espace KV persistant. Wrangler peut le provisionner au déploiement. Si nécessaire, créer un espace dans Cloudflare et ajouter son id à la section kv_namespaces. Réutiliser le même espace ensuite. La liaison ROOM et la migration v1 restent en place.
3. Pour un autre domaine, configurer MCP_ORIGIN avec l'origine HTTPS exacte sans barre finale. La valeur par défaut est https://quiz-carto.tofunori.workers.dev. Déployer avec npm run deploy depuis la copie privée après vérification. Contrôler que le catalogue et les évaluations habituelles sont présents et que /mcp refuse un POST sans jeton (401).
4. Dans ChatGPT Web, si le compte permet les serveurs MCP personnalisés, ajouter Geoquizz avec https://quiz-carto.tofunori.workers.dev/mcp. Choisir OAuth et l'enregistrement dynamique du client (DCR). La redirection autorisée par défaut est https://chatgpt.com/connector_platform_oauth_redirect. Si ChatGPT indique une URL différente, configurer MCP_CALLBACK avec cette URL exacte au format https://chatgpt.com/connector/oauth/IDENTIFIANT. Relancer l'enregistrement. Saisir les identifiants du prof seulement sur le domaine Geoquizz et examiner le consentement.
5. Demander la liste, créer un brouillon, en modifier une question puis publier après relecture. Vérifier les liens du corrigé et du portail. Ouvrir la partie avec une équipe fictive et confirmer que les anciennes évaluations sont intactes.
6. En cas de problème, déconnecter le plugin, révoquer ses autorisations et restaurer la version précédente du Worker hors partie active. Le retour au code antérieur masque les jeux personnels. Conserver le stockage et éviter de revenir à une version incapable de lire une salle dynamique en cours.

### Connexion depuis Claude

1. Dans Claude, ouvrir les réglages des connecteurs et ajouter un connecteur personnalisé avec https://quiz-carto.tofunori.workers.dev/mcp. Laisser vides l'identifiant et le secret du client.
2. Vérifier que la page Geoquizz affiche « Relier Geoquizz à Claude » et « Retour vers claude.ai », puis saisir les identifiants du prof sur cette page seulement.
3. Cocher **Gérer les évaluations privées** pour travailler sur les quiz notés. Claude lit alors les questions et leur corrigé. Sans cette case, les outils d'évaluation restent fermés, sauf le dépôt d'un nouveau questionnaire.

Le serveur accepte seulement deux adresses exactes pour Claude, https://claude.ai/api/mcp/auth_callback et https://claude.com/api/mcp/auth_callback, la seconde étant annoncée par Anthropic comme remplaçante possible. Elles sont écrites dans oauth.js. L'historique des évaluations indique quel client a fait chaque modification. Une connexion faite avant cette version est notée ChatGPT.

### Recompiler oauth.js

Pour un envoi module par module, sans Wrangler, le Worker reçoit oauth.js compilé avec connector.js et leurs dépendances. Après `npm ci`, `npm run build:connecteur` écrit ce fichier dans .wrangler/oauth.js. Les autres modules partent tels quels.

Documentation de référence : [authentification des connecteurs Claude](https://claude.com/docs/connectors/building/authentication), [adresses de retour de Claude](https://support.claude.com/en/articles/11503834), [Connexion MCP](https://developers.openai.com/api/docs/guides/custom-mcp-server), [OAuth OpenAI](https://developers.openai.com/plugins/build/auth), [fournisseur OAuth Cloudflare](https://github.com/cloudflare/workers-oauth-provider).

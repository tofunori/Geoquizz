# Évaluations individuelles de GEO1118

Le [portail prof](https://quiz-carto.tofunori.workers.dev/evaluation) sert aux évaluations en classe. Les étudiants ouvrent [la page de remise](https://quiz-carto.tofunori.workers.dev/e) ou scannent le QR affiché. Le lien d’entraînement du site public contient le corrigé et doit rester réservé à la pratique.

## Avant le cours

1. Ouvre le quiz d’essai avec des identités fictives. Vérifie la connexion dans la salle sur téléphone et sur ordinateur, puis teste une remise et le téléchargement des résultats. Prévois une solution de repli pour les problèmes d’appareil ou de réseau.
2. Relis les questions et le corrigé. Avec le connecteur ChatGPT, demande explicitement `creer_evaluation_privee` pour déposer un nouveau questionnaire dans **Questionnaires privés et essai**. Pour relire le corrigé, analyser un questionnaire, le modifier ou rétablir une ancienne version, coche **Gérer les évaluations privées** à la connexion. Consulte les [exemples de demandes et les autorisations](connecteur-chatgpt.md). Le connecteur ne consulte aucune copie et ne lance aucune salle. N’inclus jamais de noms ou de codes étudiants dans la demande.
3. Dans le portail, vérifie la séance, la durée et la valeur indiquées sur la ligne du quiz. Modifier les réglages de lancement remplace les valeurs prévues pour cette salle uniquement. Un nouveau questionnaire propose 10 minutes et 2 % par défaut. Le crédit est proportionnel au résultat, sans prime de vitesse. Un 8/10 donne 1,60 point sur 2. Les salles antérieures sans pondération enregistrée restent sur 2,5.
4. Dans **Admission et temps supplémentaire**, indique les codes autorisés, un par ligne. Une liste vide accepte tout code au format reconnu. Le code permanent n’authentifie pas une identité institutionnelle. Vérifie les présences en classe.
5. Pour les délais individuels, écris le code suivi d’un espace et de 25, 33 ou 50. Tu peux aussi choisir le pourcentage sur la fiche individuelle avant **Commencer**. Pour 10 minutes, les durées obtenues sont 12 min 30 s, 13 min 18 s ou 15 min. Si le plan prévoit exactement un tiers, 33 % est légèrement inférieur à un tiers.
6. Note le code de salle et active **Écran pour la classe** avant de projeter. Les listes, les aménagements et les notes restent dans le tableau privé. **Terminer maintenant** ferme toutes les copies, même avec une prolongation.

## Pendant la remise

Les réponses en attente restent dans l’onglet et sont renvoyées à la reconnexion. Garde la page ouverte. Une remise doit être confirmée par le serveur. Une connexion perdue jusqu’à la clôture peut entraîner une copie partielle. Le reçu comporte un identifiant, une heure et un nombre de réponses. Il ne certifie pas le contenu des réponses.

Une copie marquée **À vérifier** est incomplète, clôturée automatiquement ou sans contact récent. Vérifie l’identité avant de débloquer un appareil. Seules les réponses reçues sont récupérables sur un autre appareil.

## Après le quiz

- Consulte les copies, la moyenne, la médiane et le taux de réussite par question. Les absences identifiées à partir de la liste sont exclues de la moyenne. Les copies partielles y figurent.
- Pour modifier la bonne réponse d’un QCM ou la valeur numérique attendue, ouvre la question. Toute question peut être retirée du calcul. Indique le motif et confirme le recalcul. Les réponses originales restent intactes. Vérifie et exporte la nouvelle version.
- Exporte **Notes**, **Analyse** et **Historique** en Excel, ou les notes en CSV. Les exports sont en clair. Utilise un espace de stockage autorisé par l’établissement.
- Télécharge l’archive chiffrée avant de quitter. Choisis une phrase secrète distincte et conserve-la séparément. Depuis le portail, utilise **Consulter une archive chiffrée** pour vérifier le fichier avant tout effacement. La consultation est locale, en lecture seule. Elle permet de réexporter les notes. Le fichier ne contient ni mot de passe prof ni jeton de connexion.
- **Retour au portail** conserve la salle jusqu’à son expiration. **Reprendre une salle** demande le code de quatre lettres et une session prof. L’effacement automatique est programmé 24 h après la création de la salle. Les fichiers téléchargés et la banque de questions ont une durée de vie distincte.

Avant de traiter de vraies identités ou notes, valide avec l’UQTR les conditions d’hébergement, de conservation et d’accessibilité. Aucune note n’est transmise automatiquement au portail universitaire.

## Tests reproductibles

Utiliser uniquement une copie isolée avec le fichier d’exemple, des données fictives et les identifiants locaux décrits dans les tests. Les scénarios écrivent dans cette instance et créent des salles. Lancer un serveur local sur le port 8787, installer Chromium avec Playwright ou définir `CHROMIUM_PATH`, puis exécuter les commandes séparément.

```sh
TEST_CLOCK=1 node tests/notes.mjs
node tests/portail.cjs
node tests/classe.cjs
node tests/reseau.cjs
node tests/securite.mjs
TEST_UI=1 node tests/connector.mjs
```

Le premier scénario utilise 25, 50 et 100 clients HTTP. Le troisième utilise 25 contextes Chromium pour le jeu en direct. Le quatrième retient le fond de carte et perd la réponse d’entrée, comme un Wi-Fi lent ou instable. Les performances du Wi-Fi de l’établissement restent à mesurer.

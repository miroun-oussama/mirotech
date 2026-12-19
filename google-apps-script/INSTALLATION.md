# Connecter les commandes à Google Sheets (10 minutes)

Le site n'a pas de serveur : les commandes passent par un petit script Google (Apps Script) attaché à votre feuille.
Rien n'est publié tant que vous ne faites pas ces étapes — d'ici là, le bouton « Commander » ouvre WhatsApp comme avant.

## 1. Créer la feuille et le script
1. Créez un Google Sheet vide, nommez-le par exemple **MIROTECH — Commandes**.
2. Menu **Extensions → Apps Script**.
3. Supprimez le code par défaut, collez tout le contenu de `Code.gs` (dans ce dossier), cliquez **Enregistrer**.

## 2. Choisir le mot de passe admin
1. Dans Apps Script : **Paramètres du projet** (roue dentée) → **Propriétés du script** → **Ajouter une propriété**.
2. Nom : `ADMIN_PASSWORD` — Valeur : votre mot de passe (6 caractères minimum ; plus il est long, mieux c'est).
3. Ne l'écrivez jamais dans le code ni dans le site : il est vérifié uniquement côté Google.

## 3. Publier
1. **Déployer → Nouveau déploiement → type « Application Web »**.
2. *Exécuter en tant que* : **Moi**. *Qui a accès* : **Tout le monde**.
   (Le site doit pouvoir envoyer une commande ; la lecture des commandes reste protégée par le mot de passe.)
3. Autorisez l'accès à la feuille quand Google le demande, puis copiez l'**URL de l'application Web** (finit par `/exec`).

## 3 bis. (Optionnel) Être prévenu par e-mail
Ajoutez la propriété `NOTIFY_EMAIL` (votre adresse) : vous recevrez un e-mail à chaque commande, et vous verrez tout de suite un éventuel spam. Google demandera l'autorisation d'envoyer des e-mails au premier déploiement.

## 4. Relier le site
1. À la racine du projet, créez le fichier `.env.local` :
   ```
   VITE_ORDERS_API_URL=https://script.google.com/macros/s/XXXXXXXX/exec
   ```
2. Relancez `npm run dev`, ou refaites `npm run build` avant de publier.
3. Sur votre hébergeur, ajoutez la même variable `VITE_ORDERS_API_URL` avant le build.

## 5. Utiliser
- Commandes : l'onglet **Commandes** de la feuille se remplit tout seul (statut « Nouvelle »). Changez le statut à la main : Confirmée, Livrée, Annulée.
- Page admin : `https://votre-site/miro` → saisissez le mot de passe → liste des commandes, recherche, bouton WhatsApp pour contacter le client.
- Après 5 mots de passe faux de suite, la connexion est bloquée 15 minutes (cela protège un mot de passe court, mais quelqu'un peut aussi vous bloquer volontairement : attendez 15 minutes). La session admin dure 30 minutes puis demande de se reconnecter.

## Règles de saisie du formulaire
Nom ou prénom : un seul mot suffit, 60 caractères maximum. Téléphone : numéro marocain (05/06/07 ou +212). Ville et adresse : un seul champ, 150 caractères maximum, aucune autre règle. Ces règles sont revérifiées par `Code.gs`.
La feuille a 9 colonnes (Date, N° commande, Nom et prénom, Téléphone, Ville et adresse, Articles, Total, Paiement, Statut) : si vous aviez déjà créé la feuille avec une ancienne version, supprimez l'onglet « Commandes » pour qu'il soit recréé.

## Si vous modifiez Code.gs
Faites **Déployer → Gérer les déploiements → Modifier → Nouvelle version**, sinon l'ancienne version reste en ligne.

## Quand vous changez un prix
Modifiez `src/data/products.js` **et** le bloc `CATALOGUE` de `Code.gs`, puis redéployez le script. `npm test` échoue si les deux ne sont pas identiques.

## Quand vous changez les frais de livraison
Modifiez `src/lib/delivery.js` **et** `FREE_DELIVERY_MIN` / `DELIVERY_ZONES` dans `Code.gs`, puis redéployez le script (`npm test` vérifie qu'ils sont identiques).

## Sécurité : à savoir
- L'adresse `/exec` est publique (elle est dans le site). Elle ne permet que d'envoyer une commande ; lire les commandes exige le mot de passe.
- Ne donnez pas l'accès « éditeur » du Google Sheet à vos employés : un éditeur peut voir le script et le mot de passe. Pour eux, partagez le Sheet en lecture seule ou donnez-leur la page `/miro`.
- Plafond anti-spam : 30 commandes par tranche de 10 minutes, un client ne peut pas renvoyer deux commandes en moins d'une minute avec le même téléphone.
- Si vous exportez la feuille en CSV, importez-la en « texte » plutôt que de l'ouvrir directement dans Excel.
- Vos clients doivent être informés de l'usage de leurs données (loi marocaine 09-08) : le formulaire contient une courte mention ; complétez-la si besoin dans vos mentions légales.

## Données clients
La feuille contient des noms, téléphones et adresses : partagez-la uniquement avec les personnes qui gèrent les commandes.

## Alertes de commandes sur la PWA admin

1. Dans Firebase, enregistrer une application Web, activer Firebase Cloud Messaging API v1 et Firebase Installations API. Générer une paire de clés Web Push dans les paramètres Cloud Messaging.
2. Définir les variables publiques de compilation Vite suivantes en local et chez l’hébergeur, puis reconstruire le site.

```dotenv
VITE_FCM_PROJECT_ID=projectId
VITE_FCM_API_KEY=apiKey
VITE_FCM_APP_ID=appId
VITE_FCM_SENDER_ID=messagingSenderId
VITE_FCM_VAPID_KEY=cle_publique_web_push
```

3. Associer Apps Script au même projet Google Cloud via son numéro. Donner au compte qui exécute le déploiement le droit cloudmessaging.messages.create. Ajouter la propriété de script FCM_PROJECT_ID avec le même projectId. Conserver ADMIN_PASSWORD et les autres propriétés.
4. Mettre à jour Code.gs et inclure ces portées dans oauthScopes du manifeste appsscript.json en préservant les autres portées nécessaires.

```json
[
  "https://www.googleapis.com/auth/spreadsheets.currentonly",
  "https://www.googleapis.com/auth/script.send_mail",
  "https://www.googleapis.com/auth/script.external_request",
  "https://www.googleapis.com/auth/firebase.messaging"
]
```

5. Réautoriser le script et publier une nouvelle version du déploiement existant exécuté en tant que propriétaire. Tester sur HTTPS après publication du site. Ouvrir /miro, se connecter puis choisir « Activer les alertes ». Sur iPhone utiliser la PWA installée sur l’écran d’accueil. Fermer la PWA, passer une commande de test puis toucher la notification et vérifier la référence. Refaire le test avec la liste ouverte.
6. Réserver cette option aux appareils personnels. Les alertes continuent après déconnexion. Avant de céder un appareil, désactiver les alertes dans /miro. Pour révoquer tous les appareils, supprimer les propriétés PUSH_… et renouveler les accès admin si nécessaire. Les erreurs FCM sont journalisées sans interrompre la commande. Aucun nouvel essai automatique après une erreur d’envoi.

# MIROTECH — Commandes, e-mail, WhatsApp et Meta

Le site transmet les commandes à Google Apps Script, qui les enregistre dans Google Sheets. Le serveur recalcule toujours les prix à partir du catalogue côté serveur : il ne fait pas confiance à un montant envoyé par le navigateur.

## 1. Déployer le script

1. Ouvrez le Google Sheet qui contient les commandes.
2. Allez dans **Extensions → Apps Script**.
3. Remplacez le contenu du projet par le fichier `Code.gs` de ce dépôt, puis enregistrez.
4. Dans **Paramètres du projet → Propriétés du script**, ajoutez les propriétés listées ci-dessous.
5. Autorisez le script à accéder à Google Sheets, envoyer des e-mails et effectuer des requêtes externes quand Google le demande.
6. Allez dans **Déployer → Gérer les déploiements → Modifier → Nouvelle version**, puis déployez l'application Web. Gardez l'URL `/exec` actuellement utilisée par le site si le déploiement est mis à jour.

Pour une première installation : **Déployer → Nouveau déploiement → Application Web**, *Exécuter en tant que* : **Moi**, *Qui a accès* : **Tout le monde**. La lecture administrative des commandes reste protégée par `ADMIN_PASSWORD`.

## 2. Propriétés du script

Configurez les propriétés dans Apps Script, jamais dans GitHub ni dans le code source.

| Propriété | Obligatoire | Utilisation |
|---|---|---|
| `ADMIN_PASSWORD` | Oui | Mot de passe de la page admin (6 caractères minimum). |
| `NOTIFY_EMAIL` | Oui pour recevoir les e-mails | Adresse qui reçoit chaque nouvelle commande. |
| `KAPSO_API_KEY` | Oui pour WhatsApp | Clé API Kapso. |
| `KAPSO_PHONE_NUMBER_ID` | Oui pour WhatsApp | Identifiant du numéro WhatsApp dans Kapso/Meta. |
| `KAPSO_TEMPLATE_NAME` | Non | Nom du modèle WhatsApp ; défaut : `mirotech_confirmation_commande`. |
| `KAPSO_TEMPLATE_LANGUAGE` | Non | Langue du modèle ; défaut : `fr`. |
| `KAPSO_WEBHOOK_SECRET` | Oui pour les boutons | Secret partagé entre le webhook Kapso et Apps Script. Générer un nouveau secret aléatoire robuste et configurer la même valeur dans Kapso. |
| `META_PIXEL_ID` | Oui pour Purchase Meta | Identifiant du Pixel MIROTECH. |
| `META_ACCESS_TOKEN` | Oui pour Purchase Meta | Jeton d'accès Conversions API. |

**Sécurité :** un ancien secret webhook figurait dans le fichier Apps Script transmis pour analyse. Il faut le révoquer/remplacer dans Kapso et définir un nouveau `KAPSO_WEBHOOK_SECRET` dans les propriétés du script. Ne réutilisez pas le secret exposé. Ne partagez jamais les valeurs de ces propriétés ni de captures qui les révèlent.

## 3. Notifications e-mail et WhatsApp

À la création d'une commande :
- Apps Script vérifie les produits, les variantes et les quantités.
- Il recalcule le sous-total, les frais de livraison et le total à payer depuis son catalogue.
- Il enregistre la commande et son total en DH dans Google Sheets.
- Il envoie un e-mail à `NOTIFY_EMAIL` avec les articles, le détail des prix et le total à encaisser.
- Il envoie le modèle WhatsApp à l'acheteur avec les variables `customer_name`, `order_id` et `order_total`, puis les boutons rapides Confirmer / Annuler.

Le modèle WhatsApp approuvé dans WhatsApp Manager doit correspondre au contrat utilisé par le script :
- Corps : variables nom du client, numéro de commande et total.
- Bouton rapide d'index 0 : confirmation.
- Bouton rapide d'index 1 : annulation.

Les noms de variables doivent rester identiques à ceux du modèle Kapso configuré. Le script n'approuve ni ne crée le modèle WhatsApp à ta place.

### Réponse aux boutons WhatsApp

Le webhook Kapso doit envoyer à l'URL Apps Script `/exec` une requête JSON contenant :
- `action: "whatsappReply"`
- `secret` : la valeur partagée `KAPSO_WEBHOOK_SECRET`
- `phone` : le numéro du client
- `payload` : le jeton de la réponse rapide reçu de WhatsApp

Le script vérifie le numéro et le jeton uniques de la commande, puis met le statut à Confirmée ou Annulée et répond au client. Les jetons sont invalidés après la première réponse.

## 4. Synchronisation des prix et de la livraison

Le site affiche les prix dans `src/data/products.js`. Le backend conserve une copie de sécurité du catalogue dans le bloc `CATALOGUE` de `google-apps-script/Code.gs` et recalcule le montant côté serveur à partir de l'identifiant du produit, de l'index de variante et de la quantité.

Prix actuellement configurés :
- AI Box Android — Série Premium : 590 DH (2 Go / 16 Go) ; les variantes 750 DH et 990 DH sont marquées épuisées.
- AI Box Android — Série Standard : 499 DH (2 Go / 16 Go) et 650 DH (2 Go / 32 Go).
- Station de charge sans fil 5-en-1 : 385 DH.
- Adaptateur CarPlay & Android Auto 2-en-1 : 219 DH.

Livraison :
- gratuite dès que le sous-total dépasse 300 DH ou lorsqu'un produit du panier inclut la livraison gratuite ;
- sinon 20 DH à Casablanca et 40 DH dans les autres villes.

Quand un prix, une variante ou la disponibilité change, mets à jour le produit dans `src/data/products.js` et la même entrée dans le bloc `CATALOGUE` de `Code.gs`. Les règles de livraison doivent rester identiques dans `src/lib/delivery.js` et `Code.gs`. Lance `npm test` avant de publier pour vérifier la synchronisation.

Le navigateur n'envoie pas de prix : il envoie seulement les références de produits, les variantes, les quantités et la zone de livraison. Cela empêche un client de modifier le prix dans son navigateur.

## 5. Relier et publier le site

L'URL publique de l'application Web Apps Script est configurée directement dans `src/lib/orders.js`, dans la constante `ORDERS_API_URL`. Le site, la page admin et le suivi des commandes utilisent cette même constante.

URL actuellement configurée :
```
https://script.google.com/macros/s/AKfycbzpqDqM8ToEba0kZYDHiV3GpptPhYn_GXyIIg201xC_hxT8eAkzr7V2ke8lUfGM-A5FOg/exec
```

Quand tu crées un nouveau déploiement Apps Script avec une URL différente :
1. Remplace l'URL dans `src/lib/orders.js`.
2. Committe le changement sur GitHub ; l'intégration Cloudflare Workers Builds déclenche automatiquement un nouveau build de production après la fusion sur `main`.
3. Vérifie l'URL Apps Script `/exec` dans un navigateur : la réponse GET doit afficher `ok: true`, le service `mirotech-orders` et la version `2026-12-15-dynamic-prices-email-whatsapp-v2`.

Ne configure pas une ancienne valeur `VITE_ORDERS_API_URL` qui pourrait remplacer l'URL active : le dépôt utilise maintenant l'URL déclarée dans `src/lib/orders.js`.

## 6. Meta Conversions API

Le script envoie maintenant deux familles d'événements à Meta Conversions API :

- **Événements du site** : `PageView`, `ViewContent`, `AddToCart` et `InitiateCheckout`. Ils sont envoyés par le Pixel navigateur et par CAPI avec le même identifiant (`eventID` / `event_id`) afin que Meta les déduplique. Les envois serveur sont limités aux quatre événements autorisés, au domaine `mirotech.ma` et aux références produits du catalogue.
- **Achat réel** : `Purchase` reste envoyé uniquement au premier passage d'une commande au statut **Livrée**. Il utilise le total réellement recalculé et stocké dans la commande, la devise MAD et le numéro de commande comme identifiant.

Les propriétés `META_PIXEL_ID` et `META_ACCESS_TOKEN` doivent être définies dans Apps Script. Le Pixel utilisé doit être le Pixel MIROTECH (`1494371695948897`), jamais celui de ZAYANE.

Après avoir remplacé `Code.gs`, enregistrez le projet et déployez une **nouvelle version** de l'application Web (Déployer → Gérer les déploiements → Modifier → Nouvelle version). L'URL `/exec` ne change pas. Ouvrez ensuite cette URL : elle doit afficher la version `2026-12-18-meta-capi-web-events-v1`. Le site appelle l'action `metaEvent` seulement sur `https://mirotech.ma` ; si Apps Script n'a pas encore été redéployé, les événements navigateur continuent à fonctionner mais les copies serveur ne seront pas reçues.

## 7. Commandes et administration

- Les commandes arrivent dans l'onglet **Commandes**.
- La page admin `/miro` permet de consulter les commandes et de changer leur statut.
- Les statuts utilisés incluent Nouvelle, En attente, Confirmée, Livrée et Annulée.
- Quand une feuille existante ne contient que les 9 anciennes colonnes, le script ajoute les colonnes de suivi Meta et WhatsApp à droite ; il ne faut pas supprimer l'onglet ni les anciennes commandes.

Après une modification de `Code.gs`, crée une nouvelle version du déploiement Apps Script. Après une modification des prix visibles, republie aussi le site pour que les fiches produit et le panier reflètent les nouveaux prix.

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

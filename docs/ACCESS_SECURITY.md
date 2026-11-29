# STX Empire — état des accès

## En service
- Le calendrier et les analyses déjà publiés dans cet aperçu restent publics. Ne pas y mettre de contenu VIP ni de données personnelles.
- Le serveur refuse la synchronisation manuelle RPC et protège la synchronisation externe par `POST /api/cron/sync` avec `x-cron-secret`. Aucun secret en URL. La présence de la clé ne prouve pas qu’un planificateur l’appelle.
- La page `/vip` présente les tarifs et le contact WhatsApp / Orange Money communiqué par le propriétaire. Elle n'encaisse aucun paiement et n'attribue aucun droit.

## Non déployé : Forteresse d’accès
Avant de publier des données privées :
1. Configurer sur le domaine canonique un expéditeur transactionnel réellement délivrable, la vérification d’adresse et le parcours de récupération. Stocker les secrets côté serveur, jamais dans le bundle ou Git.
2. Provisionner manuellement un identifiant de compte propriétaire vérifié dans un canal administratif sécurisé. Ne jamais promouvoir une inscription à partir de l'adresse email seule. Valider MFA, récupération et réauthentification avant toute opération sensible.
3. Protéger toutes les RPC privées côté serveur, y compris les données consommées par les pages et les exports. Cookies HTTPS HttpOnly, sessions révocables avec expiration et limite VIP de 1; en-têtes privés sans cache. Tester la séparation rôle/compte et les appels anonymes.
4. Ajouter un registre d’invitations liées au destinataire : secret aléatoire stocké sous forme de condensat, expiration de 48 h par défaut et usage unique atomique, jamais consommé en GET. Historiser émissions, révocations, extensions, suspensions, tentatives et changements de droits, sans enregistrer de secrets.
5. Accorder Elite (22 000 FCFA) ou Suprématie (50 000 FCFA) pour 33 jours uniquement après paiement vérifié par un prestataire choisi ou attribution manuelle autorisée et auditée. Une invitation seule ne prouve pas le paiement. Ne pas ouvrir la Forteresse en production tant que les tests propriétaire, révocation, paiements et concurrence ne sont pas passés.

Aucun compte propriétaire, prestataire de paiement, service email ou verrouillage global n’a été activé dans cette mise à jour. La branche `amelioration` n’a pas été créée : le dossier de travail fourni ne contient pas de dépôt Git.

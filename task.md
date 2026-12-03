# STX — remise à niveau
- Priorité : calendrier du jour local depuis ESPN, indépendant de l’analyse et de la base, sans faux scores; cache de requêtes, états partiels.
- Accueil/matchs : date, fuseau, ligue, état et recherche; cartes réelles distinctes des recommandations; radar des écarts vérifiables, pas de faux mouvements.
- Préserver les pronostics figés; neutraliser les sélections périmées et les scores manquants.
- VIP : ne pas basculer la production sans parcours propriétaire vérifié ni signaler fictivement une activation/paiement.
- Vérifier source réelle, RPC, jours/fuseaux, builds et navigation mobile/desktop.
- Calendrier du jour, résultats, direct, fuseaux, panneaux 3D SVG et radar livrables; secours OpenLigaDB + page de tarifs en vérification. Pas de faux parcours VIP ni de verrouillage. Docs source et état dans docs/.
- Nouvelle directive : publication limitée aux prévisions calculées avant-match et complètes; masquer les autres après décompte. Compteurs et historique séparés, qualification plus stricte pour les coupons. Comparer uniquement des relevés ESPN de même marché, ne jamais déduire le volume de mises. Offre Elite contact manuel, sans transaction ni accès automatisé.
- Vérifié sur l’aperçu : lint sans erreur, typecheck des trois paquets, build, 21 tests. Chrome 320/390/1440 px : couverture des fiches, changement de journée, historique, direct, filtres coupons, mode mouvement réduit, lien VIP sans envoi. RPC réel le 29/11/2026 (Abidjan) : 27 prévisions à venir, 14 matchs à venir omis, 27 terminés avec prévision le 28/11, six tickets du jour et aucun direct pendant le contrôle. Recalcul live testé via données de test valides/invalides. Les deux voies de synchronisation refusent les requêtes anonymes (401).
- Aucun déploiement, accès privé, paiement automatisé, compte propriétaire ou notification configuré. Ne pas traiter l’aperçu comme un espace VIP sécurisé.

## Itération Or impérial
- Références inspectées : trois captures avec navigation haute, watchlist, métriques avant-match, mouvement à deux relevés et calcul 1X2. Pas de mention lisible « smdinc » dans les captures.
- Refaire palette et en-tête mobile; ajouter le ballon 3D local, résumés et visualisations légères. Conserver les règles de publication et des coupons.
- Élargir aux championnats domestiques disposant d’historique ESPN comparable. Mesurer le modèle face au marché sans marge sur les mêmes matchs figés. Protéger la fraîcheur du direct et afficher la couverture effective. Aucun cron externe établi.

## Finition : logos et coups d’envoi
- Périmètre : retouches front-end uniquement, conservation de l’Or impérial et des analyses; logos ESPN locaux, filtres par compétition, décompte partagé et motif discret. Vérifier compilation, stabilité mobile et transitions de temps.

## Scène des clubs, consensus et direct
- Réutiliser les blasons existants; une seule scène partagée. Mélanger trois variantes, contrôler cohérence de la matrice et transparence de l’accord. Conserver les archives et seuils des coupons.
- Rafraîchir les relevés chauds sans tâche supplémentaire, tester les données périmées et les vrais matchs disponibles, exécuter un contrôle historique chronologique sans cotes et vérifier l’aperçu sur trois largeurs.
- Vérifié sur l’aperçu : synchronisation ESPN sans erreur, 26 analyses mises à jour, 10 prévisions v2 le 2 décembre et 41 matchs terminés publiés le 29 novembre. Navigateur à 320, 390 et 1440 px. Aucun direct ESPN en cours aux vérifications, scénarios simulés couverts par les tests. Archives préservées (aucun nouveau gel ni mise à jour des versions précédemment archivées). Bilan chronologique dans docs/FOOTBALL_DATA.md.

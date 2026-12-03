# STX EMPIRE — Design system

- **Ambiance** : terminal quantitatif privé. Fond noir profond (#05060A), bleu nuit (#0B1020), graphite (#141824). Accent or métallique (#D4AF37 / #F1D57A), cyan électrique (#22D3EE) pour les données calculées, blanc cassé (#ECE8DF) pour le texte.
- **Typo** : Poppins (UI, titres 600/700, tracking serré), JetBrains Mono (tous les chiffres, cotes, probabilités).
- **Statuts** : Gagné #22C55E, Perdu #EF4444, En attente gris #6B7280. Confiance élevée = or, moyenne = cyan, faible = gris.
- **Composants** : panneaux à bordure 1px blanc 8 %, fond graphite translucide, coins 14px, en-têtes de section en petites capitales mono or. Tables denses, chiffres alignés à droite.
- **Provenance** : chaque bloc chiffré porte une étiquette de nature (RÉEL · ESPN / CALCULÉ · moteur / NON DISPONIBLE).
- **Motion** : entrée en fondu décalé unique, désactivée par prefers-reduced-motion. Skeletons pendant chargement.
- **Layout** : mobile d'abord, barre d'onglets en bas sur mobile, rail latéral sur desktop.

## Extension calendrier — Omni-Matrix
- Palette étendue : obsidienne #050810, nuit #0A1128, traits bleu ardoise, or métallique et cyan tactique. Conservation de Poppins / JetBrains Mono.
- Grand panneau éditorial asymétrique, date locale en clair et illustration SVG de terrain isométrique avec profondeur; pas de média lourd. Cartes de match comme panneaux de stade, blasons ESPN, noms lisibles sur mobile.
- Flux séparés : pronostics admissibles avec cotes, calendrier réel avec résultats et statuts, radar des écarts actuels uniquement. Les contrôles se replient sur petits écrans; la date et le fuseau sont toujours explicites.

## Terminal diamant / or
- Une seule grille de prévisions classées; résultats déplacés vers Historique. Score exact estimé au centre, probabilité du scénario en or, résultat réel séparé, confiance textuelle.
- Bleu diamant (#07132b, #112b55), éclats métalliques (#ffe9a7, #a97827); accès Elite en bandeau et en tête de navigation. Décor CSS de huit pièces et gemmes au maximum, derrière le contenu, masqué en mouvement réduit, pause à la demande.

## Édition Or impérial
- Palette globale : noir bronze, ambre profond, or brossé, champagne et diamants argentés; vert/rouge réservés aux états ou aux mouvements de prix. Panneaux de prévision et calcul à fond doré clair pour la lecture.
- Accueil : grand monogramme STX, couronne et ballon à maillage 3D doré, orbite de pièces et diamants. Canvas local sans moteur externe ni vidéo. Pause globale et respect du réglage système.
- Mobile : navigation compacte à six onglets dans l’en-tête fixe au défilement, VIP dans la ligne de marque. Pas de barre au pied. Desktop : rail existant.
- Références : watchlist filtrable, fiche sélectionnée avec score modal et couverture des trois scénarios, tracés de prix ouverture/dernier relevé, matrice 1X2 interactive et barres de probabilités. Aucune donnée d’exemple utilisée sur le site.

## Finition Or impérial — Compétitions
- Emblèmes de compétitions en couleurs d’origine, sur un médaillon clair pour la lisibilité; un liseré de couleur identifie chaque compétition sans remplacer son nom. Filtres rapides pour les ligues présentes dans le programme, avec nombre de pronostics.
- Coup d’envoi local visible à côté d’un compte à rebours discret. Accent or à moins d’une heure; une fois l’heure passée, le statut attend la confirmation de la source. Aucun chronomètre sur les matchs en direct ou terminés.
- Motif de losanges ton sur ton limité à la scène du score, sans animation supplémentaire. Logos hébergés localement; aucune dépendance ni requête de données supplémentaire pour le décompte.

## Scène des clubs et consensus
- Deux blasons en couleurs d’origine, agrandis et légèrement floutés de part et d’autre. Voile bronze et noyau sombre au centre. Blasons lisibles au premier plan; fond purement décoratif, sans mouvement ni nouveaux médias.
- Score principal et scénarios issus de la même distribution; accord des variantes distinct de la probabilité. Afficher le résultat ESPN séparément de l’estimation finale et signaler tout repli sur l’avant-match.

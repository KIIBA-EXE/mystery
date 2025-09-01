# Guide MJ – Escape Room Narratif (MVP)

Bienvenue ! Ce guide aide le Maître du Jeu (MJ) à animer l’escape room.

## Rôles et objectifs
- MJ : lance la partie, gère le rythme, donne des indices, passe à l’énigme suivante.
- Joueurs (2–8) : collaborent pour résoudre les énigmes avant la fin du chrono global.

## Démarrer une partie
1. Ouvrir le client: http://localhost:5173/
2. Cocher « MJ ? », entrer un pseudo, mot de passe MJ: `CacaPipi`, puis « Rejoindre ».
3. Demander aux joueurs de rejoindre (pseudos prédéfinis, sans cocher MJ).
4. Cliquer « Démarrer la partie » quand tout le monde est là.

## Déroulé d’une partie (mécaniques actuelles)
- Un seul chrono global de 30 minutes (affiché en haut à droite de l’écran de jeu).
- Les joueurs proposent des réponses puis votent. Quand tous les joueurs ont voté, la proposition majoritaire est validée automatiquement.
- Si la réponse choisie est FAUSSE: pénalité -10s sur le chrono global et les joueurs peuvent retenter (propositions/votes remis à zéro).
- Si la réponse est JUSTE: passage à l’énigme suivante. Victoire des joueurs quand toutes les énigmes sont résolues avant 0:00.
- Le MJ gagne si le chrono tombe à 0.
- Indices: les joueurs envoient une question d’indice (message court). Le MJ répond; chaque indice retire -5s au chrono global.
- Anti-spam indice: un joueur doit attendre ~20s entre deux demandes (compte à rebours affiché côté joueur).
- Notes: carnet de notes collaboratif en temps réel (panneau à droite pour les joueurs, dans le panneau MJ pour le maître).

## Interface MJ
- Panneau latéral: indices utilisés, énigmes complétées, joueurs, nombre de propositions.
- Liste des demandes d’indices avec la question du joueur; saisir la réponse dans le champ pour l’envoyer (-5s auto).
- Boutons: « Démarrer la partie », « Compter les votes », « Réinitialiser ».

## Conseils d’animation (trame)
- Intro brève (30–60s): thème, contexte, règles (indices coûtent du temps; votes).
- Rythme: encourage les échanges courts, relance si silence >10s.
- Indices graduels:
  1. Reformuler l’énigme.
  2. Réduire le champ (catégorie, contexte).
  3. Indice quasi-direct si blocage.
- Dynamique: valorise les trouvailles, distribue la parole, temporise les leaders.
- Clôture: récap, feedback.

## Personnalisation
- Énigmes: modifiables dans `server/index.js` (tableau `puzzles`). Les champs optionnels `game`, `type`, `data` permettent d’activer un mini-outil visuel côté client.
- Pénalités: -5s par indice (`giveHint`), -10s mauvaise réponse (dans la résolution des votes).
- Chrono: 30 minutes dans `startGame()` (1800 secondes).

## Dépannage rapide
- Le bouton « Démarrer » n’apparaît pas: vérifier que vous êtes bien MJ (mot de passe OK) et (MJ) s’affiche à côté de votre pseudo.
- Les joueurs restent en « Attente du MJ »: relancer le serveur (`npm start` dans `/server`) et recharger le client (`npm run dev` dans `/client`).
- Le chrono ne bouge plus: rafraîchir tous les onglets, vérifier la console serveur.

Bon jeu !

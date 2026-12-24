# 🔔 BLOC DE RAPPEL — checklist de test après CHAQUE mise à jour

> Version de référence : **v1.3.118**, cache **`roadtap-v124`**. Après un push, refaire ce test. Les checklists historiques restent dans `docs/QA.md`.

## 1. Arrêter l'ancien serveur

- Terminal encore ouvert → `Ctrl+C`
- Sinon : Windows PowerShell → `Get-NetTCPConnection -LocalPort 8080 | Select-Object -ExpandProperty OwningProcess | ForEach-Object { Stop-Process -Id $_ -Force }` ; Mac/Linux → `lsof -ti:8080 | xargs kill`

## 2. Dernière version + serveur

```bash
cd road-game
git pull origin vibe/road-tap-pwa-264a24
python3 -m http.server 8080
```

## 3. Ouvrir + vider le cache

`http://localhost:8080` puis **Ctrl+Shift+R** (obligatoire après un bump de `CACHE`). Téléphone (même Wi-Fi) : `http://<IP-du-PC>:8080`.

## 4. Checklist v1.3.118 (~10 min)

### Chantier 4 — 120 Hz, petits écrans, Worker
- [ ] 360×640 et 390×844 : Menu, Niveaux, Garage, Classement, Fin de course, Paramètres, HUD — aucun scroll horizontal
- [ ] Encoche / TWA : HUD, pause et boutons restent dans la zone sûre (`safe-area`)
- [ ] Cibles tactiles principales ≥ 44 px (Jouer, hubs, pause, aide HUD, chips niveaux / classement)
- [ ] Premier tap / premier PARFAIT / Fever : son immédiat, pas de hitch image
- [ ] Reprise après changement d’onglet : la voiture ne saute pas
- [ ] Ctrl+Shift+R après bump `roadtap-v124`

## 4bis. Checklist v1.3.117 (~10 min)

### Chantier 3 — écran de fin, carte PNG
- [ ] Fin de course 390×844 : score et pièces montent, barre **Passe de Route** avance, **Rejouer** est le gros bouton du pouce
- [ ] Callout de rang : `Plus que +N pts pour passer #X`, `🏆 Nouveau record !` ou `#1 du classement !`
- [ ] Palier / récompense de saison : badge ou raccourci **Récompense à réclamer**
- [ ] **📸 Partager la carte** : PNG 1080×1350 ; mobile = partage fichier ; desktop = téléchargement `roadtap-score-<niveau>.png` + lien copié
- [ ] Fantôme : **Revanche**, **Renvoyer mon fantôme**, **Défier un ami** toujours là
- [ ] reduced-motion : score, pièces et XP affichés tout de suite, sans animation
- [ ] Ctrl+Shift+R après bump `roadtap-v123`

## 4bis. Checklist v1.3.116 (~10 min)

### Chantier 2 — menu, niveaux, garage live
- [ ] **Menu** 390×844 : Course du Jour + ▶ Jouer dominent ; hubs Niveaux / Classement / Garage / Boutique / Passe / Paramètres sans texte coupé
- [ ] Badges menu : série 🔥, récompense de saison 🎁 si un palier est à réclamer, pièces visibles
- [ ] **Niveaux** : filtres Tous / Campagne / Sans repère / Survie ; cartes 201–205 distinctes ; badges record / étoiles / verrou
- [ ] Desktop : grille 2 colonnes des niveaux, menu plus large
- [ ] **Garage / Boutique** : aperçu live voiture + traînée sur mini-route ; toucher un skin verrouillé = aperçu sans achat
- [ ] reduced-motion ou Animations réduites : aperçu figé ; fermer Garage = plus d’animation CPU
- [ ] Ctrl+Shift+R après bump `roadtap-v122`

## 4bis. Checklist v1.3.115 (~10 min)

### Chantier 1 — game feel, haptics, calibration
- [ ] **Paramètres** : toggle **Vibrations haptiques** ON par défaut ; OFF coupe tout retour tactile
- [ ] En course Android : PARFAIT = tic sec, BIEN = tap léger, RATÉ = double bump, Fever / victoire / record distincts
- [ ] **Avancé** : slider Bluetooth puis **Calibrer en 5 taps** ; métronome 120 BPM, pastilles 1/5…5/5, pad tactile / souris / Espace
- [ ] Résumé **Offset calibré : ±N ms**, slider mis à jour ; **Recommencer** et **Réinitialiser (0 ms)** ; fermer stoppe le son
- [ ] Impact essieu/ligne : anneau PARFAIT / BIEN / RATÉ ; reduced-motion = pas de zoom ni sparks
- [ ] Sparks d’impact teintés selon la voiture / traînée équipée
- [ ] Ctrl+Shift+R après bump `roadtap-v121`

## 4bis. Checklist v1.3.114 (~10 min)

### Wave 2 — classement
- [ ] **Classement** : onglets Tous / Amis, modes et niveaux en défilement horizontal, lisibles en 390×844
- [ ] **Podium** Or / Argent / Bronze dès qu’il y a des scores, liste à partir du #4
- [ ] **Ta position** visible si tu es classé ; ta ligne est surlignée
- [ ] Badge **En ligne** / **Local** ; diagnostic replié
- [ ] Amis : Accepter / Refuser, **Défier**, Course du Jour avec le même podium
- [ ] Ctrl+Shift+R après bump `roadtap-v120`

## 4bis. Checklist v1.3.113 (~10 min)

### Wave 1 — polish
- [ ] **Double vue** terminé avec Google + pseudo : score envoyé, pas de « Envoi refusé »
- [ ] Guide **Où viser ? le 0 ms** : 3 vignettes lisibles (téléphone + desktop)
- [ ] Menu : musique douce après le 1er geste ; fondu en course ; mute respecté
- [ ] Replay : barre scrubable, 0,25× / 0,5×, badge d’input
- [ ] Ctrl+Shift+R après bump `roadtap-v119`

## 4bis. Checklist v1.3.112 (~10 min)

### Sprint 8 — Passe de Route
- [ ] Menu : bannière **Passe de Route** (saison du mois UTC, palier X/15, barre, jours restants)
- [ ] Pastille si une récompense est prête ; ouverture de l’écran 15 paliers
- [ ] **Réclamer** une fois ; second tap = déjà réclamé, pas de double pièces
- [ ] **Tout réclamer** si plusieurs paliers prêts
- [ ] Sans Pack Supporter : voie premium verrouillée + bouton vers **Soutenir & Cosmétiques**
- [ ] Traînée / badge / titre de saison équipables au Garage
- [ ] Viewport 390×844 : pas de débordement horizontal
- [ ] Ctrl+Shift+R après bump `roadtap-v118`

## 4bis. Checklist v1.3.111 (~10 min)

### Sprint 7 — Synchronisation BPM réelle
- [ ] Niveau 1 : groove audible, kick sur les temps, PARFAIT aligné avec le beat
- [ ] Pause / onglet caché / menu : le groove s’arrête ; reprise propre
- [ ] Paramètres → Avancé : **Décalage audio (Bluetooth)** −150…+150 ms, persisté
- [ ] Effets visuels réduits : plus de pulse sur la ligne de jugement
- [ ] Ancien replay / fantôme : toujours jouable
- [ ] Ctrl+Shift+R après bump `roadtap-v117`

## 4bis. Checklist v1.3.110 (~10 min)

### Sprint 6 — Défis fantômes
- [ ] Ancien lien `?replay=` : sélecteur **Regarder le replay** / **👻 Affronter ce fantôme**
- [ ] Affrontement : même piste, fantôme holographique + pseudo, badge `👻 +N` / `👻 -N`
- [ ] Fin : carte Défi Fantôme, Revanche, **Renvoyer mon fantôme**
- [ ] Fin de partie : **Défier un ami** (classique, Sans repère, Course du Jour, Survie)
- [ ] Ctrl+Shift+R après bump `roadtap-v116`

## 4bis. Checklist v1.3.109 (~10 min)

### Sprint 5 — Course du Jour mondiale
- [ ] Menu : carte **Course du Jour** (date UTC, thème, pastille modificateur, compte à rebours, record, 🔥, Jouer)
- [ ] **Jouer** lance la piste du jour ; Mode Fever fonctionne comme ailleurs
- [ ] Terminer : +120 🪙 une seule fois aujourd’hui ; série mise à jour
- [ ] **Classement** ouvre le Classement du Jour ; hors ligne, le record local s’affiche
- [ ] Replay / partage d’une Course du Jour : même piste
- [ ] 390×844 : pas de débordement horizontal, menu toujours scrollable
- [ ] Ctrl+Shift+R après bump `roadtap-v115`

## 4ter. Checklist v1.3.108 (~10 min)

### Sprint 4 — Mode Fever & juice
- [ ] HUD : jauge Fever compacte sous le score, jamais sur la ligne de jugement
- [ ] PARFAIT : étincelles + anneau, texte qui rebondit ; combo PARFAIT : pitch qui monte (plafonné)
- [ ] Jauge à 100 % : **MODE FEVER**, `FEVER ×1.5`, halo or/néon, lignes de vitesse, carillon
- [ ] Pendant Fever, hits de ligne ×1.5 ; pièces de fin basées sur le score hors bonus
- [ ] RATÉ / collision : micro-secousse courte ; retry ou autre niveau : jauge à 0
- [ ] Replay : même score Fever, lecture déterministe
- [ ] Paramètres → Avancé → **Effets visuels réduits** : plus de secousse ni flash intense
- [ ] Ctrl+Shift+R après bump `roadtap-v114`

## 4bis. Checklist v1.3.107 (~10 min)

### Sprint 3 — Soutenir & cosmétiques
- [ ] Boutique → **Soutenir** : 3 packs, badge « 100 % cosmétique • Sans pub », prix indicatifs hors Play
- [ ] Note : « Achats disponibles via l'app Google Play — toujours 100 % sans pub » — pas de dialogue d’erreur
- [ ] **Restaurer mes achats** : toast clair
- [ ] Les 29 voitures pièces restent achetables comme avant
- [ ] Ctrl+Shift+R après bump `roadtap-v113`

## 4bis. Checklist v1.3.106 (~10 min)

### Sprint 2 — replays, décor, easter eggs
- [ ] Fin de partie : **🔗 Partager le replay** ouvre le partage natif, sinon toast « Lien du replay copié ! »
- [ ] Ouvrir le lien sur un autre téléphone : le Replay Player démarre tout seul (bannière, pause, 1×/2×, **Jouer ce niveau**)
- [ ] `?replay=nimp` : toast « Replay illisible » et menu normal
- [ ] Ville / Nuit / Neige : bas-côtés plus riches, lignes de jugement toujours nettes
- [ ] 7 taps sur le logo ROAD TAP ou le numéro de version : secret +91 🪙 une seule fois

## 4bis. Checklist v1.3.105 (~10 min)

### Sprint 1 — gameplay & UX
- [ ] Économie : un clear de niveau 1 rapporte nettement moins qu’en 1.3.104 ; Berline rouge / Citadine bleue restent accessibles tôt ; Supercar / F1 restent des jalons
- [ ] Sauvegarde existante : pièces et voitures déjà débloquées inchangées après mise à jour
- [ ] Niveau 11 jouable après le 10 ; trafic et alertes plus lisibles qu’aux niveaux 14–15
- [ ] Paramètres : Audio, Vibrations, Compte & cloud, Infos visibles ; le reste dans **Avancé**
- [ ] Jouer → section **Niveaux spéciaux — Sans repère** ; pastille sur les cartes ; en partie, pas de ligne d’aide blanche, les lignes de route restent visibles
- [ ] Niveaux 1–15 : ligne d’aide toujours présente

## 4bis. Checklist v1.3.104 (~10 min)

### Pages légales v1.3.104
- [ ] Paramètres → Infos : Confidentialité, Conditions d’utilisation **et** Mentions légales, lisibles, retour au jeu
- [ ] `cgu.html` : plus de `[À COMPLÉTER PAR L’ÉDITEUR]` ni de bandeau brouillon ; éditeur anonyme LCEN ; `contact@roadtap.uk`
- [ ] `mentions-legales.html` : éditeur, hébergement (GitHub Pages, Cloudflare, Firebase), propriété intellectuelle, lien confidentialité
- [ ] `privacy.html` : contact RGPD `contact@roadtap.uk` ; lien vers les mentions légales
- [ ] Aucune erreur console sur le jeu ni sur les trois pages légales

### Correctifs v1.3.103
- [ ] En partie, `#hud-score` affiche les points (plus le chrono). Le chrono reste dans `#hud-time`
- [ ] Pause / onglet caché : musique coupée, reprise au retour
- [ ] Pilote : un swipe ne compte plus comme un tap de ligne
- [ ] Dépassement : points + vitesse, combo inchangé
- [ ] Bloqué dans le trafic : −1 ❤️, la partie continue s’il reste des vies
- [ ] Niveau 4 : passage piéton inchangé (tap ignoré pendant la traversée)

## 4bis. Checklist v1.3.102 (~10 min)

### Menu et compte
- [ ] Menu : ▶ Jouer, Défi du jour, Boutique, Classement, Plus. Pied : `v1.3.104` + pastille serveur
- [ ] Paramètres → Infos : liens Confidentialité (`privacy.html`), Conditions d’utilisation (`cgu.html`) et Mentions légales (`mentions-legales.html`), lisibles, avec retour au jeu
- [ ] ▶ Jouer et le tutoriel marchent **sans compte ni pseudo**
- [ ] Plus : Garage, Défis, Replays, Tutoriel, Succès, Paramètres. Retour → Plus
- [ ] Classement s’ouvre sans compte (lecture). « Mon pseudo » : Google + pseudo pour y apparaître. Pas de case opt-in

### Tutoriel
- [ ] Premier lancement : 3 gestes (tap, PARFAIT, raté volontaire), puis les niveaux
- [ ] Niveau 4 / 6 / 11 : une leçon, une seule fois. Quitter la leçon la repropose
- [ ] Plus → Tutoriel une 2ᵉ fois : pas de second +80 🪙

### Gameplay
- [ ] Niveau 1 en Auto école, 6 en Permis A, 11 en Pilote, même si le sélecteur Survie est ailleurs
- [ ] PARFAIT / BIEN / OK + combo seulement sur PARFAIT. Clic dans le vide = −1 ❤️
- [ ] Vies : 3 en Auto école, 5 en Permis A / Pilote. Raté = +0,5 s au chrono
- [ ] Permis A : zones par défaut gauche = AV, droite = AR ; chaque ligne deux fois
- [ ] Pilote : ◀ ▶ ou swipe ; rester à gauche face au trafic = fin « voiture de face »
- [ ] Ville 4–5 : passage piéton = ligne à taper ; la voiture s’arrête pour le piéton
- [ ] Niveau 4 : à l’arrêt, un tap avant la fin de traversée ne valide pas la ligne ; la voiture d’en face ne percute pas le piéton
- [ ] En partie, la voiture ne flotte plus. Musique stable dès le départ et aux premiers combos ; le tic optionnel marche encore
- [ ] Dernier raté : « Continuer — +2 s » (pas de pièces, pas de pub). ❤️ remis, chrono +2 s
- [ ] Après Continuer : score hors classement, défi du jour non validé
- [ ] Premier game over : « S’entraîner » (vies infinies, hors classement). Le second ne le repropose pas

### Paramètres et accessibilité
- [ ] Tic des lignes : décocher, jouer, le classement reste possible si le compte est lié
- [ ] Fenêtres élargies / marqueur 0 ms / entraînement / calibration latence : hors classement

### Économie, boutique, rétention
- [ ] Niveau 1 gratuit. Finir le 5 ouvre le 6 sans achat. Finir le 6 permet d’acheter le 7
- [ ] Survie ∞ verrouillée tant que les 15 niveaux ne sont pas terminés
- [ ] Boutique : 29 skins, 13 modèles, effets, 5 thèmes, packs, sons. Garage pour équiper
- [ ] 27 succès. Défi du jour sur le menu ; s’il vise un niveau verrouillé, le jeu l’explique
- [ ] Replays : 10 dernières parties, lecture et export `.json`
- [ ] Samedi/dimanche : Week-end doré + Orage hebdo visibles ; pièces ×2

### PWA / hors ligne / serveur
- [ ] Hors ligne après 1er chargement : le jeu se relance
- [ ] Pastille serveur : 🟢 si Firebase + App Check OK ; 🟠/🔴 sinon (401 sans jeton App Check = Enforce probable)
- [ ] `node tests/core.test.mjs && node tests/game.smoke.test.mjs` → OK
- [ ] CI : job `test` vert (core, smoke, tutorial, break, auth, appcheck, audit)

## 5. Remonter un bug

Noter : attendu / observé, appareil + navigateur, niveau + difficulté. Corriger sur `vibe/road-tap-pwa-264a24`.

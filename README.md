# 🚗 Road Tap Racer

Jeu d'arcade de rythme **façon Piano Tiles** : une voiture roule sur une route et le joueur tape au moment où les **roues atteignent une ligne blanche**. Jugement PARFAIT / BIEN / OK, combo sur PARFAIT, score et chrono.

Version courante : **v1.3.118** (`js/config.js`), cache service worker **`roadtap-v124`**, sonde `version.json` = `1.3.118`.

Le jeu est une **PWA** vanilla (HTML5 Canvas 2D + modules ES, zéro dépendance, zéro build) : jouable dans un navigateur moderne, installable, hors ligne après le premier chargement. Hébergé sur [https://roadtap.uk](https://roadtap.uk). Publiable sur Google Play via TWA une fois les Digital Asset Links finalisés.

On **joue sans compte et sans pseudo**. Le classement en ligne et la sauvegarde cloud demandent une connexion Google et un pseudo.

## 🎮 Fonctionnalités

- **Mode unique** (depuis v1.3.77) : score + chrono. Raté = **+0,5 s**. Continuer = **+2 s** (un bouton, pas de pièces, pas de pub). Une partie qui a utilisé Continuer n’envoie pas le score et ne valide pas le défi du jour ; le chrono compte les +2 s.
- **Jugement** : PARFAIT ±45 ms, BIEN ±100 ms, OK ±160 ms. Combo uniquement sur PARFAIT (plafond ×3). Points de base : 100 / 60 / 25.
- **Mode Fever** (v1.3.108) : jauge PARFAIT/BIEN/RATÉ ; à 100 %, 7,5 s de bonus ×1.5 sur les hits de ligne. Les pièces restent sur le score de base.
- **Course du Jour** (v1.3.109) : piste mondiale unique, seedée par la date UTC. Même jour = même thème, longueur, vitesse, lignes et modificateur (`Classique`, `Sans repère`, `Rythme+`). Série 🔥, +120 🪙 une fois par jour, classement `/dailyLeaderboard/<YYYY-MM-DD>`.
- **Vies** : 3 ❤️ en Auto école, 5 en Permis A / Pilote. Ligne manquée **ou clic dans le vide** = −1 ❤️. Au dernier raté : overlay Continuer / Recommencer / Abandonner. Au **premier** game over, un bouton propose l’entraînement (vies infinies, hors classement).
- **Difficulté collée au palier** : niveaux 1–5 Auto école (tap partout), 6–10 Permis A (chaque ligne deux fois, essieux AV/AR), 11–15 Pilote (voies manuelles). Le sélecteur de difficulté ne change que la **Survie ∞**.
  - **Auto école** : tap n'importe où.
  - **Permis A** : zones par défaut **gauche = AV, droite = AR** (option haut/bas dans Paramètres). Chaque essieu est jugé séparément.
  - **Pilote** : boutons ◀ ▶ ou swipe. ◀ double, ▶ revient à droite. La voiture ne revient pas toute seule. Rester à gauche face au trafic = fin « voiture de face ».
- **Passages piétons** (niveaux 4–5) : la bande zébrée est une ligne à taper ; un piéton qui traverse fait s’arrêter la voiture, sans pénalité de combo.
- **Tutoriel** : au premier ▶ Jouer, 3 gestes (tap, PARFAIT, raté). Leçons ensuite : passage piéton au niveau 4, Permis A au 6, Pilote au 11. Rejouable via Plus → Tutoriel. Les +80 🪙 ne sont versés qu’une fois.
- **15 niveaux** + **Survie ∞** (id 99, verrouillée tant que les 15 n’ont pas été terminés) + **Week-end doré** (id 100) et **Orage hebdo** (id 900), visibles seulement samedi/dimanche.
- **11 thèmes** de route (Autoroute, Ville, Désert, Neige, Halloween, Noël, Été, Contraste élevé, Nuit, Néon, Coucher de soleil). Météo cosmétique achetable (pluie, neige).
- **Économie — 3 monnaies** : 🪙 Pièces (Auto école), 🎓 Badges permis (Permis A), 🏁 Trophées (Pilote). Niveaux 1, 6 et 11 gratuits. Coûts : 2–5 = 150/300/500/800 pièces ; 7–10 = 800/900/1000/1100 badges ; 12–15 = 1100/1200/1300/1400 trophées. Niveau N achetable seulement après avoir **terminé** N−1. Gains week-end ×2 le samedi/dimanche ; les ids 100 et 900 paient comme un niveau 15.
- **Boutique cosmétique** : 29 skins, 10 effets, 5 thèmes boutique, 2 packs, 3 packs de sons. Voitures en **vue de dessus** : 13 modèles × 7 styles. Garage séparé (Plus → Garage).
- **27 succès**. Défi du jour (bouton du menu), quêtes hebdo, streak, saison hebdo (`/seasons`), duels asynchrones, classement amis par demandes.
- **Replays** : 10 dernières parties en local, export `.json`. Liens `?replay=` (v1.3.106) toujours valides.
- **Synchronisation BPM** (v1.3.111) : groove WebAudio calé sur un vrai tempo par palier, lignes quantifiées sur la grille, pulse visuel, décalage Bluetooth −150…+150 ms dans Paramètres → Avancé.
- **Passe de Route** (v1.3.112) : saison cosmétique mensuelle UTC (`YYYY-MM`), 15 paliers d’XP gagnés en jouant, Voie Gratuite (pièces modestes, badges, titres, traînée au palier 15) et Voie Supporter (cosmétiques de prestige, débloquée par le Pack Supporter). Les cosmétiques réclamés restent après le changement de mois.
- **Défi fantôme** (v1.3.110) : un lien `?replay=` ou `?challenge=` propose **Regarder le replay** ou **Affronter ce fantôme**. La voiture de l’ami apparaît en hologramme, le HUD affiche l’écart de score, et la fin de partie permet Revanche / renvoyer son fantôme.
- **Tic des lignes** optionnel (Paramètres, allumé par défaut, −45 ms). Le couper laisse le classement ouvert.
- **Accessibilité** : fenêtres élargies, daltonien, zones haut/bas, gros doigts, animations réduites, contraste élevé, marqueur 0 ms, gaucher, calibration latence, touches personnalisables. Plusieurs aides excluent le classement (`canSubmitToLeaderboard`).
- **Classement** : local par défaut. En ligne via Firebase RTDB si configuré. Envoi seulement avec compte Google + pseudo, sans Continuer, score plausible, et sans aide excluante. Filtres difficulté / niveau / saison / amis. Lecture du classement possible sans compte.
- **Sauvegarde** : `localStorage` clé `roadtap_save_v1`. Cloud `players/<uid>` si Google lié.
- **PWA** : manifest, service worker, icônes, sons WebAudio. `version.json` n’est jamais caché par le SW ; si le serveur est plus récent, reset SW une fois par session.
- **Contrôles** : tactile, ou clavier (Z / ↑ = AV, S / Espace / ↓ = AR, ← → = voies, R = recommencer, P = pause).

Aucune publicité dans le jeu. `js/ads.js` : `watchRewarded` appelle `onDone(false)` (pub rewarded retirée en v1.3.96). Monétisation prévue : 100 % cosmétique, jamais pay-to-win.

## 📁 Structure

```
index.html               Page unique (menu, Plus, niveaux, boutique, garage, succès, classement, défis, replays, paramètres, fin, pause)
css/style.css            Style de l'interface
js/data.js               Données : thèmes, 15 niveaux + Survie ∞ + week-end, skins, effets, succès
js/core.js               Logique pure (Node) : jugement, score, génération, éligibilité classement
js/daily.js              Course du Jour : seed UTC, piste déterministe, série, récompense
js/game.js               Moteur Canvas : route, paintCar vue de dessus, trafic, piétons, météo
js/store.js              Sauvegarde localStorage + fusion cloud
js/audio.js              SFX WebAudio + musique + tic des lignes
js/leaderboard.js        Classement local / Firebase (scores, speedrun, saisons, défis, amis)
js/cloudsave.js          Sauvegarde cloud players/<uid>
js/analytics.js          Événements analytics Firebase (best-effort, écriture seule)
js/auth.js               Connexion Google (SDK gstatic, zéro build)
js/appcheck.js           App Check : header X-Firebase-AppCheck sur les appels RTDB
js/tutorial.js           Tutoriel d'accueil + leçons 4 / 6 / 11
js/config.js             Config Firebase publique + VERSION — voir docs/FIREBASE.md
js/ads.js                Stub : rewarded retiré (v1.3.96)
js/main.js               Point d'entrée : boot + câblage des écrans
js/state.js              État de session partagé
js/dom.js                Helpers DOM
js/session.js            Partie, tutoriel, fin de run, boucle
js/input.js              Tactile, clavier, swipe
js/ui-*.js               Menus, boutique, classement, paramètres, compte
js/cloud-sync.js         Push cloud pull-merge-push
js/pwa.js                Sonde de version + reset SW
manifest.webmanifest     Manifeste PWA
sw.js                    Service worker — bumper CACHE à chaque déploiement
version.json             Sonde anti-SW-obsolète (même version que VERSION)
database.rules.json      Règles RTDB à publier dans la console
icons/                   Icônes PWA
.well-known/assetlinks.json  Digital Asset Links TWA (empreinte SHA-256 encore placeholder)
docs/                    GAME_DESIGN, QA, MARKETING, LEGAL, MONETIZATION, FIREBASE, SECURITY
PRIVACY.md / privacy.html  Politique de confidentialité (https://roadtap.uk/privacy.html)
CGU.md / cgu.html          Conditions d’utilisation (https://roadtap.uk/cgu.html)
MENTIONS_LEGALES.md / mentions-legales.html  Mentions légales (https://roadtap.uk/mentions-legales.html)
tests/                   core, smoke, tutorial, break, auth, appcheck
tools/                   audit.mjs, make_icons.py, make_store_assets.mjs, balance_sim.mjs
store/                   Pack Google Play (icône, bannière, captures, fiche FR)
android/                 Projet TWA Bubblewrap (`uk.roadtap.game`) + guide Play
```

## ▶️ Lancer en local

```bash
cd road-game
python3 tools/make_icons.py   # une seule fois si icons/ manque
python3 -m http.server 8080
# http://localhost:8080
```

`localhost` suffit pour le service worker. Android/iOS demandent HTTPS.

## 📱 Installer la PWA

- **Android (Chrome)** : ⋮ → « Ajouter à l'écran d'accueil ».
- **iPhone/iPad (Safari)** : Partager → « Sur l'écran d'accueil ».
- **Ordinateur** : icône Installer dans Chrome.

## 🏪 Google Play (TWA)

Le jeu reste un site ; un AAB TWA l’ouvre en plein écran. Compte Play Console (25 $). HTTPS + `https://<domaine>/.well-known/assetlinks.json`.

Dépôt déjà en place : `CNAME` = `roadtap.uk`, `.nojekyll`, Pages sur `main` / racine, DNS Cloudflare CNAME `@` → `gautiergirard91-stack.github.io` en **DNS only**. `.well-known/assetlinks.json` et la copie racine `assetlinks.json` utilisent `uk.roadtap.game`. Seule l’URL `https://roadtap.uk/.well-known/assetlinks.json` sert à la TWA. L’empreinte SHA-256 est encore `REMPLACER_PAR_L_EMPREINTE_SHA256_DE_LA_CLE_DE_SIGNATURE` — à remplacer avec la clé Play, jamais une valeur inventée.

Projet TWA prêt : `android/` (Bubblewrap, package `uk.roadtap.game`). Guide pas à pas (keystore, AAB local ou GitHub Actions, Play Console, SHA-256, tests sans téléphone) : [`android/RELEASE_PLAY_STORE.md`](android/RELEASE_PLAY_STORE.md). Fiche store : `https://roadtap.uk/privacy.html` + `cgu.html` + `mentions-legales.html`, pas de pub. Contact public : `contact@roadtap.uk`. Éditeur anonyme LCEN (`docs/LEGAL.md`).

## 🍎 App Store (iOS / Capacitor)

Coque native iOS dans `ios/` (Capacitor 8, bundle `uk.roadtap.game`). Le site GitHub Pages **ne build rien** : `package.json` sert uniquement à assembler `www/` (gitignoré) pour Xcode. Guide pas à pas (compte Apple, IAP, Firebase iOS, App Attest, Sign in with Apple, TestFlight) : [`ios/RELEASE_APP_STORE.md`](ios/RELEASE_APP_STORE.md). Notes de review : [`ios/REVIEW_NOTES.md`](ios/REVIEW_NOTES.md).

Firebase iOS (à faire dans la console, **ne pas commiter** `GoogleService-Info.plist`) :

1. Ajouter une app iOS `uk.roadtap.game`, télécharger `GoogleService-Info.plist` → `ios/App/App/` (gitignoré).
2. App Check → enregistrer l’app iOS avec **App Attest** (DeviceCheck en repli, debug token pour le simulateur).
3. Authentication → activer **Apple** (Services ID, Team ID, Key ID, clé `.p8`) en plus de Google.
4. Republier `database.rules.json` après validation (suppression de compte + signalements).

Mises à jour web : bumper `VERSION` (`js/config.js`), `CACHE` (`sw.js`, `roadtap-vN` +1) et `version.json`, puis pousser. Rebuild TWA seulement si manifest/domaine change.

## 🏆 Classement en ligne

Config de production déjà dans `js/config.js` (clés **publiques**). `FIREBASE_DB_SECRET` reste **vide**. Règles : `database.rules.json` (voir `docs/FIREBASE.md`). Écriture scores / speedrun / défis / saisons : `auth != null` et `uid == auth.uid`. App Check : header `X-Firebase-AppCheck`. Sans jeton, un GET RTDB peut renvoyer 401 si Enforce est actif.

Pas de case opt-in : Google + pseudo suffisent pour envoyer. Le champ `leaderboardOptIn` reste dans la sauvegarde, sans effet sur l’envoi.

## 💰 Monétisation

100 % cosmétique. Aucune pub, aucun IAP dans le code actuel. Continuer = +2 s. Détail : `docs/MONETIZATION.md`.

## 🧪 Tests

```bash
node tests/core.test.mjs
node tests/game.smoke.test.mjs
```

La CI (`.github/workflows/ci.yml`, Node 22) lance aussi `tutorial`, `break`, `auth`, `appcheck` et `node tools/audit.mjs` (dont `version.json` == `VERSION`).

## 🛠 Icônes

```bash
python3 tools/make_icons.py
```

## 🏪 Assets Play Store

```bash
node tools/make_store_assets.mjs
```

## Licence

MIT.

# 📣 Marketing & lancement

État décrit : **v1.3.104**. Le pack Play (`store/`) est généré par `node tools/make_store_assets.mjs` à partir du jeu réel.

## Positionnement

« Le jeu de réflexes façon Piano Tiles, mais au volant. » Parties courtes, 15 niveaux, 3 paliers, Survie ∞, classement.

## Fiche Play Store (ASO) — textes prêts à copier

- **Titre** (30 car.) : `Road Tap Racer`
- **Description courte** (80 car.) :
  > FR : « Tape quand les roues touchent la ligne ! 15 niveaux, hors ligne, sans pub. » (74 caractères)
  > Textes complets prêts à coller : `store/PLAY_LISTING_FR.md`.
- **Description longue** :
  > FR : « 🚗 Road Tap Racer — le jeu de réflexes façon Piano Tiles, mais au volant !
  > 👆 Tape l'écran au moment exact où les roues de ta voiture atteignent la ligne blanche : PARFAIT ±45 ms, BIEN ±100 ms, OK ±160 ms. Enchaîne les combos pour multiplier tes points.
  > 🎚️ 3 difficultés selon le niveau : Auto école (1 à 5, tap partout), Permis A (6 à 10, chaque ligne se joue 2 fois), Pilote (11 à 15, voies manuelles : double à gauche, reviens à droite, sinon voiture de face).
  > 🗺️ 15 niveaux, 11 thèmes de route (dont ville avec passages piétons 🚶, Halloween, Noël, Été) + Survie ∞. Week-end : niveaux bonus.
  > 🪙 3 monnaies, boutique cosmétique : 29 skins, 13 modèles de voitures en vue de dessus, effets, thèmes. 🏅 27 succès.
  > 🏆 Compte Google et pseudo pour le classement. On joue sans compte.
  > 📴 Jouable hors ligne. Aucune publicité.
  >
  > EN short: "Tap when the wheels hit the line! 15 levels, 3 difficulties, leaderboard, offline play."
- **Mots-clés ASO** : jeu de rythme, réflexes, arcade, score, voiture, conduite, classement, hors ligne / rhythm game, reflexes, arcade, driving, leaderboard, offline.

La fiche store ne peut pas être publiée tant que les captures réelles et l’empreinte SHA-256 Play dans les Digital Asset Links ne sont pas prêts. Les pages légales (CGU, confidentialité, mentions légales) et le contact `contact@roadtap.uk` sont en place (`docs/LEGAL.md`).

## Assets Play (`store/`, régénérés via `node tools/make_store_assets.mjs`)

- `icon-512.png` — icône 512×512 photoréaliste, fond opaque, sans coins transparents
- `feature-graphic-1024x500.png` — bannière Play 1024×500 photoréaliste + titre
- `screenshots/01-*.png` … `05-*.png` — 5 visuels 1080×1920 (gameplay réel, 3 paliers, mosaïque garage, défis)
- `screenshots/raw/` — captures non cadrées
- `PLAY_LISTING_FR.md` — fiche Console (titre, descriptions, URLs, IARC, Data safety)

`store/` n’est pas dans le précache du service worker.

## Vidéo 30 s (script)

| Temps | Plan | Texte/son |
|-------|------|-----------|
| 0–3 s | Logo + « Road Tap Racer » | musique du jeu |
| 3–10 s | Gameplay niveau 1, tap PARFAIT | « Tape quand les roues touchent la ligne » |
| 10–16 s | Combo, popup PARFAIT | « Enchaîne les combos ! » |
| 16–22 s | Mode Pilote, ◀ ▶, dépassement | « Pilote : double, puis reviens à droite » |
| 22–27 s | Passage piéton, voiture s'arrête | « En ville, laisse passer les piétons » |
| 27–30 s | Boutique + classement + icône | « Voitures, effets, succès — et le classement » |

## Canaux

1. **Lancement** : Reddit r/AndroidGaming + r/WebGames, Product Hunt, Hacker News « Show HN » — après captures réelles et TWA.
2. **Contenu** : shorts « 60 s de Pilote », « les voitures », « classement ».
3. **Communauté** : classement Firebase + partage de score.
4. **Presse indé** : kit presse une fois les assets réels prêts.
5. Le rythme « un niveau toutes les 2 semaines » n’est pas un engagement du code actuel (15 niveaux figés dans `LEVELS`).

## Rétention (sans gêner)

Succès, records, défi du jour, quêtes hebdo, streak, saison, Survie ∞, classement. Pas d’énergie ni de timer bloquant. Aucune pub.

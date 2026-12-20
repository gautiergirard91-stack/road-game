# 📣 Marketing & lancement

État décrit : **v1.3.101**. Les captures `store/` sont encore des **placeholders**.

## Positionnement

« Le jeu de réflexes façon Piano Tiles, mais au volant. » Parties courtes, 15 niveaux, 3 paliers, Survie ∞, classement.

## Fiche Play Store (ASO) — textes prêts à copier

- **Titre** (30 car.) : `Road Tap Racer`
- **Description courte** (80 car.) :
  > FR : « Tape au bon moment quand les roues touchent la ligne ! 15 niveaux, 3 difficultés, classement. »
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

## Assets déjà générés (`store/`, régénérés via `python3 tools/make_store_assets.py`)

- `feature-graphic-1024x500.png` — bannière Play 1024×500
- `screenshot-menu-1080x1920.png`, `screenshot-gameplay-1080x1920.png` — **placeholders** à remplacer par de vraies captures :
  - téléphone : `adb shell screencap -p /sdcard/shot.png && adb pull /sdcard/shot.png`
  - ou Chrome DevTools sur `https://roadtap.uk`
  - capturer : menu, gameplay PARFAIT, Permis A, Pilote (◀ ▶), passage piéton, boutique, succès, classement
- icône 512 px : `icons/icon-512.png`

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

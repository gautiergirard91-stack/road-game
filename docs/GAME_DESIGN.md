# 🎨 Direction artistique & Level design

État décrit : **v1.3.103**.

## Direction artistique

**Concept** : jeu de rythme façon Piano Tiles, transposé à la conduite. La ligne à toucher doit rester lisible tout de suite.

**Palette & style**
- Fond sombre UI (`#0d1226`) ; accents or `#ffd54a` (score, pièces) et cyan `#54f0ff` (essieu AV, dépassement, pseudo).
- Route en aplats ; lignes blanches avec liseré sombre.
- **11 thèmes** dans `THEMES` : Autoroute, Ville, Désert, Neige, Halloween, Noël, Été, Contraste élevé, Nuit, Néon, Coucher de soleil. Chaque thème = ciel, bas-côtés, décor, couleur de ligne.
- Voiture **vue de dessus** (`paintCar`) : **13 modèles** (`MODELS`, `bodyH > w`) × **7 styles** (`CAR_STYLES` : photo, flat, neon, pixel, retro, toy, holo). Aperçu boutique/garage = mini canvas `renderCarPreview`.
- Feedback : popup PARFAIT / BIEN / OK / RATÉ, flash, secousse optionnelle, confettis, vibrations, sons WebAudio, musique, tic des lignes à −45 ms (optionnel).

**Accessibilité** : fenêtres élargies (case ±70/150/240 ms, ou niveaux large 60/130/210 et xlarge 90/200/320), symboles daltonien, zones haut/bas, gros doigts, animations réduites, contraste élevé, marqueur 0 ms, gaucher, calibration latence. Plusieurs de ces aides excluent le classement en ligne.

## Level design

**15 niveaux** (`LEVELS`) :

| Niv | Nom | Thème | Palier | Vitesse | Lignes | Coût |
|-----|-----|-------|--------|---------|--------|------|
| 1 | Premiers tours | Autoroute | Auto école | 270 | 10 | 0 |
| 2 | Accélération | Autoroute | Auto école | 300 | 18 | 80 🪙 |
| 3 | Double file | Autoroute | Auto école | 340 | 20 | 160 🪙 |
| 4 | En ville | Ville | Auto école | 360 | 34 | 260 🪙, passages piétons |
| 5 | Heures de pointe | Ville | Auto école | 380 | 36 | 400 🪙, boss |
| 6 | Désert | Désert | Permis A | 400 | 38 | 0 |
| 7 | Coucher de soleil | Désert | Permis A | 420 | 40 | 500 🎓 |
| 8 | Nuit | Nuit | Permis A | 440 | 40 | 600 🎓 |
| 9 | Néon | Nuit | Permis A | 470 | 44 | 700 🎓 |
| 10 | Neige | Neige | Permis A | 490 | 44 | 800 🎓, boss |
| 11 | Tempête | Neige | Pilote | 500 | 48 | 0 |
| 12 | Hyperdrive | Nuit | Pilote | 535 | 55 | 700 🏁 |
| 13 | Néon | Néon | Pilote | 570 | 50 | 800 🏁 |
| 14 | Golden hour | Coucher de soleil | Pilote | 615 | 50 | 900 🏁 |
| 15 | Enfer | Nuit | Pilote | 655 | 55 | 1000 🏁, boss |

Hors `LEVELS` : Survie ∞ (id 99, vitesse 300, génération qui continue), Week-end doré (id 100), Orage hebdo (id 900), 5 niveaux **Sans repère** (ids 201–205, `hideGuideLine`). `pDouble` est plafonné à 0,35 à la génération. Au plus un passage piéton par niveau ville.

**Difficultés** (imposées par le palier ; le sélecteur ne change que la Survie ∞) :
- **Auto école** : niveaux 1–5, 3 vies, tap n'importe où.
- **Permis A** : niveaux 6–10, 5 vies, chaque ligne deux fois (défaut gauche = AV, droite = AR).
- **Pilote** : niveaux 11–15, 5 vies, Permis A + voies manuelles (◀ doubler, ▶ revenir). Rester à gauche = voiture de face.

**Règles communes** : PARFAIT ±45 / BIEN ±100 / OK ±160 ms ; combo ×(1 + 0,05·combo, max ×3) **uniquement sur PARFAIT de ligne** ; raté = −1 ❤️ et **+0,5 s** ; dernier raté = Continuer **+2 s** (hors classement). Mode unique score + chrono. Dépassement Pilote : points + vitesse, combo inchangé. Bloqué dans le trafic : −1 ❤️.

**Gains** (`coinsForResult`, v1.3.105) : `round(score/14) + 1×PARFAIT + (terminé ? 40+8×min(id,15) : 0)` + bonus full PARFAIT `90+20×min(id,15)`. Premier clear : `60+12×min(id,15)`. Week-end : ×2. Bonus réaction possible ensuite. Les ids 100 et 900 utilisent le plafond 15. v1.3.108 : le Mode Fever multiplie le **score** des hits de ligne (×1.5) ; les pièces restent calculées sur le score de base.

**Mode Fever** (v1.3.108) : jauge 0..100 (PARFAIT +14, BIEN +4, RATÉ −18). À 100 %, Fever 7,5 s avec drain linéaire. Reset à chaque run.

**Rétention** : 27 succès, records, défi du jour, quêtes hebdo, streak, saison, classement, 10 replays locaux. Tutoriel : 3 gestes puis leçons aux niveaux 4, 6 et 11.

**Course du Jour** (v1.3.109) : piste mondiale seedée par `YYYY-MM-DD` UTC. Thème, longueur, vitesse, pattern et modificateur (`Classique`, `Sans repère`, `Rythme+`) identiques pour tous. Complétion : +120 🪙 une fois par jour, série 🔥. Classement `/dailyLeaderboard/<date>`.

**Synchronisation BPM** (v1.3.111) : chaque palier a un tempo musical (Auto école 102–112, Permis A 116–128, Pilote 130–145). Les arrivées de lignes sont calées sur la grille ; le groove WebAudio est schedulé en lookahead. Course du Jour : BPM déterministe depuis la seed. Survie : le BPM monte par paliers. Décalage Bluetooth dans Paramètres → Avancé.

**Défi fantôme** (v1.3.110) : un replay partagé (`?replay=` ou `?challenge=`) peut être regardé ou affronté. Le fantôme rejoue les taps de l’ami sur la même seed ; le score live se compare au tien. Cosmétique / social uniquement, aucun avantage de gameplay.

**Passe de Route** (v1.3.112) : saison cosmétique mensuelle seedée par `YYYY-MM` UTC. 15 paliers, XP de chaque partie (clear, PARFAIT, Fever, Course du Jour, fantôme). Voie Gratuite pour tous ; Voie Supporter cosmétique liée au Pack Supporter. Aucun bonus de timing, vies ou score.

## 📊 Simulation d'équilibrage

Outil : `tools/balance_sim.mjs`. Il simule **chaque** niveau en modes `auto` et `permisA` seulement (pas `pilote`), avec une réaction gaussienne. En jeu, les niveaux 6–15 ne se jouent plus en Auto école.

```
node tools/balance_sim.mjs 60 200
node tools/balance_sim.mjs 95 200
```

Run du 19 décembre 2026 (200 parties/niveau) :

- σ = 60 ms, mode `auto` : terminé 99–100 % sur les 15 niveaux ; durées ~23–48 s ; scores moyens 960 → 12 960.
- σ = 60 ms, mode `permisA` : terminé 100 % sur les 15 niveaux dans cette sim (5 vies, deux taps).
- σ = 95 ms, mode `auto` : 95 % au niveau 1, puis chute (niveau 5 : 22 %, niveaux 12 et 15 : 4 %).
- σ = 95 ms, mode `permisA` : 98 % au niveau 1, 8 % au niveau 5, 1–2 % aux niveaux 12–15.

Ces chiffres décrivent l’outil, pas une session joueur réelle. Relancer la commande après un changement de `LEVELS` ou des fenêtres.

**Économie** : trois portefeuilles. Premier niveau de chaque palier gratuit, suivant ouvert seulement après clear du précédent. Boutique = puits cosmétique.

**Anti-frustration** : 3 / 5 vies ; Continuer +2 s ; entraînement au premier game over ; fenêtres d’accessibilité hors classement.

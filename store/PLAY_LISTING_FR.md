# Fiche Google Play — Road Tap Racer (FR)

Textes prêts à coller dans la Play Console. Version du jeu : **v1.3.104**.
Aucun chiffre d'audience inventé. Captures = jeu réel lancé en local.

## Identité

| Champ | Valeur |
|---|---|
| Titre | `Road Tap Racer` |
| Titre — caractères | 14 / 30 |
| Package TWA | `uk.roadtap.game` |
| Catégorie | Jeux → Arcade |
| Tags suggérés | arcade, rythme, réflexes, voiture, hors ligne |
| Prix | Gratuit |
| Publicité | Non |
| Achats intégrés | Non (code actuel) |
| Site | https://roadtap.uk |
| E-mail d'assistance | contact@roadtap.uk |

## Description courte

`Tape quand les roues touchent la ligne ! 15 niveaux, hors ligne, sans pub.`

Caractères : **74 / 80**

## Description longue

```
Road Tap Racer est un jeu d'arcade de rythme façon Piano Tiles, au volant.

Tape l'écran au moment exact où les roues de ta voiture atteignent la ligne blanche. Le jugement est PARFAIT (±45 ms), BIEN ou OK. Enchaîne les PARFAIT pour le combo et le score.

COMMENT JOUER
• Auto école (niveaux 1 à 5) : tape n'importe où.
• Permis A (niveaux 6 à 10) : chaque ligne se joue deux fois, essieu avant puis arrière.
• Pilote (niveaux 11 à 15) : change de voie pour doubler, puis reviens à droite.

CONTENU
• 15 niveaux, puis Survie ∞
• 11 thèmes de route, dont la ville et ses passages piétons
• Défi du jour, quêtes de la semaine, 27 succès
• Classement local, et classement en ligne si tu te connectes

BOUTIQUE 100 % COSMÉTIQUE
29 voitures, effets visuels, thèmes et packs de sons. Rien n'achète de vies, de points ni de niveaux. Aucune publicité. Des packs cosmétiques optionnels (Supporter, Traînées, Collector) sont disponibles via Google Play, sans avantage en jeu.

HORS LIGNE ET COMPTE
Le jeu est gratuit. On joue sans compte et sans pseudo. Après le premier chargement, les parties restent jouables hors ligne. La connexion Google est optionnelle : elle sert uniquement au classement en ligne et à la sauvegarde cloud.

Parties courtes, timing serré, zéro pub.
```

Caractères : **1172 / 4000**

## Coordonnées store

| Champ | URL / valeur |
|---|---|
| Politique de confidentialité | https://roadtap.uk/privacy.html |
| Conditions d'utilisation | https://roadtap.uk/cgu.html |
| Mentions légales | https://roadtap.uk/mentions-legales.html |
| E-mail | contact@roadtap.uk |

## Classification IARC (notes)

Répondre au questionnaire Play Console. Attendu : **PEGI 3 / ESRB Everyone**.

- Pas de violence réaliste, pas de peur, pas de langage grossier.
- Pas de contenu sexuel, pas de drogues, pas de jeux d'argent.
- Pas de publicité.
- Interaction utilisateurs : pseudo public dans le classement en ligne, demandes d'amis par pseudo. Pas de chat libre.
- Achats numériques : aucun dans le code actuel.
- Partage de position : non.

## Sécurité des données (notes)

| Donnée | Collecte | Partage | Finalité |
|---|---|---|---|
| Progression locale (`localStorage`) | Non envoyée tant que le joueur ne se connecte pas | Non | Fonctionnement du jeu |
| Compte Google (uid, e-mail, nom d'affichage) | Optionnelle | Non vendue | Classement + sauvegarde cloud |
| Pseudo | Optionnelle, publique si score envoyé | Visible dans le classement | Affichage du score |
| Scores / temps | Optionnelle, après Google + pseudo | Lecture publique du classement | Classement, saisons, défi du jour |
| Analytics agrégés Firebase | Best-effort, sans compte obligatoire | Non | Stabilité / usage |
| Position, contacts, photos, micro | Non | Non | — |

- Chiffrement en transit : HTTPS.
- Suppression : vider les données du navigateur pour le local ; e-mail `contact@roadtap.uk` ou issue GitHub pour le cloud / classement (sous 30 jours).
- Les règles RTDB et App Check sont décrites dans `docs/FIREBASE.md` et `PRIVACY.md`.

## Assets à téléverser

- Icône haute résolution : `store/icon-512.png` (512×512, fond opaque, sans coins transparents)
- Image de présentation : `store/feature-graphic-1024x500.png` (1024×500)
- Captures téléphone : `store/screenshots/01-gameplay-autoroute.png` … `05-defis-classement.png` (1080×1920)

Régénérer : `node tools/make_store_assets.mjs`

# 💰 Modèle de revenus — 100 % cosmétique, conforme Google Play

**Règle d'or** : aucun achat ne donne d'avantage en jeu (pas de niveaux, vies, points, power-ups achetables). Le gameplay reste identique pour tous.

État du code **v1.3.112** : aucune pub. Achats in-app **cosmétiques uniquement** via Google Play Billing (TWA Android). Économie de pièces inchangée pour les 29 voitures gratuites. La Course du Jour verse +120 🪙 une fois par date UTC, sans avantage payant. Le Passe de Route verse des pièces modestes sur la Voie Gratuite (50–150 🪙 sur certains paliers) ; la Voie Supporter est cosmétique et s’ouvre avec le Pack Supporter.

## Revenus actuels (gratuits, en jeu)

- **3 monnaies** gagnées en jouant : 🪙 Auto école, 🎓 Permis A, 🏁 Pilote. Aucune n’est vendue.
- Niveaux débloqués dans l’ordre avec la monnaie du palier (1, 6 et 11 gratuits).
- **Boutique cosmétique** : 29 skins, 10 effets, 5 thèmes, 2 packs, 3 packs de sons — payés en monnaies de jeu.
- **27 succès** avec récompenses. Défi du jour, quêtes, streak, week-end ×2.
- **Classement** local ou Firebase : rétention compétitive gratuite.
- **Continuer** une partie : bouton « +2 s » au chrono. Pas de pièces, pas de pub. Le score de cette partie ne va pas au classement.

## Pub

`js/ads.js` : la pub rewarded a été **retirée en v1.3.96**. `watchRewarded` appelle `onDone(false)`. Un branchement AdMob plus tard n’aurait de sens qu’avec une vraie unité rewarded, jamais un compte à rebours déguisé.

Il n’y a donc pas de proposition de pub au dernier raté.

## Achats in-app (v1.3.107)

Play Billing (Digital Goods API) dans l’app Android. 3 produits non consommables :

1. `supporter_pack` — Pack Supporter (badge, traînée Or, Supporter GT)
2. `pack_trails_neon` — 4 traînées cosmétiques
3. `pack_collector_cars` — 3 carrosseries exclusives, mêmes hitboxes

Hors TWA : affichage catalogue + prix indicatifs, pas d’erreur bloquante. Setup : `android/PLAY_BILLING_SETUP.md`.

Toujours aucune pub. Aucun pack ne vend de vies, points, niveaux ou multiplicateur.

## Projection

Aucune mesure d’audience n’est dans le dépôt. Pas de chiffre de revenu à publier.

## Conformité

- Play Billing pour tout achat numérique Android, le jour où un IAP existe.
- « Designed for Families » si ciblage < 13 ans : pas de collecte publicitaire (il n’y a pas de pub aujourd’hui).
- CGU, mentions légales et contact `contact@roadtap.uk` : voir `docs/LEGAL.md`.

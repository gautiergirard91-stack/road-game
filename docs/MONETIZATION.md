# 💰 Modèle de revenus — 100 % cosmétique, conforme Google Play

**Règle d'or** : aucun achat ne donne d'avantage en jeu (pas de niveaux, vies, points, power-ups achetables). Le gameplay reste identique pour tous.

État du code **v1.3.105** : aucune pub, aucun achat in-app. Économie resserrée (gains de partie / défis / quêtes réduits, courbe de prix boutique élargie hors starters).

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

## Idées non implémentées (pas dans le code)

1. **Achats in-app cosmétiques (Play Billing)** : packs premium. Aujourd’hui les packs existent seulement contre les monnaies de jeu.
2. **« Sans publicité »** : sans objet tant qu’il n’y a pas de pub.
3. **Bannière** dans les menus uniquement, jamais en partie — non présente.

Si un IAP est ajouté : Play Billing obligatoire sur Android, toujours 100 % cosmétique.

## Projection

Aucune mesure d’audience n’est dans le dépôt. Pas de chiffre de revenu à publier.

## Conformité

- Play Billing pour tout achat numérique Android, le jour où un IAP existe.
- « Designed for Families » si ciblage < 13 ans : pas de collecte publicitaire (il n’y a pas de pub aujourd’hui).
- CGU, mentions légales et contact `contact@roadtap.uk` : voir `docs/LEGAL.md`.

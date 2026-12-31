# Politique de confidentialité — Road Tap Racer

**Dernière mise à jour : v1.3.112**

## Données de jeu (restent sur l'appareil)

Les données de jeu (pièces, niveaux débloqués, voitures, effets, records, succès, paramètres, progression du Passe de Route) sont stockées **sur l'appareil**, dans le stockage local du navigateur (`localStorage`, clé `roadtap_save_v1`). Elles ne quittent l'appareil que si le joueur se connecte à Google (sauvegarde cloud). Le jeu fonctionne hors ligne après son premier chargement. On **joue sans compte et sans pseudo**.

## Classement mondial (Firebase Realtime Database, europe-west1 Belgique)

Le classement en ligne et la sauvegarde cloud demandent une connexion Google et un pseudo. Un score n'est envoyé que dans ce cas, et seulement si la partie n’a pas utilisé Continuer, si le score est plausible, et si aucune aide excluante n’est active (fenêtres élargies, marqueur 0 ms, entraînement, calibration de latence, etc.).

- Depuis la **v1.3.37**, seuls les comptes Google connectés peuvent soumettre un score (règles `auth != null && uid == auth.uid`). L’entrée contient l’`uid` Firebase (pseudonyme, lisible publiquement comme le pseudo — jamais l’e-mail).
- `/scores/<mode>` : `{ pseudo, uid, score, level, levelId, mode, date, lines, … }` — **public en lecture**. Le pseudo choisi est **visible publiquement**. Aucun e-mail n’y est publié (sauf si le joueur le met dans son pseudo).
- `/speedrun/<niveau>` : temps en ms, lecture publique, écriture validée.
- `/seasons/<semaine>/<mode>` : saison hebdomadaire, lecture publique.
- `/challenges/<jour>` : classement du défi du jour, lecture publique.
- `/dailyLeaderboard/<YYYY-MM-DD>` : classement de la Course du Jour, lecture publique.
- `/analytics/<event>` : événements agrégés (démarrage de partie, fin de partie, achat cosmétique, tutoriel, erreur JS, Continuer…) — écriture seule, lecture fermée. Pas d’authentification exigée par les règles ; un jeton App Check peut être requis si Enforce est actif.

Les appels à la base envoient un jeton **App Check** (`X-Firebase-AppCheck`, reCAPTCHA Enterprise) lorsque le navigateur peut l’obtenir.

Règles : `database.rules.json` et `docs/FIREBASE.md`. La racine n’est pas lisible. Aucun secret n’est embarqué côté client (la clé API web Firebase est publique by design — voir `docs/SECURITY.md`).

## Sauvegarde cloud (optionnelle, via Google)

Tu peux **jouer sans compte** (progression 100 % locale). Si tu te connectes avec Google (bouton « 🔑 Connexion Google » dans « ✏️ Mon pseudo »), nous recevons de Google ton **uid, e-mail et nom d'affichage**, utilisés pour keyer ta sauvegarde cloud (`players/<uid>`). Ce nœud n’est lisible/modifiable **que par toi** (`auth.uid == $id`). Le jeton de rafraîchissement reste **uniquement sur l’appareil** et n’est jamais transmis à la base. « 🔓 Se délier du compte Google » : la progression **locale repart de 0** (préférences d’appareil conservées) ; `players/<uid>` est conservé et fusionné à la reconnexion (max par champ).

## Classement « amis »

L’onglet **👥 Amis** envoie des **demandes** (`/friendRequests/<uidDestinataire>/<uidExpéditeur>` : pseudo expéditeur, uid, statut, date). Lecture réservée aux deux comptes concernés. Le jeu **ne lit jamais tes contacts Google**.

## Tes droits (RGPD)

- **Accès / rectification** : change ton pseudo dans le jeu ; tes scores sont visibles publiquement dans le classement.
- **Suppression** : dans ⚙️ Paramètres → **Supprimer mon compte** (confirmation `SUPPRIMER`). Cela efface le compte Firebase, `players/<uid>`, les scores / défis / demandes d’amis liés à l’uid, et les données locales. Tu peux aussi écrire à [contact@roadtap.uk](mailto:contact@roadtap.uk). Désinstaller l’app seule ne supprime pas les données serveur.
- **Aucune publicité** (pas de bannière, pas de rewarded). Aucun traceur publicitaire, aucune vente de données. Monétisation 100 % cosmétique, jamais pay-to-win.
- **Achats Google Play** (app Android) : Google traite le paiement. Le jeu reçoit un jeton d’achat et l’identifiant produit (`supporter_pack`, `pack_trails_neon`, `pack_collector_cars`) pour débloquer des cosmétiques.
- **Achats App Store** (app iOS) : Apple traite le paiement StoreKit. Mêmes 3 product IDs. **Restaurer les achats** est disponible dans la Boutique et les Paramètres.
- **Connexion Apple** (iOS, Guideline 4.8) : Sign in with Apple peut être proposé à côté de Google. Les droits d’achat (`iapSkus`) restent dans la sauvegarde locale et, si tu es connecté, dans `players/<uid>`.
- **Modération** : les pseudos sont filtrés. Tu peux **Signaler** ou **Masquer** un joueur depuis le classement. Contact : [contact@roadtap.uk](mailto:contact@roadtap.uk).
- **Replays** : les 10 dernières parties restent sur l'appareil (`roadtap_replays_v1`), sauf téléchargement volontaire du `.json`. Un lien de replay (`?replay=`) contient le pseudo, le score et les taps dans l’URL ; rien n’est envoyé à nos serveurs.

Les conditions d’utilisation sont dans [cgu.html](https://roadtap.uk/cgu.html). Les mentions légales (éditeur anonyme LCEN, hébergement) sont dans [mentions-legales.html](https://roadtap.uk/mentions-legales.html).

Pour toute question RGPD, une suppression ou un contact : [contact@roadtap.uk](mailto:contact@roadtap.uk) (canal principal), ou une issue sur le dépôt GitHub du projet.

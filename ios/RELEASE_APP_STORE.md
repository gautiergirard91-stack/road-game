# Publier Road Tap Racer sur l’App Store (iOS)

Ce dossier contient le projet **Capacitor iOS** (`uk.roadtap.game`). Le PWA web (`https://roadtap.uk`) et la TWA Android **ne changent pas**.

Aucun secret Apple, certificat, profil, `.p8` ou `GoogleService-Info.plist` ne doit être commité.

## Prérequis

- Compte [Apple Developer Program](https://developer.apple.com/programs/) (99 USD/an).
- Mac + Xcode **ou** le workflow GitHub Actions `Build iOS` (`macos-latest`).
- Projet Firebase `realtime-database-5fd49`.
- Bundle ID **`uk.roadtap.game`** (identique à Android).

La CI habituelle (`.github/workflows/ci.yml`) ne compile **pas** iOS. Le build TestFlight se lance à la demande.

Choix techniques (justifiés) :

- **Capacitor 8.7.2** : dernière 8.x stable. Capacitor 9.2.1 existe, mais `capacitor-plugin-cdv-purchase` 13.20.1 ne déclare le pair que jusqu’à `^8`.
- **Achats** : CdvPurchase / StoreKit 2, **sans service payant**. RevenueCat n’est pas requis.
- **Game Center** : `capacitor-game-connect-8` (fork Capacitor 8 d’OpenForge ; le paquet `@openforge/capacitor-game-connect` s’arrête à Capacitor 5).

Les 3 product IDs App Store Connect **doivent** être exactement :

| Product ID | Type |
|---|---|
| `supporter_pack` | Non-consommable |
| `pack_trails_neon` | Non-consommable |
| `pack_collector_cars` | Non-consommable |

## 1. Inscription Apple Developer

1. [developer.apple.com/programs](https://developer.apple.com/programs/) → s’inscrire (compte individuel ou organisation).
2. Attendre l’activation (parfois 24–48 h).
3. Dans [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list) : créer l’App ID `uk.roadtap.game`.
4. Cocher les capacités : **In-App Purchase**, **Sign in with Apple**, **App Attest**, **Game Center**.

## 2. App Store Connect — fiche app

1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → Apps → **+** → Nouvelle app.
2. Plateforme iOS, nom **Road Tap Racer**, langue principale **Français**, Bundle ID `uk.roadtap.game`, SKU `roadtap-ios`.
3. Catégorie : Jeux → Arcade / Casual.
4. Prix : gratuit, achats intégrés oui, **aucune pub**.

## 3. Les 3 achats intégrés (obligatoire avant Submit)

Les premiers non-consommables **doivent** être ajoutés à la **version soumise**, pas seulement créés dans le catalogue.

1. App Store Connect → l’app → **Achats intégrés et abonnements** (menu de gauche, ou **Fonctionnalités**).
2. Créer **3 non-consommables** avec les IDs exacts ci-dessus.
3. Pour **chaque** produit :
   - nom FR, description FR (cosmétique, sans avantage de jeu) ;
   - prix ;
   - **capture d’écran de review** (la boutique in-app, produit visible) ;
   - notes de review si besoin.
4. État attendu : **Prêt à soumettre**.
5. Ouvrir la **version iOS** (ex. 1.3.120) → section **Achats intégrés et abonnements** de **cette version** → **+** → cocher les 3 produits.
6. Sans cette liaison, Apple refuse souvent avec « Guideline 2.1 » (IAP non soumis avec la binaire).

Le Fastlane `check_iap` (clé API ASC) avertit si un des 3 IDs manque ou n’est pas `READY_TO_SUBMIT` / `APPROVED`.

## 4. Firebase — app iOS, App Attest, Sign in with Apple

### 4.1 App iOS

1. [Console Firebase](https://console.firebase.google.com) → projet `realtime-database-5fd49`.
2. Paramètres du projet → **Ajouter une application** → iOS.
3. Bundle ID `uk.roadtap.game`, surnom `Road Tap Racer iOS`.
4. Télécharger **`GoogleService-Info.plist`**.
5. Le placer dans `ios/App/App/GoogleService-Info.plist` (**gitignoré**). Un exemple est dans `GoogleService-Info.plist.example`.
6. Copier `REVERSED_CLIENT_ID` du plist dans Xcode → target App → Build Settings → `GOOGLE_REVERSED_CLIENT_ID`.

### 4.2 App Check (App Attest)

1. Firebase → **App Check** → Apps → l’app **iOS**.
2. Enregistrer le provider **App Attest**.
3. DeviceCheck reste le repli (iOS 14− / fallback SDK).
4. Pour simulateur / debug TestFlight : App Check → **Manage debug tokens** → ajouter le jeton affiché dans la console Xcode. Ne **jamais** laisser le debug provider en production.
5. L’app web **garde** reCAPTCHA Enterprise. Ne pas activer Enforce iOS avant d’avoir un jeton App Attest valide.

### 4.3 Authentication Google + Apple

1. Authentication → Sign-in method → **Google** déjà actif pour le web ; vérifier que l’app iOS est liée.
2. Activer **Apple**.
3. Apple Developer → Identifiers → Services IDs : créer un Services ID (ex. `uk.roadtap.game.signin`) si Firebase le demande, domaine `realtime-database-5fd49.firebaseapp.com`, return URL `https://realtime-database-5fd49.firebaseapp.com/__/auth/handler`.
4. Keys → créer une clé **Sign in with Apple**, télécharger le `.p8` (une seule fois).
5. Firebase → Authentication → Apple : coller Services ID, Team ID, Key ID, clé `.p8`.
6. Dans le jeu iOS : boutons **Connexion Google** et **Connexion Apple**. Le web **garde** `signInWithPopup`.

## 5. Game Center (App Store Connect)

Créer ces identifiants **exacts** :

**Classements**

| ID | Rôle |
|---|---|
| `roadtap.global.best` | Meilleur score global |
| `roadtap.mode.auto` | Auto école |
| `roadtap.mode.permisA` | Permis A |
| `roadtap.mode.pilote` | Pilote |

**Succès** (mappés sur les Succès du jeu)

| ID Game Center | Succès in-game |
|---|---|
| `roadtap.ach.first_perfect` | Premier PARFAIT |
| `roadtap.ach.finish1` | Premier niveau terminé |
| `roadtap.ach.champion` | Terminer les 15 niveaux |
| `roadtap.ach.combo10` | Combo x10 |
| `roadtap.ach.pilote_win` | Grand permis |

L’auth Game Center est **optionnelle et non bloquante**. Web / Android inchangés.

## 6. Secrets GitHub (dépôt → Settings → Secrets)

| Secret | Rôle |
|---|---|
| `ASC_KEY_ID` | Key ID App Store Connect API |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8` | Contenu du fichier `.p8` (ou base64) |
| `IOS_DIST_CERT_P12` | Certificat Distribution, base64 |
| `IOS_DIST_CERT_PASSWORD` | Mot de passe du `.p12` |
| `IOS_PROFILE` | Profil App Store, base64 |
| `GOOGLE_SERVICE_INFO_PLIST` | `GoogleService-Info.plist` en base64 |

Créer la clé API : App Store Connect → Users and Access → Integrations → App Store Connect API → clé **App Manager**.

Sans secrets, le workflow `Build iOS` **réussit en skip** (aucun upload).

## 7. Lancer le workflow TestFlight

1. GitHub → Actions → **Build iOS** → Run workflow.
2. Le job tourne sur `macos-latest`, `workflow_dispatch` uniquement.
3. Il assemble `www/`, `pod install`, archive, signe, upload TestFlight.
4. Premier `pod install` sur Mac : committer `ios/App/Podfile.lock` ensuite si tu veux des builds reproductibles.

En local (Mac) :

```bash
npm ci
npm run copy:web
npx cap sync ios
cd ios/App && pod install
open App.xcworkspace
```

## 8. TestFlight

1. App Store Connect → TestFlight.
2. Attendre le traitement Apple (quelques minutes à 1 h).
3. Conformité export : **Non** (`ITSAppUsesNonExemptEncryption = NO`).
4. Ajouter des testeurs internes (équipe) puis externes (bêta publique, review légère).
5. Vérifier : portrait, safe-area, son au 1er tap, Google, Apple, achat sandbox, **Restaurer les achats**, **Supprimer mon compte**.

Compte sandbox : Users and Access → Sandbox → testers.

## 9. Confidentialité, âge, captures

- **App Privacy** : compte (e-mail / identifiant Apple ou Google), identifiant utilisateur, scores/pseudo publics, achats. Pas de tracking pub. Politique : `https://roadtap.uk/privacy.html`.
- **Classification d’âge** : pas de violence réaliste, pas d’UGC libre hors pseudo + classement. Prévoir 4+ / 9+ selon le questionnaire ; le filtre de pseudo + Signaler + Masquer couvrent la Guideline 1.2.
- **Captures 6,9"** : **1320 × 2868** (iPhone 16 Pro Max / 15 Pro Max). Minimum 3 captures : menu, course, boutique.
- Icône 1024×1024 déjà générée depuis `icons/icon-512.png`.

## 10. Notes de review

Utiliser le modèle [`REVIEW_NOTES.md`](REVIEW_NOTES.md) (FR + EN). Rappeler :

- connexion **facultative** pour jouer ;
- boutique : Plus / Boutique → Soutenir ;
- **Restaurer les achats** : Boutique **et** Paramètres ;
- **Supprimer mon compte** : Paramètres ;
- modération : Signaler / Masquer + `contact@roadtap.uk`.

## 11. Règles Firebase à republier

`database.rules.json` autorise désormais la **suppression** par le propriétaire (`uid`) et le nœud `reports`. **Ne pas oublier** de republier :

```bash
npx firebase-tools deploy --only database --project realtime-database-5fd49
```

Ne pas déployer depuis cette PR tant que Gautier n’a pas validé.

## 12. Worker Apple (non déployé)

Endpoints prêts, **503** si secrets absents :

- `POST /api/billing/verify-apple`
- `POST /api/account/revoke-apple` (`APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_SIGNIN_KEY_P8`, `APPLE_CLIENT_ID`)

Ne pas déployer le Worker dans cette PR.

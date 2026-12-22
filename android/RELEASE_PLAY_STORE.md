# Publier Road Tap Racer sur Google Play (TWA)

Ce dossier contient le projet Android **Trusted Web Activity** généré avec Bubblewrap.
L’application `uk.roadtap.game` ouvre `https://roadtap.uk/` en plein écran (`standalone`, portrait).

Aucun keystore, mot de passe, `.aab` ou `.apk` ne doit être commité.

## Prérequis

- Compte [Google Play Console](https://play.google.com/console) (frais unique).
- JDK **17**.
- Android SDK (compileSdk 36) **ou** le workflow GitHub Actions `Build TWA`.
- Site en ligne : `https://roadtap.uk/manifest.webmanifest` et `https://roadtap.uk/.well-known/assetlinks.json`.

La CI habituelle (`.github/workflows/ci.yml`) ne compile **pas** Android. Le bundle Play se lance à la demande.

## 1. Créer la clé d’upload (une seule fois)

Sur ta machine, **hors du dépôt** (ou dans `android/`, déjà ignoré par git) :

```bash
keytool -genkeypair -v \
  -keystore upload-keystore.jks \
  -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Road Tap Racer, OU=TWA, O=RoadTap, C=FR"
```

`keytool` demande deux mots de passe (keystore + clé). Note-les dans un gestionnaire de mots de passe.

Sauvegarde **trois copies** de `upload-keystore.jks` + alias + mots de passe :

1. Gestionnaire de mots de passe / coffre chiffré.
2. Disque externe hors ligne.
3. Secrets GitHub du dépôt (étape 3) — jamais dans git.

Si cette clé est perdue **avant** d’activer Play App Signing, tu ne pourras plus mettre à jour l’app. Active Play App Signing dès le premier envoi (Google garde alors la clé de signature d’app).

Empreinte SHA-256 de **cette** clé d’upload (utile pour les tests internes, **pas** celle à coller en prod après Play App Signing) :

```bash
keytool -list -v -keystore upload-keystore.jks -alias upload
```

Ligne `SHA256:` → empreinte avec les deux-points.

## 2. Compiler le `.aab` en local

```bash
cd android
export ANDROID_KEYSTORE_PATH="$PWD/upload-keystore.jks"
export ANDROID_KEYSTORE_PASSWORD='…'
export ANDROID_KEY_ALIAS='upload'
export ANDROID_KEY_PASSWORD='…'
./gradlew bundleRelease
```

Sortie : `android/app/build/outputs/bundle/release/app-release.aab`.

Sans ces variables, `bundleRelease` compile quand même (signature debug) : pratique pour vérifier que Gradle passe, **inutilisable** pour Play Console.

`android/app/build.gradle` lit uniquement :

- `ANDROID_KEYSTORE_PATH`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

## 3. Compiler le `.aab` via GitHub Actions (sans téléphone)

1. Dépôt GitHub → **Settings → Secrets and variables → Actions**.
2. Ajouter :
   - `ANDROID_KEYSTORE_BASE64` — `base64 -w0 upload-keystore.jks` (macOS : `base64 -i upload-keystore.jks`)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`upload`)
   - `ANDROID_KEY_PASSWORD`
3. Onglet **Actions** → workflow **Build TWA** → **Run workflow**.
4. Télécharger l’artefact `app-release` (`app-release.aab`).

Sans secrets, le workflow fabrique un keystore éphémère : l’AAB compile, mais Play le refusera. Pour une vraie piste de test, les quatre secrets sont obligatoires.

## 4. Créer l’app et envoyer l’AAB (piste interne)

1. Play Console → **Créer une application** : nom `Road Tap Racer`, langue français, jeu, gratuit, pas de pub.
2. Fiche : textes et visuels dans `store/PLAY_LISTING_FR.md` et `store/`.
3. Politique de confidentialité : `https://roadtap.uk/privacy.html`.
4. **Tests → Tests internes** (puis tests fermés) → créer une release → uploader `app-release.aab`.
5. Activer **Play App Signing** (recommandé / souvent obligatoire).
6. Ajouter ton compte Google comme testeur, accepter le lien d’opt-in.

Premier envoi : Play peut exiger le formulaire **Sécurité des données**, la classification IARC, et le public cible.

## 5. Récupérer le SHA-256 Play et mettre à jour Digital Asset Links

Tant que `.well-known/assetlinks.json` contient le placeholder `REMPLACER_PAR_L_EMPREINTE_SHA256_DE_LA_CLE_DE_SIGNATURE`, Chrome ouvre le site dans un Custom Tab (barre d’URL visible) au lieu de la TWA plein écran.

**Ne jamais inventer une empreinte.**

Après le premier upload, Play App Signing étant actif :

1. Play Console → **Configuration → Intégrité de l’application** (ou **App integrity**).
2. Copier **SHA-256** du certificat **Clé de signature d’application** (App signing key), pas seulement la clé d’upload.
3. Remplacer le placeholder dans :
   - `.well-known/assetlinks.json` (seule URL lue par la TWA : `https://roadtap.uk/.well-known/assetlinks.json`)
   - `assetlinks.json` à la racine (copie de confort, même contenu)
4. Format attendu (exemple fictif, à remplacer par la vraie valeur Play) :

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "uk.roadtap.game",
      "sha256_cert_fingerprints": [
        "AA:BB:CC:…"
      ]
    }
  }
]
```

5. Merger / déployer sur `main` (GitHub Pages). Vérifier :

```bash
curl -sI https://roadtap.uk/.well-known/assetlinks.json
curl -s https://roadtap.uk/.well-known/assetlinks.json
```

Optionnel : ajouter aussi l’empreinte de la **clé d’upload** dans le même tableau `sha256_cert_fingerprints` pour tester un APK signé localement.

Vérificateur Google : [Statement List Generator and Tester](https://developers.google.com/digital-asset-links/tools/generator).

## 6. Tester sans téléphone Android

Tu n’as pas besoin d’un appareil physique pour le premier passage.

### Play Console — rapport de pré-lancement

Après l’upload sur une piste de test : **Tests → Rapport de pré-lancement**. Google installe l’AAB sur des appareils Firebase et remonte crashes, captures et problèmes de stabilité.

### Firebase Test Lab

1. [Firebase Console](https://console.firebase.google.com/) → projet `realtime-database-5fd49` (ROADTAP) → **Test Lab**.
2. Importer `app-release.aab` (ou un APK universel extrait du bundle).
3. Lancer un **Robo test** : l’app doit ouvrir `https://roadtap.uk/` sans crash.

### Émulateur Android Studio (PC)

1. Installer [Android Studio](https://developer.android.com/studio).
2. Device Manager → créer un Pixel avec Google Play / API 34+.
3. Compiler un APK debug local si besoin :

```bash
cd android
./gradlew assembleRelease
# ou bundletool pour extraire un APK depuis l'AAB
```

4. Glisser l’APK sur l’émulateur, ou `adb install`.
5. Vérifier : icône photoréaliste, splash sombre, portrait, jeu jouable, pas de barre Chrome une fois `assetlinks.json` publié avec le SHA-256 Play.

Chrome OS / navigateur : le même site reste jouable sur `https://roadtap.uk` pendant que l’émulateur n’est pas prêt.

## 7. Mises à jour

- Contenu du jeu (JS, niveaux, SW) : déployer le site comme d’habitude. **Pas besoin** de nouvel AAB.
- Changement de package, domaine, icône launcher, `twa-manifest.json` : incrémenter `appVersionCode`, régénérer si besoin (`npx @bubblewrap/cli update` dans `android/`), **réappliquer** le bloc de signature dans `app/build.gradle` (Bubblewrap l’écrase), reconstruire l’AAB, renvoyer sur Play.

Version actuelle de l’enveloppe Android : `versionCode` 1, `versionName` 1.3.104.

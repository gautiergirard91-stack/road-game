# 🔥 Configuration Firebase (classement mondial + sauvegarde cloud + analytics)

Le code est déjà prêt : `js/leaderboard.js` (classement par difficulté), `js/cloudsave.js` (sauvegarde du profil), `js/analytics.js` (événements), `js/auth.js`, `js/appcheck.js`. En production, `js/config.js` est renseigné (clés **publiques**). Si `FIREBASE_DB_URL` était vide, le jeu resterait 100 % local. Version décrite : **v1.3.101**.

> Je ne peux pas créer le projet Firebase à ta place (il faut ton compte Google) : voici la procédure exacte, puis il suffit de remplir `js/config.js`.

## 1. Créer le projet (console.firebase.google.com, compte Google)

1. « Ajouter un projet » → nom ex. `road-tap-racer` → désactiver Google Analytics (optionnel).
2. **Realtime Database** → « Créer une base de données » → région **europe-west1 (Belgique)** (RGPD) → démarrer en **mode test**.
3. Copier l'URL de la base : `https://<projet>-default-rtdb.<region>.firebasedatabase.app` (visible dans les paramètres du projet).

## 2. Règles de sécurité (important)

En production, les règles du dépôt (`database.rules.json`) sont la source à publier. Extrait aligné sur ce fichier (v1.3.101) — le JSON ci-dessous reprend les nœuds et les bornes ; en cas d’écart, **copier `database.rules.json` tel quel** :

```json
{
  "rules": {
    "scores": {
      ".read": true,
      "$mode": {
        "$id": {
          ".write": "!data.exists() && newData.exists() && newData.hasChildren(['pseudo','score','level','mode','date','lines']) && auth != null && newData.child('uid').val() == auth.uid && newData.child('score').val() <= 1000000 && newData.child('lines').val() >= 1 && newData.child('lines').val() <= 10000 && newData.child('score').val() <= newData.child('lines').val() * 1600 && newData.child('pseudo').val().length <= 16 && newData.child('aids').val() != true && newData.child('wideWindows').val() != true"
        },
        ".indexOn": ["score"]
      }
    },
    "speedrun": {
      ".read": true,
      "$level": {
        "$id": {
          ".write": "!data.exists() && newData.exists() && newData.hasChildren(['pseudo','timeMs','level','date','lines']) && auth != null && newData.child('uid').val() == auth.uid && newData.child('timeMs').val() >= 1000 && newData.child('timeMs').val() <= 3600000 && newData.child('lines').val() >= 1 && newData.child('lines').val() <= 10000 && newData.child('timeMs').val() >= newData.child('lines').val() * 400 && newData.child('pseudo').val().length <= 16 && newData.child('aids').val() != true && newData.child('wideWindows').val() != true"
        },
        ".indexOn": ["timeMs"]
      }
    },
    "seasons": {
      ".read": true,
      "$week": {
        "$mode": {
          "$id": {
            ".write": "!data.exists() && newData.exists() && newData.hasChildren(['pseudo','score','level','mode','date','lines']) && auth != null && newData.child('uid').val() == auth.uid && newData.child('score').val() <= 1000000 && newData.child('lines').val() >= 1 && newData.child('lines').val() <= 10000 && newData.child('score').val() <= newData.child('lines').val() * 1600 && newData.child('pseudo').val().length <= 16 && newData.child('aids').val() != true && newData.child('wideWindows').val() != true"
          },
          ".indexOn": ["score"]
        }
      }
    },
    "dailyLeaderboard": {
      ".read": true,
      "$day": {
        "$id": {
          ".write": "$day.matches(/^\\d{4}-\\d{2}-\\d{2}$/) && !data.exists() && newData.exists() && newData.hasChildren(['pseudo','score','level','mode','date','lines','day']) && auth != null && newData.child('uid').val() == auth.uid && newData.child('day').val() == $day && newData.child('score').val() <= 1000000 && newData.child('lines').val() >= 1 && newData.child('lines').val() <= 10000 && newData.child('score').val() <= newData.child('lines').val() * 1600 && newData.child('pseudo').val().length <= 16 && newData.child('aids').val() != true && newData.child('wideWindows').val() != true"
        },
        ".indexOn": ["score"]
      }
    },
    "challenges": {
      ".read": true,
      "$day": {
        "$id": {
          ".write": "!data.exists() && newData.exists() && newData.hasChildren(['pseudo','score','mode','date']) && auth != null && newData.child('uid').val() == auth.uid && newData.child('score').val() <= 1000000 && newData.child('pseudo').val().length <= 16 && newData.child('aids').val() != true && newData.child('wideWindows').val() != true"
        },
        ".indexOn": ["score"]
      }
    },
    "friendRequests": {
      "$toUid": {
        ".read": "auth != null && auth.uid == $toUid",
        "$fromUid": {
          ".read": "auth != null && (auth.uid == $toUid || auth.uid == $fromUid)",
          ".write": "auth != null && ((!data.exists() && newData.exists() && newData.hasChildren(['fromPseudo','fromUid','status','date']) && newData.child('fromUid').val() == auth.uid && newData.child('status').val() == 'pending' && newData.child('fromPseudo').val().length <= 16) || (data.exists() && auth.uid == $toUid && (newData.child('status').val() == 'accepted' || newData.child('status').val() == 'refused') && (!newData.child('fromUid').exists() || newData.child('fromUid').val() == data.child('fromUid').val()) && (!newData.child('fromPseudo').exists() || newData.child('fromPseudo').val() == data.child('fromPseudo').val())) || (data.exists() && auth.uid == $toUid && !newData.exists()))"
        }
      }
    },
    "players": {
      "$id": {
        ".read": "auth != null && auth.uid == $id",
        ".write": "auth != null && auth.uid == $id && newData.exists()"
      }
    },
    "analytics": {
      ".read": false,
      "$name": {
        "$id": {
          ".write": "!data.exists() && newData.exists() && newData.hasChildren(['at'])"
        }
      }
    }
  }
}
```

`database.rules.json` ajoute aussi, sur `scores` / `speedrun`, des bornes optionnelles `avgMs`, `biasMs`, `misses` et `hash` (SHA-256 hex). Toujours publier le fichier dépôt, pas seulement cet extrait.

> Fichier prêt à copier : **`database.rules.json`** à la racine du dépôt (copier-coller tel quel dans l’éditeur de règles RTDB, puis **Publier**). Ce dépôt ne prouve pas que la console a déjà ces règles.

> v1.3.31 : le mode **⏱ Speedrun** a son propre classement (nœud `/speedrun/<levelId>`, tri **croissant** sur `timeMs`) — un temps n'a pas sa place dans `/scores` (tri décroissant). Validation au niveau `$level/$id` (même piège push que `scores`, voir la note ci-dessus).



### v1.3.32 — correctifs de sécurité (audit externe) expliqués

1. **Anti-écrasement / anti-vandalisme** (`scores`, `speedrun`, `challenges`) : chaque `.write` contient désormais **`!data.exists()`** → on ne peut créer que de NOUVELLES entrées (POST push) ; écraser (PUT) ou supprimer (DELETE) une entrée existante est refusé (les push IDs sont publics en lecture, donc sans `!data.exists()` n’importe qui pouvait modifier les scores des autres).
2. **Anti-usurpation + compte Google OBLIGATOIRE (v1.3.37)** : `auth != null && newData.child('uid').val() == auth.uid` → **plus d'écriture anonyme du tout** : seuls les comptes Google connectés peuvent ajouter un score/temps (le client envoie `uid` + `?auth=<idToken>`). Un joueur connecté ne peut poster que sous SON uid. **⚠️ À re-publier dans la console Firebase** (Règles → Publier) pour activer cette version. La parade complémentaire reste App Check en enforce (voir §6).
3. **`.indexOn`** : ajouté sur `$mode`/`$day`/`$level` (`score` / `timeMs`) pour permettre plus tard des requêtes serveur `orderBy` + `limitToLast` (le jeu lit toujours le nœud entier + tri client, donc rien ne casse sans index).
4. **`players` verrouillé** : `.read`/`.write` = `auth != null && auth.uid == $id` uniquement → la sauvegarde cloud n’est lisible/modifiable QUE par le propriétaire du compte Google. **Conséquence produit** : sans compte Google, plus de sauvegarde cloud (le pseudo est public, donc un nœud keyed par pseudo était usurpable) — la progression reste en `localStorage` local ; l’UI invite à lier Google pour la synchro.
5. **Aides exclues du classement** : les règles d'écriture (`scores`, `speedrun`, `seasons`, `challenges`) refusent `wideWindows: true` et `aids: true`. Côté client, `canSubmitToLeaderboard` (`js/core.js`) n’envoie que si pseudo + uid, sans `wideWindows`, sans `hitMarker`, sans `training`, `windowLevel` standard, et `latencyOffsetMs` à 0. Le tic des lignes (`lineBeat`) n’exclut pas. Le client actuel n’ajoute pas les champs `aids` / `wideWindows` dans le payload : le filtre d’envoi est côté `canSubmitToLeaderboard` ; les règles restent le filet si un client les pose.
6. **`analytics` verrouillé** : `.write` seulement en création (`!data.exists()`, champ `at` requis) au niveau `$name/$id`. Pas d’`auth` exigé : un client avec jeton App Check peut poster ; surface de spam possible.
7. **`seasons` et `friendRequests`** : lecture publique des saisons ; demandes d’amis lisibles seulement par les deux uid concernés.

> ⚠️ **Piège classique (corrigé en v1.3.29)** : le jeu envoie les scores en **POST push** (`/scores/<mode>.json` → crée `/scores/<mode>/<pushId>`). La validation doit donc être au niveau **`$mode/$id`**, pas au niveau `$mode` : à ce niveau, `newData` a pour enfants les *push IDs*, donc `hasChildren(['pseudo','score',...])` est FAUX → **403 pour toutes les écritures** → le nœud `scores` n'est jamais créé → « on ne voit que soi en local ». Symptôme exact constaté (capture console : `scores` absent, `players` vides).

Puis activer **Firebase App Check** ou au minimum limiter les écritures (les règles ci-dessus bornent score et taille du pseudo). Ne jamais commiter de secret : `FIREBASE_DB_SECRET` reste vide en ligne (les règles remplacent le secret).

> Note : la racine `/.json` n'est **pas** lisible publiquement avec ces règles (c'est voulu). La pastille « serveur » du jeu teste donc la connexion via `/scores/.json?shallow=true` (nœud public) — ne pas « corriger » les règles en ouvrant la racine.

> Note classement : le jeu lit le nœud **entier** `/scores/<mode>.json` et trie côté client. **Ne pas utiliser `orderBy` en REST** : sans `.indexOn: ["score"]` dans les règles, Firebase renvoie **400** et le jeu retombe en mode local (symptôme : « on ne voit que son propre score »). Si tu veux un vrai tri serveur plus tard, ajoute `"scores": { ".indexOn": ["score"] }` dans les règles.

## 2bis. Diagnostic : « on ne voit que son propre score »

Symptôme : chaque joueur ne voit que ses scores (fallback local silencieux). Causes possibles, dans l'ordre :

0. **Pas de compte Google ou pas de pseudo** : on joue sans compte. L’envoi en ligne exige `canSubmitToLeaderboard` : pseudo + uid, pas d’aide excluante. Il n’y a **plus de case opt-in** dans l’UI (v1.3.29). Le champ `leaderboardOptIn` existe encore dans `store.js` (défaut `false`) mais `main.js` ne s’en sert pas pour autoriser l’envoi. Sans Google, le score reste local (file `roadtap_lb_queue_v1`) jusqu’à la connexion.

1. **Règles jamais publiées** : dans l'éditeur de règles RTDB, cliquer sur **Publier** (les règles « mode test » expirent après 30 jours et bloquent tout : lecture ET écriture).
2. **Lecture** : `GET …/scores.json?shallow=true`. **200** si App Check n’est pas en Enforce (ou si le client envoie `X-Firebase-AppCheck`). **401** `Missing appcheck token` si Enforce est actif **sans** jeton — comportement attendu hors navigateur du jeu. **403** : règles de lecture.
3. **Écriture refusée** : le jeu envoie notamment `{pseudo, uid, score, level, levelId, mode, date, lines, avgMs, misses, biasMs, hash}`. La règle exige `hasChildren(['pseudo','score','level','mode','date','lines'])`, `auth != null`, `uid == auth.uid`, bornes score/lines/pseudo. Un POST anonyme de test est **refusé**. Continuer, score implausible, ou aide excluante : pas d’envoi.
4. **Racine non lisible = NORMAL** : `https://...app/.json` doit renvoyer **401** (c'est voulu, la racine n'est pas publique). Le jeu pingue `/scores/.json?shallow=true`.
5. **Depuis v1.3.27, le jeu affiche le diagnostic** : la ligne sous les filtres du classement indique `N score(s) chargé(s)` (source Firebase) ou l'erreur exacte (`⚠ HTTP 401 sur scores/auto — affichage local`). **Depuis v1.3.28**, si les envois sont refusés, la ligne affiche aussi `⚠ écriture HTTP 403 sur scores/auto — score gardé en local` (l'erreur d'écriture reste visible même après une lecture réussie). Plus besoin de deviner.

Vérification rapide en console (F12), **dans le jeu** (le navigateur pose App Check) : lecture `scores/auto` → `200` attendu si le jeton est OK. Un `curl` sans jeton peut renvoyer **401** sous Enforce.

### Test d'écriture exact (terminal) — pourquoi `GET …/scores/auto/test.json` renvoie `null`

`null` en GET signifie juste « rien n'a jamais été écrit à ce chemin » — et **ouvrir l'URL dans le navigateur ne fait qu'un GET**, qui n'écrit rien. Le jeu, lui, fait un **POST push** sur `/scores/<mode>.json` (l'entrée atterrit sous `/scores/<mode>/<pushId>`). Teste donc comme le jeu, depuis un terminal :

```bash
BASE="https://realtime-database-5fd49-default-rtdb.europe-west1.firebasedatabase.app"

# 1) lecture sans jeton App Check : 200 si Unenforced ; 401 si Enforce (attendu)
curl -s -w '\nHTTP %{http_code}\n' "$BASE/scores.json?shallow=true"

# 2) écriture anonyme : refus attendu (auth obligatoire depuis v1.3.37).
#    Un POST de test n'est plus un diagnostic valide sans jeton Firebase + App Check + champ lines.

# 3) relecture (avec App Check côté jeu) : nœud public
curl -s "$BASE/scores/auto.json"
```

Astuce console : Simulateur Règles, chemin `/scores/auto/-test`, POST, auth simulée, payload avec `pseudo`, `score`, `level`, `mode`, `date`, `lines`, `uid` → « autorisé » si les règles dépôt sont publiées.

Signal côté jeu : après une partie éligible (Google + pseudo), « N score(s) chargé(s) » ou « ⚠ écriture HTTP … ».

## 3. Remplir la config

Projet de production : `realtime-database-5fd49`, instance `realtime-database-5fd49-default-rtdb` (région **europe-west1**, Belgique).

Dans `js/config.js` :

```js
export const FIREBASE_DB_URL = 'https://<projet>-default-rtdb.europe-west1.firebasedatabase.app';
export const FIREBASE_DB_SECRET = '';
```

## 4. Publier

- Bumper `VERSION` (`js/config.js`), `CACHE` (`sw.js`) et `version.json`, commit, push, déployer (GitHub Pages), rebuild la TWA si besoin.
- Vérifier : classement 🏆 affiche « Classement en ligne (Firebase) », un score avec compte Google + pseudo apparaît, la sauvegarde cloud `players/<uid>` se synchronise entre 2 appareils du même compte.

## Données envoyées (à déclarer dans la Play Console + PRIVACY.md)

On **joue sans compte**. L’envoi classement / cloud exige Google + pseudo. Plus de case opt-in.

- `/scores/<mode>` : `{ pseudo, uid, score, level, levelId, mode, date, avgMs?, lines, misses, biasMs?, hash? }` — public en lecture. Écriture auth + création seule. Pas d’envoi après Continuer, ni si le score dépasse `maxPlausibleScore`. Plafond RTDB v1.3.113 : `score <= lines * 1600` (Permis A / Pilote, doubles, Fever). **Après merge, republier `database.rules.json` dans la console Firebase.**
- `/speedrun/<levelId>` : `{ pseudo, uid, timeMs, level, levelId, mode, date, lines, … }` — lecture publique, tri croissant côté client. Envoyé à la **fin d’un niveau terminé** (mode unique : le chrono est toujours actif). Continuer n’empêche pas l’envoi du temps ; les +2 s sont dans `timeMs`.
- `/seasons/<weekKey>/<mode>` : même famille que le score, saison hebdo (reset lundi).
- `/challenges/<dayKey>` : `{ pseudo, uid, score, mode, date }` — défi du jour. Pas d’envoi si Continuer a été utilisé.
- `/players/<uid>` : snapshot `store.snapshot()` (portefeuilles, achats, records, succès, pseudo, amis, demandes sortantes, etc.). **Privé** : lecture/écriture `auth.uid == $id`. `googleRefresh` n’est **jamais** dans le snapshot. Ce n’est plus `/players/<pseudo>`.
- `/friendRequests/<toUid>/<fromUid>` : `{ fromPseudo, fromUid, status, date }` — pending / accepted / refused.
- `/analytics/<event>` : `level_start`, `game_over`, `purchase`, `tutorial_*`, `js_error`, `continue_time_penalty` — écriture seule, champ `at`.

## 5. Connexion avec un compte Google (sauvegarde cloud liée à un vrai compte)

Connexion actuelle (v1.3.38+) : un bouton **« 🔑 Connexion Google »** charge le SDK Firebase depuis gstatic et fait `signInWithPopup` (`js/auth.js`). Restauration de session via `refreshToken` local + API REST `securetoken`.

1. Console Firebase → **Authentication → Get started → Sign-in method → Google → Activer**. Copier le **Web client ID** (bloc « Web SDK configuration »).
2. **Project settings → Général** → copier la **Web API key**.
3. **Deux listes de domaines à remplir** (sinon erreur 400 `origin_mismatch` au clic sur le bouton Google) :
   - Firebase : Authentication → **Settings → Authorized domains** → ajouter `roadtap.uk` et `gautiergirard91-stack.github.io` ;
   - **Google Cloud Console** (console.cloud.google.com, même projet) → **API & Services → Credentials** → clic sur le client OAuth `…apps.googleusercontent.com` → **Authorized JavaScript origins** → ajouter `https://roadtap.uk`, `https://gautiergirard91-stack.github.io` (et `http://localhost:8080` pour les tests locaux). Les redirect URIs ne sont pas nécessaires (flux ID-token). Propagation : quelques minutes.
4. Remplir `js/config.js` (clés publiques, commitables) : `FIREBASE_WEB_API_KEY`, `FIREBASE_OAUTH_CLIENT_ID`, et depuis v1.3.33 `FIREBASE_PROJECT_ID` + `FIREBASE_AUTH_DOMAIN` (Project settings → Général, ex. `realtime-database-5fd49` / `realtime-database-5fd49.firebaseapp.com`) pour le repli popup.
6. **v1.3.38 — UN SEUL bouton Google** dans la modale pseudo : **« 🔑 Connexion Google »** (`#btn-google-popup`) qui charge le SDK Firebase depuis `gstatic` par import dynamique (zéro build) et fait `signInWithPopup`. Le bouton GIS one-tap « Continuer en tant que… » a été retiré (il ne fonctionnait pas et pouvait être bloqué par uBlock/Privacy Badger). **À la connexion, la sauvegarde cloud `players/<uid>` est immédiatement téléchargée et fusionnée** (pull-merge, v1.3.37).
   - `database.rules.json` v1.3.32 : `players` exige `auth.uid == $id` → sans compte Google, plus de cloud (100 % local).
   - Si la connexion échoue : F12 → console + onglet Réseau (`identitytoolkit` / `gstatic` / `accounts.google.com` bloqués ?) + domaines autorisés des deux consoles (étape 3).

5. Règles RTDB : le nœud `players` accepte uniquement `auth != null && auth.uid == $id` (voir §2) — la sauvegarde cloud est keyed par **uid** (⚠️ jamais en minuscules : `auth.uid == $id` est sensible à la casse, un uid lowercasé ne matche pas → 403, c'était le bug « synchro tel ↔ PC cassée » de v1.3.37).
6. **v1.3.37 — synchro multi-appareils réparée** : `pushCloud()` fait désormais **pull-merge-push** (lecture du cloud → fusion max par champ → PUT du snapshot fusionné, `keepalive: true`) + push sur `pagehide`/arrière-plan, donc deux appareils ne s'écrasent plus. **v1.3.40 — on peut jouer SANS compte** (progression 100 % locale) : Google n'est requis que pour le **cloud** (`players/<uid>`, règles `auth != null && auth.uid == $id`) et le **classement** (règles `auth != null` sur scores/speedrun/challenges). À la connexion, la save locale fusionne avec le cloud (pull-merge-push, max par champ — il n'existe pas de profil anonyme côté serveur) ; à la déconnexion, la save locale repart de 0 (`store.resetProgress()`), le cloud est conservé et reviendra à la reconnexion.

Données reçues de Google : **uid, email, displayName** (dans le jeton). Le `refreshToken` reste en `localStorage` uniquement et n'est **jamais** envoyé à la base de données. Voir `PRIVACY.md`.

## 6. Facturation : rester à 0 €

- Les crédits d'essai (≈ 269 €) ne sont pas une facture ; la facturation à l'usage ne démarre qu'au-delà des quotas gratuits.
- **Gratuit à notre échelle** : RTDB (1 Gio stocké, 10 Gio/mois), Firebase Auth Google (quota mensuel gratuit), credentials OAuth (gratuits).
- **Verrouiller** : Cloud Console → Billing → Budgets & alerts → budget à **1 €** avec alerte e-mail (50 %/100 %).
- Option : repasser le projet en plan **Spark** (Firebase → Project settings → Usage and billing → Modify plan) — RTDB + Auth continuent gratuitement.
- Supprimer tout projet Cloud parasite créé par erreur (sélecteur de projet → Shut down) — ne JAMAIS arrêter `realtime-database-5fd49`.
- L'édition des origines OAuth se fait dans le projet Cloud **lié à `realtime-database-5fd49`** (n° 804737015370), pas dans un autre projet.

## 7. Sécurité de la clé API web (alerte GitHub « public leak »)

La clé `FIREBASE_WEB_API_KEY` (`AIzaSy…`) dans `js/config.js` est **publique by design** (elle identifie le projet, elle n'ouvre aucun accès — l'autorisation passe par les règles RTDB + App Check). GitHub Secret Scanning la signale quand même : c'est un faux positif connu.

- Le dépôt contient `.github/secret_scanning.yml` (`paths-ignore: ["js/config.js"]`) pour fermer l'alerte automatiquement ; fermer l'alerte déjà ouverte en **False positive** avec un lien vers `docs/SECURITY.md`.
- **Restreindre la clé quand même** (vrai verrou anti-abus) : Cloud Console (projet 804737015370) → API & Services → Credentials → clé `AIzaSy…` → API restrictions = API Firebase uniquement (Realtime Database, Identity Toolkit, Secure Token) + **HTTP referrers** : `https://roadtap.uk/*`, `https://gautiergirard91-stack.github.io/*`, `http://localhost:*/*` (ajouter `android-app://uk.roadtap.game` pour la future TWA).
- Ne JAMAIS commiter : `FIREBASE_DB_SECRET` (vide), compte de service (`private_key`), tokens. L'audit CI (section 10 de `tools/audit.mjs`) bloque tout vrai secret. Voir `docs/SECURITY.md`.

## 8. App Check (reCAPTCHA Enterprise) — anti-scripts sur RTDB (v1.3.34+)

Le jeu pose automatiquement le header `X-Firebase-AppCheck` sur tous les appels REST RTDB (`js/appcheck.js` + `FIREBASE_APP_CHECK_SITE_KEY` + `FIREBASE_APP_ID` dans `js/config.js`, provider **reCAPTCHA Enterprise / Fraud Defense** — les nouvelles clés v3 sont refusées par Firebase). Procédure console (détail dans `docs/SECURITY.md`) : clé Enterprise score-based dans Cloud Console → enregistrer l'app web dans **Security > App Check > Apps** avec le provider reCAPTCHA Enterprise → déployer le code → vérifier les métriques « verified » → **Enforce** sur Realtime Database (APIs). Ordre impératif : code d'abord, enforce ensuite (sinon les vieux clients sont rejetés). La sonde `version.json` + reset SW auto (v1.3.30) font monter les testeurs sur la bonne version automatiquement.

## 9. Dépannage : le site affiche « Serveur injoignable » (v1.3.58)

Depuis v1.3.58, ⚙️ Paramètres → « 🔃 Revérifier le serveur » affiche **la cause** (ligne 🏠 hébergement + ligne Firebase avec HTTP ou ms, et l'état du token App Check). Lecture des causes :

| Symptôme | Cause la plus probable | Où vérifier |
|---|---|---|
| 🟠 **HTTP 401** sur Firebase, App Check « token INDISPONIBLE » | App Check **Enforce** actif sur RTDB mais le navigateur n'obtient pas de token → `roadtap.uk` absent des **domaines autorisés** de la clé reCAPTCHA Enterprise (ou mauvaise site key) | Cloud Console → Security → reCAPTCHA Enterprise (Fraud Defense) → domaines autorisés : ajouter `roadtap.uk` (+ `localhost` pour les tests) ; App Check → Apps : l'app web enregistrée avec cette clé ; `FIREBASE_APP_CHECK_SITE_KEY` dans `js/config.js` = la même clé |
| 🟠 **HTTP 403** sur Firebase | Règles RTDB modifiées : `scores` / `speedrun` / `challenges` n'ont plus `".read": true` (lecture publique) | Firebase console → Realtime Database → Règles : comparer avec `database.rules.json` (miroir §2) |
| 🔴 **réseau / CORS** | Extension bloqueuse (uBlock, Privacy Badger) qui bloque `firebasedatabase.app` ou gstatic, DNS, ou hors ligne | Navigateur sans extension, `navigator.onLine`, console réseau (erreur CORS = domaine bloqué) |
| 🏠 hébergement 🔴 | Le site lui-même ne répond pas (Pages down ?) | `https://roadtap.uk/version.json` dans un navigateur / `curl` |

Contrôles rapides :

- `curl "https://<FIREBASE_DB_URL>/scores.json?shallow=true"` → **200** si App Check non enforce ; **401** si Enforce est actif **sans token** (comportement attendu — le navigateur, lui, envoie le header `X-Firebase-AppCheck` automatiquement, voir `js/appcheck.js`).
- App Check → APIs : la métrique Realtime Database doit passer à « verified » quelques minutes après le déploiement du code.
- Ordre impératif : **code déployé d'abord, Enforce ensuite** (sinon les clients sans token valide sont rejetés → « serveur injoignable » pour tout le monde).
- La ligne de diagnostic du classement (`#lb-source`, ex. « HTTP 401 sur scores/auto — affichage local ») confirme la même cause côté lecture.

> **Mise à jour v1.3.59** : sur un 401/403, le jeu rejoue automatiquement la sonde **avec** `?auth=<idToken>` (si connecté) — `authProbe` dans le diagnostic. Sonde **OK** = les règles exigent `auth` en lecture (republier `database.rules.json`) ; sonde **KO** = App Check Enforce sans token valide (voir tableau ci-dessus). Le texte affiché dans ⚙️ Paramètres dit directement laquelle des deux.

> **Mise à jour v1.3.60 (cause racine du 401 « configuration incomplète »)** : la clé utilisée par le site était `6LecyCwu…`, mais la clé « **roadtap ent** » **`6Lf7vCwuAAAAAAamVJvl2tEUsDe-V6mEdVYDc1fW`** est celle qui a `roadtap.uk` / `gautiergirard91-stack.github.io` / `localhost` dans ses **domaines autorisés** (Cloud Console → Sécurité → Fraud Defense). Tant que le site exécutait avec une clé sans domaine autorisé, **aucun jeton n'était émis** (d'où « Configuration incomplète — demander des jetons » avec 0 exécution) → sous Enforce, HTTP 401 partout. `js/config.js` utilise maintenant `6Lf7vCwu…`. **Règle d'or** : la `FIREBASE_APP_CHECK_SITE_KEY` du code = la clé Fraud Defense qui a les bons domaines = la clé enregistrée dans **Firebase → App Check → Apps** pour l'app web. Après déploiement : attendre que Fraud Defense affiche des exécutions/scores et App Check → APIs « verified », PUIS laisser Enforce actif.

> **Mise à jour v1.3.61 — le bandeau « Terminer la configuration : demander des scores » est INUTILE ici.** « Scores (évaluations) » = l'appel **backend** `siteverify`/assessments avec la clé secrète, qu'on ne fait PAS : on n'a aucun serveur perso, c'est **Firebase App Check qui vérifie le jeton reCAPTCHA côté serveur** (Firebase → App Check → Apps, clé `6Lf7vCwu…`). Ce qui compte pour App Check, c'est que la clé **demande des jetons (exécutions)** — c'est le cas depuis v1.3.60. Vérifications : Fraud Defense → « roadtap ent » → exécutions/scores de jetons > 0 ; Firebase → App Check → APIs → RTDB « verified » ; sur le site ⚙️ Paramètres → 🟢 + « App Check 🟢 token OK ». La future TWA passera par **Play Integrity** (même principe : pas de siteverify à faire soi-même).

> **Mise à jour v1.3.62 — « 401 même connecté » (sonde auth KO) = App Check Enforce actif et le jeton reCAPTCHA n'est PAS accepté.** Causes à vérifier, dans l'ordre :
> 1. **Firebase → App Check → Apps** : la ligne de l'app **web** (`realtime-database-5fd49.firebaseapp.com`) doit avoir le provider **reCAPTCHA Enterprise** avec la clé **`6Lf7vCwuAAAAAAamVJvl2tEUsDe-V6mEdVYDc1fW`** (pas v3, pas une autre clé — v3 est déprécié). C'est la cause n°1 d'un 401 persistant après changement de clé dans le code.
> 2. Cloud Console (projet lié au projet Firebase) → APIs & Services : **reCAPTCHA Enterprise API activée**.
> 3. Fraud Defense → « roadtap ent » : domaines autorisés = `roadtap.uk`, `gautiergirard91-stack.github.io`, `localhost` ; onboarding terminé (bandeau « authentifiez-vous » disparu).
> 4. Firebase → App Check → **APIs** → Realtime Database : les requêtes « verified » doivent augmenter (~15 min après déploiement).
>
> Depuis v1.3.62, ⚙️ Paramètres affiche l'état du jeton : « App Check 🔴 token KO (erreur exacte) » (execute() échoue : domaine/API/bloqueur) vs « 🟢 token OK » (jeton obtenu mais refusé → cause n°1 ci-dessus). `appCheckHeader()` a aussi un **timeout de 4 s** : un jeton qui bloque n'empêche plus jamais les requêtes de partir. **Filet de sécurité** : tant que « verified » n'apparaît pas, laisser RTDB en « Unprotected » (monitoring) — les règles `.read: true` rendent le jeu et le classement fonctionnels pour tous — puis remettre Enforce quand c'est « verified ».

> **Mise à jour v1.3.63 — cause racine définitive du 401 « même connecté » : `FIREBASE_APP_ID` manquant.** L'échange de jeton App Check se fait sur `/v1/projects/<project>/apps/<APP_ID>:exchangeRecaptchaEnterpriseToken` : sans l'**ID d'application** de l'app web dans `initializeApp`, `getToken` renvoie **400 → `appCheck/throttled` → aucun jeton valide → RTDB (Enforced) renvoie 401 à 100 %** (vu dans App Check → APIs : 0 % valid / 100 % invalid). À copier : **Firebase console → ⚙️ Paramètres du projet → « Vos applications » → l'app web `realtime-database-5fd49.firebaseapp.com` → « ID d'application »** (format `1:804737015370:web:…`, public) → le coller dans `FIREBASE_APP_ID` dans `js/config.js`. L'app web doit aussi être **enregistrée** dans App Check → Apps avec la clé `6Lf7vCwu…` (fait ✅). Après déploiement : App Check → APIs → RTDB passe à « verified » (~15 min), Fraud Defense affiche des exécutions, et le site affiche 🟢 + « App Check 🟢 token OK ».

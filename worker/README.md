# Road Tap Racer — API Worker (`api.roadtap.uk`)

Backend **isolé** Cloudflare Worker pour :

- l’anti-triche du classement (`POST /api/score`) ;
- la vérification serveur Google Play Billing + acknowledge (`POST /api/billing/verify`) ;
- un healthcheck (`GET /health` et `GET /api/health`).

Ce dossier **ne modifie pas** le jeu (`index.html`, `sw.js`, `js/*`). Le client actuel continue d’écrire dans Firebase comme avant. Les scores vérifiés par le Worker vont dans le nœud RTDB **`/verifiedScores/<mode>`** (base `europe-west1`).

## Prérequis

- Compte Cloudflare avec la zone `roadtap.uk`.
- Node.js 22+ (tests : `node --test`, aucune dépendance runtime).
- Wrangler : `npx wrangler` depuis `worker/`.

## Tests

```bash
cd worker
npm test
```

Les tests mockent Google OAuth, Firebase et Play Developer API. Aucun secret réel n’est requis.

## Secrets et variables

| Nom | Type | Rôle |
|---|---|---|
| `ENV` | var | `production` (défaut) ou `dev` (CORS localhost) |
| `FIREBASE_DB_URL` | var | URL RTDB europe-west1 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | secret | Compte de service Firebase (écriture RTDB) |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | secret | Compte de service Play Console (scope `androidpublisher`) |

Sans secrets Firebase, `/api/score` valide quand même le payload et répond `persisted: false`.  
Sans secret Play, `/api/billing/verify` répond **503** `BILLING_UNCONFIGURED`.

### Compte de service Firebase

1. Google Cloud (projet lié à `realtime-database-5fd49`) → IAM → Comptes de service.
2. Créer un compte, rôle **Firebase Realtime Database Admin** (ou équivalent RTDB).
3. Clé JSON → **ne jamais la commiter**.
4. Coller le JSON entier dans le secret Wrangler.

### Compte de service Play Billing

1. Play Console → Utilisateurs et autorisations → inviter le compte de service.
2. Droits : voir les données financières, gérer les commandes.
3. Activer **Google Play Android Developer API** dans Cloud Console.
4. Le `packageName` attendu est `uk.roadtap.game`. SKU : `supporter_pack`, `pack_trails_neon`, `pack_collector_cars`.

## Déploiement Cloudflare

Depuis `worker/` :

```bash
npx wrangler login
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON
npx wrangler secret put GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
npx wrangler deploy
```

Vérifier :

```bash
curl -s https://roadtap-api.<sous-domaine>.workers.dev/health
# {"ok":true,"service":"roadtap-api","version":"1.3.118"}
```

Dev local (CORS localhost) :

```bash
npx wrangler dev --env dev
```

## DNS `api.roadtap.uk`

Aujourd’hui `roadtap.uk` et `www` sont en **DNS only** (nuage gris) vers GitHub Pages. **Ne pas proxifier l’apex** si le site doit rester sur Pages tel quel.

Pour l’API :

1. Déployer le Worker (`npx wrangler deploy`).
2. Dashboard Cloudflare → Workers → `roadtap-api` → **Settings → Domains & Routes** → **Add Custom Domain** → `api.roadtap.uk`.  
   Cloudflare crée en général l’enregistrement DNS **proxied** (nuage orange) tout seul.
3. Sinon, créer un CNAME `api` → `roadtap-api.<sous-domaine>.workers.dev` **proxied**. Une route Worker ne reçoit le trafic que si le hostname est proxied.
4. Décommenter dans `wrangler.toml` :

```toml
[[routes]]
pattern = "api.roadtap.uk"
custom_domain = true
```

5. `npx wrangler deploy` puis :

```bash
curl -s https://api.roadtap.uk/health
```

CORS production : uniquement `https://roadtap.uk` et `https://www.roadtap.uk`.  
`http://localhost:*` / `http://127.0.0.1:*` seulement si `ENV=dev`.

## Contrats HTTP

### `GET /health` (alias `GET /api/health`)

```json
{ "ok": true, "service": "roadtap-api", "version": "1.3.118" }
```

### `POST /api/score`

Payload : `{ uid, pseudo, mode, levelId, score, perfects, goods, misses, durationMs, replayCode?, clientVersion? }`  
`passables` est accepté s’il est présent (le jeu compte aussi des PASSABLE).

Modes : `classic`, `survival`, `duel`, `norep`, `daily`.

Réponses utiles :

- **200** `{ ok, accepted, persisted, firebaseId, score, mode }`
- **422** `{ ok: false, reason }` — ex. `SCORE_TOO_HIGH_PER_SECOND`, `INVALID_DURATION`, `INVALID_REPLAY`
- **400** payload mal formé (`INVALID_PSEUDO`, `INVALID_MODE`, …)
- **429** `RATE_LIMITED`

Les bornes (points / hit, points / s) ont une **marge large** (combo, doubles AV/AR, dépassements). Un 999999 en 3 s est rejeté.

### `POST /api/billing/verify`

Payload : `{ purchaseToken, sku, packageName }`

Réponse :

```json
{ "valid": true, "sku": "supporter_pack", "orderId": "GPA.…", "acknowledged": true, "purchaseTimeMillis": "…" }
```

Si `purchaseState === 0` et `acknowledgementState === 0`, le Worker appelle `:acknowledge` pour éviter le remboursement automatique sous 3 jours.

## Isolation

Tout le code vit sous `worker/`. Ne pas brancher encore le client (`js/leaderboard.js`, `js/billing.js`) dans cette PR : ça évite les conflits avec les pistes frontend parallèles.

# Play Billing — Road Tap Racer (v1.3.107)

Achats **100 % cosmétiques**, **sans pub**, **sans avantage de jeu**. Les 29 voitures de la boutique restent gagnables avec les monnaies de partie.

L’app Android (`uk.roadtap.game`) utilise la **Digital Goods API** + **Payment Request API**. Hors TWA (navigateur desktop / iOS), la boutique affiche les packs avec un prix indicatif et le message : « Achats disponibles via l'app Google Play — toujours 100 % sans pub ».

## 1. Produits à créer dans Play Console

Play Console → **Monétiser → Produits → Produits intégrés** → créer **3 produits gérés** (non consommables, achat unique) :

| ID produit (SKU) | Titre FR | Description FR | Prix conseillé |
|---|---|---|---|
| `supporter_pack` | Pack Supporter | Badge doré Supporter, traînée Or Supporter et voiture exclusive Supporter GT. 100 % cosmétique, sans pub. | 2,99 € |
| `pack_trails_neon` | Pack Traînées | Débloque 4 traînées : Néon Cyan, Flamme, Plasma Violet, Arc-en-ciel. Aucun effet sur le timing. | 1,99 € |
| `pack_collector_cars` | Pack Collector | 3 carrosseries : Prototype Or, Cyber Neon, Rallye 91. Mêmes hitboxes et physique. | 3,99 € |

Les **ID doivent être exactement** ceux du tableau : le jeu les interroge via `service.getDetails([...])`.

Active chaque produit (statut **Actif**) après l’avoir enregistré.

## 2. Activer la facturation dans le projet TWA

Déjà fait dans ce dépôt :

- `android/twa-manifest.json` → `"features": { "playBilling": { "enabled": true } }`
- `android/app/build.gradle` → `com.google.androidbrowserhelper:billing:1.2.0` (Play Billing Library 8)
- `AndroidManifest.xml` → permission `BILLING` + `PaymentActivity` / `PaymentService`
- `DelegationService` → `DigitalGoodsRequestHandler`

Rebuild :

```bash
cd android
./gradlew bundleRelease
```

Puis uploader un **nouvel AAB** (incrémenter `appVersionCode` à chaque envoi Play).

Prérequis Play : compte développeur + compte marchand liés, fiche avec une piste (interne / fermée / prod), Digital Asset Links valides.

## 3. Tester gratuitement (testeurs de licence)

1. Play Console → **Paramètres → Testeurs de licence**.
2. Ajouter les comptes Gmail des testeurs.
3. Réponse de licence : **RESPOND_NORMALLY**.
4. Les testeurs installent l’app depuis la piste de test (interne ou fermée).
5. Un achat de test **ne débite pas** la carte. Play affiche « Achat test ».
6. Dans le jeu : Boutique → **Soutenir** → **Acheter**, puis **Restaurer mes achats**.

Les SKU doivent être actifs. Un APK sideloadé hors Play ne voit en général **pas** Digital Goods.

## 4. Accusé de réception (acknowledge)

Les packs sont **non consommables**. Le client appelle `service.acknowledge(purchaseToken, 'onetime')` quand l’API Digital Goods l’expose.

Si l’acknowledge client échoue, Google Play **rembourse sous 3 jours**. Pour un volume plus tard :

- Vérifier le `purchaseToken` côté serveur avec **Google Play Developer API** (`purchases.products.get`).
- Accuser réception côté serveur (`purchases.products.acknowledge`).
- Ne jamais faire confiance au seul `localStorage`.

Aujourd’hui le jeu n’a pas de backend d’achats : l’acknowledge Digital Goods + `listPurchases()` suffisent pour un lancement cosmétique à faible volume. Les entitlements sont aussi copiés dans la save locale / cloud (`iapSkus`) pour l’affichage multi-appareils du même compte Google, sans changer `database.rules.json` (`players/<uid>` reste `auth.uid == $id`).

## 5. Checklist rapide

- [ ] 3 SKU créés, actifs, prix FR
- [ ] AAB avec billing 1.2.0 uploadé
- [ ] Testeur de licence : achat test + restauration
- [ ] Navigateur web : packs visibles, pas de dialogue d’erreur
- [ ] Aucun pack ne change vies, score, fenêtres de timing ou hitboxes

# ⚖️ Protection juridique

## Documents fournis

- `LICENSE` (MIT) : code source ouvert.
- `PRIVACY.md` / `privacy.html` : politique de confidentialité. URL Play Console recommandée : `https://roadtap.uk/privacy.html`.
- `CGU.md` / `cgu.html` : conditions d’utilisation (brouillon v1.3.101), `https://roadtap.uk/cgu.html`. Liens aussi dans Paramètres → Infos.

## À compléter avant publication (obligatoire côté Google Play)

1. **Politique de confidentialité** : déjà servie en HTTPS. La référencer dans la Play Console. Points clés : jeu sans compte ; Google seulement pour classement / cloud ; `localStorage` sinon ; Firebase `europe-west1` ; pas de pub ; effacement via issue GitHub sous 30 jours.
2. **Conditions d'utilisation (CGU)** : brouillon dans `CGU.md`. Relire, puis remplacer `[À COMPLÉTER PAR L’ÉDITEUR]` (nom, adresse, contact).
3. **Classification d'âge** : questionnaire IARC de la Play Console → attendu **PEGI 3 / ESRB E**. Pas de pub aujourd’hui.
4. **Monétisation conforme** : aucun achat influençant le gameplay (`docs/MONETIZATION.md`). Pas d’IAP ni de pub dans le code actuel.
5. **Propriété intellectuelle** : vérifier la marque (INPI / EUIPO) avant le lancement marketing.
6. **Mentions légales éditeur** : encore vides dans `CGU.md`. Obligatoire avant fiche publique.

> Ce document est une check-list opérationnelle, pas un conseil juridique. Faire relire par un juriste avant mise en ligne publique.

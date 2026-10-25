<p align="center">
  <img src="public/brand/ibauth-mark.svg" width="96" alt="IBAuth" />
</p>

<h1 align="center">IBAuth</h1>
<p align="center">Authentificateur double facteur (TOTP / HOTP) en application web progressive.<br/>
<strong>Un produit <a href="https://www.ibtech.click">IBTech</a>.</strong></p>

---

IBAuth fonctionne comme Google Authenticator ou Microsoft Authenticator. Il a été conçu pour
**[IBKeys](https://ibkeys.ibtech.click)**, le fournisseur d'identité IBTech basé sur Keycloak, et
reste compatible avec tout service qui propose la double authentification par application
(Google, Microsoft, GitHub, AWS, Facebook…).

🌐 **https://ibauth.ibtech.click**

## Fonctionnalités

- **Scan de QR codes** avec la caméra, ou depuis une image (capture d'écran, photo).
- **Saisie manuelle** de la clé (la clé « Impossible de scanner ? » affichée par Keycloak) ou collage d'un lien `otpauth://`.
- **TOTP et HOTP**, SHA-1 / SHA-256 / SHA-512, 6 ou 8 chiffres, période libre.
- **Import depuis Google Authenticator** (QR code « Transférer des comptes », `otpauth-migration://`).
- **Export / import du coffre** dans un fichier `.ibauth` chiffré par une phrase de passe, pour passer à une autre instance d'IBAuth (autre téléphone, autre navigateur).
- **Deux modes de sécurité** au choix :
  - **Verrouillage du téléphone** : empreinte, Face ID ou code de l'appareil (WebAuthn). Quand le navigateur prend en charge l'extension PRF, la clé de chiffrement du coffre est dérivée de l'authentificateur du téléphone : sans déverrouillage biométrique, le coffre est indéchiffrable.
  - **Sans verrouillage** : ouverture directe ; le coffre reste chiffré par une clé locale non exportable.
- **Verrouillage automatique** en arrière-plan (immédiat, 30 s, 1 min, 5 min).
- **Hors ligne** après la première visite, **installable** sur l'écran d'accueil (Android, iPhone, ordinateur).
- **Bilingue** français / anglais.

## Sécurité

| Élément | Choix |
|---|---|
| Stockage | IndexedDB, uniquement sur l'appareil. Aucun serveur, aucune synchronisation, aucun traceur. |
| Chiffrement du coffre | AES-256-GCM (Web Crypto). |
| Clé du coffre | Mode téléphone + PRF : HKDF-SHA-256 sur le secret PRF de WebAuthn. Sinon : clé AES non exportable, propre au navigateur. |
| Sauvegardes `.ibauth` | AES-256-GCM, clé dérivée par PBKDF2-SHA-256 (600 000 itérations), sel aléatoire. Phrase de passe de 10 caractères minimum. |
| En-têtes HTTP | CSP stricte (`script-src 'self'`), HSTS, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, Permissions-Policy limitée à la caméra et WebAuthn. |

> ⚠️ En mode « Verrouillage du téléphone » avec PRF, si l'identifiant biométrique est supprimé du téléphone,
> le coffre ne peut plus être ouvert. **Exportez régulièrement une sauvegarde** (l'app vous le rappelle).

### Compatibilité du verrouillage biométrique

- Android (Chrome 116+) et ordinateurs (Chrome, Edge) : chiffrement lié à la biométrie (PRF).
- iPhone / iPad : iOS 18 ou plus récent pour le PRF. Sur les versions plus anciennes, IBAuth bascule en « verrou biométrique » et l'indique dans les réglages.

## Utilisation avec IBKeys (Keycloak)

1. Dans IBKeys, ouvrez **Compte → Sécurité → Authentificateur** (ou la page de configuration OTP à la connexion).
2. Dans IBAuth, touchez **+** puis **Scanner un QR code** et visez le QR code affiché.
3. Saisissez le code à 6 chiffres affiché par IBAuth dans IBKeys pour valider.

Les réglages OTP par défaut de Keycloak (TOTP, SHA-1, 6 chiffres, 30 s) sont pris en charge, ainsi que
toute variante configurée dans la politique OTP du realm (HmacSHA256/512, 8 chiffres, HOTP).

## Développement

```bash
npm install
npm run dev       # serveur local
npm test          # tests (vecteurs RFC 4226 / 6238, imports, sauvegardes)
npm run build     # build de production dans dist/
npm run icons     # régénère les icônes PWA depuis public/brand/ibauth-mark.svg
```

Stack : Vite, React, TypeScript, Tailwind CSS 4, vite-plugin-pwa (Workbox), jsQR.

## Déploiement

Hébergé sur Vercel (framework Vite, sortie `dist/`). Les en-têtes de sécurité sont définis dans
`vercel.json`. Chaque push sur `main` est déployé automatiquement.

---

<p align="center">
  <a href="https://www.ibtech.click"><img src="public/brand/ibtech-mark.svg" width="28" alt="IBTech" /></a><br/>
  © 2026 <a href="https://www.ibtech.click">IBTech</a> · Ibrahim Daoud Moundou · Yaoundé, Cameroun
</p>

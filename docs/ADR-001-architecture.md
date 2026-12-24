# ADR-001 — Architecture de IBAuth et annexe A de IBTECH-SSDCP-001

> Décision d'architecture · statut : **proposée, à approuver par le responsable technique** · 2026-12-24

## Contexte

Authentificateur double facteur (TOTP/HOTP) en application web installable, utilisé avec IBKeys.

L'annexe A de la directive IBTECH-SSDCP-001 v1.1 privilégie DDD (et CQRS si justifié) pour les backends à règles métier significatives et Feature-Sliced Design (FSD) pour les frontends, sans imposer de migration globale sans analyse d'impact (§15).

## Constat (architecture actuelle)

- **Application cliente uniquement** (Vite + React + zustand), sans serveur : les secrets restent sur l'appareil.
- Stockage local IndexedDB chiffré (AES-256-GCM via Web Crypto ; clé non extractible, ou dérivée de WebAuthn PRF par HKDF) ; sauvegardes chiffrées par PBKDF2.
- Code organisé par couches simples (`components`, `lib`, `state`), sans FSD.

## Décision

1. Garder l'architecture sans serveur : c'est la meilleure protection des secrets (aucune base centrale à attaquer).
2. Ne pas migrer vers FSD : l'application est petite (une douzaine de composants) ; à revoir si elle dépasse ce périmètre.
3. Toute fonction de synchronisation future devra chiffrer de bout en bout avant d'envoyer quoi que ce soit.

## Conséquences

- Pas d'API à protéger ; la sécurité repose sur le chiffrement local, la CSP de l'hébergement et l'intégrité des dépendances (audit et Semgrep automatiques).

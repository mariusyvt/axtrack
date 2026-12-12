# PWA

## Manifest

`public/manifest.json` :

| Champ | Valeur |
|---|---|
| `name` / `short_name` | AxTrack |
| `start_url` / `scope` | `/` |
| `display` | `standalone` |
| `orientation` | `portrait` |
| `background_color` / `theme_color` | `#1A1A1A` |
| `lang` | `fr` |

Il est référencé par la `metadata` de `src/app/layout.tsx`, qui définit aussi :

- `appleWebApp` : `capable`, `statusBarStyle: "default"` (pas `black-translucent` : flou système sous la barre de statut depuis iOS 26 ; la barre est teintée par `theme-color` avant iOS 26, puis par l'élément fixe collé en haut d'écran — cf. `.exercise-carousel__status-bar`, qui la rend orange sur le détail d'exercice), titre AxTrack ;
- les icônes (favicon, apple-touch-icon) ;
- le `viewport` : `themeColor: "#1A1A1A"`, `colorScheme: "dark"`. Le zoom n'est pas bloqué, pour l'accessibilité ; le zoom au focus est évité par des inputs d'au moins 16 px. `viewport-fit=cover` est ajouté **sur iOS uniquement**, par un script inline (voir [Safe areas](#safe-areas-et-comportement-app)).

La landing (`/landing`, ordinateur et tablette) déclare `manifest: null` : elle n'est pas installable.

## Icônes

Les icônes sont générées depuis le monogramme officiel (`AxTrack/Logo/SVG/Ax Track-10.svg` : A vert, X orange) sur fond `#1A1A1A`.

| Fichier | Taille | Usage |
|---|---|---|
| `public/icons/axtrack-192x192.png` / `-512x512.png` | 192 / 512 | `purpose: "any"` |
| `public/icons/axtrack-maskable-192x192.png` / `-512x512.png` | 192 / 512 | `purpose: "maskable"` (monogramme réduit à 56 %, dans la zone sûre) |
| `public/icons/apple-touch-icon.png` | 180 | écran d'accueil iOS |
| `public/favicon-32.png` | 32 | onglet du navigateur |

Pour les régénérer : `node scripts/generate-icons.mjs`. Le script utilise `sharp`, déjà présent comme dépendance de Next. Les tracés du monogramme sont recopiés dans le script, qui ne dépend donc pas du dossier Logo.

## Service worker

`public/sw.js` est enregistré par `AppShell` **en production uniquement**, pour éviter les caches obsolètes en développement.

`AppShell` n'est monté que par `src/app/(app)/layout.tsx`, jamais par la landing. Un ordinateur ou une tablette, qui reçoit la landing sur toutes les URL de l'app, n'enregistre donc jamais le SW. Le cache d'un smartphone ne contient que des pages de l'app : il ne peut pas servir la landing sous une URL de l'app.

- **Stratégie network-first** : chaque GET de même origine part sur le réseau. Une réponse `ok` est copiée dans le cache, et le cache sert de repli hors ligne.
- **Jamais en cache** :
  - les requêtes vers l'API, qui est une autre origine et dont les données sont privées ;
  - les requêtes autres que GET ;
  - les chemins `/api/*` ;
  - les réponses opaques ou en erreur.
- **Précache** à l'installation : `/offline`, le manifest, l'icône 192 et `DumbellCross.webp`.
- **Repli** : une navigation sans réseau ni copie en cache affiche `/offline`.
- **Déconnexion** : `logout()` vide tous les caches.

### Versionnage du cache

`CACHE_NAME = "axtrack-v1"`. Il faut l'incrémenter (`axtrack-v2`…) à chaque changement de la liste précachée ou de la stratégie.

- À l'activation, les caches d'un autre nom sont supprimés.
- `skipWaiting()` et `clients.claim()` font prendre la main au nouveau SW sans attendre la fermeture des onglets.

## Mode hors ligne

`/offline` est une page statique au style AxTrack, avec un bouton pour réessayer. Les écrans de données ont besoin de l'API : hors ligne, ils affichent leur `ErrorState`.

## Safe areas et comportement « app »

- `env(safe-area-inset-*)`, via les variables `$safe-*` :
  - en-têtes et pages : padding haut ;
  - bottom navbar, bottom sheets et toasts : padding bas.
- Hauteur en `100dvh`, pour suivre la barre d'URL mobile.
- `overscroll-behavior: none`, pour supprimer le rebond et le pull-to-refresh.
- `-webkit-tap-highlight-color: transparent`.
- Inputs d'au moins 16 px, ce qui évite le zoom automatique d'iOS au focus.
- Retour haptique : `navigator.vibrate?.(10)` (`hapticTap`). Il est sans effet sur iOS, qui n'expose pas cette API.

### `viewport-fit=cover` : iOS uniquement

Le `viewport` statique ne contient **pas** `viewport-fit=cover`. Un script inline placé au début du `<head>` (`VIEWPORT_FIT_SCRIPT`, `src/app/head-scripts.ts`) l'ajoute à `meta[name="viewport"]` avant le premier rendu, seulement sur iPhone, iPod et iPad (y compris un iPad qui s'annonce comme un Mac : `Macintosh` avec `maxTouchPoints > 1`). Next émet la balise viewport avant les scripts du layout, elle existe donc déjà quand le script s'exécute. Le layout racine reste statique : pas de `headers()`.

Pourquoi : sur Android, `viewport-fit=cover` active le mode bord à bord (Chrome 135+ et d'autres navigateurs Chromium). La page est alors dessinée sous la barre de statut et la barre de navigation. Certains navigateurs le font tout en renvoyant `env(safe-area-inset-*) = 0`. Résultat observé : avatar de l'en-tête coupé en haut, bottom navbar coupée d'environ 48 px en bas. Sans `cover`, la page reste dans la zone visible et `env()` vaut 0, ce qui est correct. Sur iOS, `cover` reste nécessaire pour la barre de statut de la PWA installée (`.status-bar`), et `env()` renvoie les vraies valeurs.

### Mode sombre forcé (Samsung Internet)

Le mode sombre de Samsung Internet (et le « dark mode forcé » de certains navigateurs) recolore les pages, par exemple un fond `#050505` au lieu de `#1A1A1A`. `colorScheme: "dark"` réduit ces retouches mais le site ne peut pas les désactiver : c'est un réglage du navigateur.

## Installation (« Ajouter à l'écran d'accueil »)

`src/components/InstallPrompt.tsx` est rendu par `AppShell` (smartphone uniquement). C'est une `BottomSheet` dont les instructions dépendent du navigateur, détecté par `getInstallPlatform()` (`src/utils/install.utils.ts`, testé avec de vrais User-Agents) :

| Plateforme | Instructions |
|---|---|
| `ios-safari` | Partager → « Sur l'écran d'accueil » → « Ajouter » (menu « … » sur iPad / iOS 26) |
| `ios-other` (Chrome, Firefox, Edge sur iOS) | Partager dans la barre d'adresse ; sinon ouvrir dans Safari |
| `android-chrome` (Chrome, Edge, Opera…) | bouton natif si `beforeinstallprompt`, sinon menu ⋮ → « Installer l'application » |
| `android-samsung` | bouton natif si disponible, sinon menu ☰ → « Ajouter la page à » → « Écran d'accueil » |
| `android-firefox` | menu ⋮ → « Installer » |
| `in-app` (Instagram, Facebook, TikTok, Snapchat, LinkedIn, Line, X, WebView Android) | ouvrir AxTrack dans le navigateur |
| `other` | pas d'affichage automatique |

- **Affichage automatique** : 3 s après le chargement, si l'app n'est pas déjà installée (`isStandalone()` : `display-mode: standalone` ou `navigator.standalone`), hors `/verify-email`, `/reset-password`, `/email-change`, `/offline`, et si l'utilisateur n'a pas touché « Plus tard » dans les 14 derniers jours.
- **« Plus tard »** enregistre `axtrack.install-prompt.dismissed-at` dans `localStorage`. `clearLocalData()` ne supprime pas cette clé à la déconnexion.
- **`beforeinstallprompt`** est capturé dès le `<head>` (`INSTALL_CAPTURE_SCRIPT`), car l'événement peut partir avant l'hydratation. Il est stocké dans `window.__axtrackInstallPrompt` et annoncé par l'événement `axtrack:installable`. `appinstalled` ferme la feuille.
- **À la demande** : l'entrée « Installer l'application » du profil (masquée en mode standalone) appelle `openInstallPrompt()`, qui ignore le délai de 14 jours.

## Persistance du chrono

`WorkoutSessionContext` (`src/context/WorkoutSessionContext.tsx`) enregistre la séance en cours dans `localStorage` (`axtrack.active-session`) sous la forme `{ workoutId, startedAt, endedAt }`.

- Le temps affiché vaut `(endedAt ?? Date.now()) - startedAt`. Le chrono reste donc juste après un rechargement, la fermeture de la PWA ou une mise en veille.
- Un **seul** `setInterval` d'une seconde, dans le provider, tourne seulement pendant une séance active.
- Sans séance en cours, modifier ou cocher une série lance automatiquement la séance de l'exercice (toast « Séance lancée »). Une séance déjà en cours, même d'un autre entraînement, n'est jamais remplacée.
- « Terminer » fige le chrono (`finish()`) avant le récapitulatif. Celui-ci propose un commentaire facultatif (`notes`, 2000 caractères max). « Valider » envoie aussi les séries cochées (`set_ids`) : l'API en garde une copie (historique), consultable dans l'écran Historique ; la carte « Dernière fois » de l'exercice en reprend la date et le commentaire. Puis tout est remis à zéro, séries cochées comprises.
- Les séries cochées sont stockées par exercice (`axtrack.checked.<id>`).
- Le minuteur de repos est global (`RestTimerContext`, `axtrack.rest-timer` = `{ exerciseId, durationSeconds, endAt }`). Il continue quand on quitte la page de l'exercice, par exemple pour lancer la séance, et après un rechargement. La vibration et le toast « Repos terminé » partent depuis n'importe quelle page. Un repos déjà fini à la réouverture est oublié sans alerte.

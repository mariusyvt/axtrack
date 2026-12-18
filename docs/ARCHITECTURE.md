# Architecture

## Arborescence

```
.
├── public/
│   ├── icons/                 icônes PWA (any, maskable, apple-touch-icon)
│   ├── images/                DumbellCross.webp (état vide)
│   ├── favicon-32.png
│   ├── manifest.json          manifeste PWA
│   └── sw.js                  service worker (network-first + /offline)
├── scripts/generate-icons.mjs génération des icônes depuis le monogramme (sharp)
└── src/
    ├── api/
    │   ├── config/api.config.ts      apiFetch / apiFetchJson, buildApiError, handler 401
    │   └── services/                 un fichier par domaine
    │       ├── auth.service.ts       /auth/* (signin, signup, signout, mots de passe, vérification)
    │       ├── user.service.ts       /users/me
    │       ├── category.service.ts   /exercise-categories
    │       ├── workout.service.ts    /workouts, /workouts/:id/sessions
    │       └── exercise.service.ts   /workouts/:id/exercises, /exercises/:id/*
    ├── app/
    │   ├── layout.tsx                layout racine : html/body, polices, metadata, viewport, scripts inline
    │   ├── head-scripts.ts           scripts inline du <head> (viewport-fit iOS, capture beforeinstallprompt)
    │   ├── landing/page.tsx          landing ordinateur/tablette (statique, hors AppShell)
    │   └── (app)/                    application mobile
    │       ├── layout.tsx            .status-bar + AppShell
    │       ├── AppShell.tsx          providers, bottom navbar, InstallPrompt, enregistrement du SW (prod)
    │       ├── (auth)/               signin, signup, forgot-password, reset-password, verify-email, email-change
    │       ├── (pages)/              écrans connectés (garde d'authentification dans layout.tsx)
    │       │   ├── page.tsx          accueil
    │       │   ├── workouts/…        liste, création, détail, édition, ajout d'exercice, fin de séance
    │       │   ├── exercises/[exerciseId] détail d'exercice (écran d'entraînement)
    │       │   ├── exercises/[exerciseId]/edit modification d'exercice
    │       │   └── profile/…         profil, informations, mot de passe, contact, suppression
    │       └── offline/page.tsx      page hors ligne (précachée par le SW)
    ├── components/
    │   ├── ui/                       primitives (PageHeader, Section, Field, OptionCard, MenuItem, sheet, dialog…)
    │   ├── icons/                    SVG maison (Hand, DumbellCross)
    │   ├── auth/ home/ workouts/ exercises/   composants métier
    │   ├── history/                  écran Historique : onglets, courbe SVG, séries réalisées
    │   ├── landing/                  statut de vérification et QR code de la landing
    │   ├── BottomNavbar.tsx
    │   ├── InstallPrompt.tsx         feuille « Ajouter à l'écran d'accueil » (voir PWA.md)
    │   └── Loader.tsx
    ├── context/
    │   ├── AuthContext.tsx           utilisateur courant, login, logout, setUser
    │   ├── WorkoutSessionContext.tsx séance en cours et chrono (localStorage)
    │   ├── RestTimerContext.tsx      minuteur de repos global (localStorage)
    │   └── FeedbackContext.tsx       confirm(), alert(), prompt(), toast()
    ├── hooks/                        useAuth, useFeedback, useWorkoutSession, useWorkouts,
    │                                 useWorkout, useExercise, useCategories, useCheckedSets,
    │                                 useIsStandalone, useLastPerformance / useLastSession
    │                                 (historique : useSessionHistory.ts, useHistory.ts)
    ├── middleware.ts                 choix app (smartphone) / landing (ordinateur, tablette), voir plus bas
    ├── styles/                       Sass global (voir STYLEGUIDE.md)
    ├── types/                        types des réponses et payloads de l'API
    ├── utils/                        fonctions pures, testées
    └── __tests__/                    tests Vitest (même découpage que src/)
```

## Flux de données

```
service (fetch) → hook (état) → page (affichage) → composants
```

1. **Service** (`src/api/services/*.service.ts`) : fonctions asynchrones sans état. Elles appellent `apiFetchJson` et renvoient `data`, typé.
2. **Hook** (`src/hooks/use*.ts`) : expose `{ data, loading, error, refresh }`. `refresh(silent)` recharge sans repasser en chargement, après une mutation.
3. **Page** (`src/app/(app)/(pages)/…/page.tsx`, composant client) :
   - combine les hooks ;
   - déclenche les mutations via les services ;
   - affiche les retours via `useFeedback()` (toast, confirmation).
4. **Composants** : uniquement de la présentation. Ils reçoivent des props et des callbacks.

Les mutations fréquentes (poids et reps d'une série) sont **optimistes** :

- l'état local est modifié immédiatement ;
- la requête part après un debounce de 300 ms ;
- en cas d'erreur, l'ancienne valeur est restaurée et un toast s'affiche.

### État persistant côté client

| Clé `localStorage` | Contenu |
|---|---|
| `axtrack.active-session` | `{ workoutId, startedAt, … }` de la séance en cours |
| `axtrack.rest-timer` | `{ exerciseId, durationSeconds, endAt }` du repos en cours |
| `axtrack.checked.<exerciseId>` | ids des séries cochées |
| `axtrack.install-prompt.dismissed-at` | horodatage du dernier « Plus tard » de la feuille d'installation (conservé à la déconnexion) |

Aucun token n'est stocké côté client : la session repose uniquement sur le cookie httpOnly (voir [AUTH.md](AUTH.md)).

### Smartphone / ordinateur : middleware et landing

L'app ne s'utilise que sur smartphone. `src/middleware.ts` lit l'User-Agent (`userAgent()` de `next/server`) :

- `device.type === "mobile"` et pas un robot → requête inchangée (app) ;
- sinon (ordinateur, tablette, iPad qui s'annonce comme un Mac, UA inconnu, robot d'indexation) → `rewrite` vers `/landing`, même URL et même query string.

Les robots (`isBot`) reçoivent la landing même avec un UA smartphone : Google indexe en mobile-first, et l'app, rendue côté client derrière une connexion, n'a aucun contenu indexable.

Restent accessibles sur tous les appareils (liens ouverts depuis un email) : `/verify-email`, `/reset-password`, `/email-change`, `/offline`, `/legal`, `/landing`, `/robots.txt`, `/sitemap.xml`, ainsi que les fichiers statiques. La liste et la décision sont dans `shouldShowLanding()` (`src/utils/device.utils.ts`, testée).

Le contenu d'une même URL dépend donc de l'appareil. Le middleware pose `Vary: User-Agent`, mais Next le remplace sur les pages App Router. Il pose donc aussi `Cache-Control: private, no-cache`, que Next conserve : aucun cache partagé ne mélange les deux versions.

### Référencement (SEO)

- Pages indexables : `/` (landing) et `/legal/*`, listées dans `src/app/sitemap.ts`. Les constantes (URL, titre, description, chemins publics et interdits) sont dans `src/utils/seo.utils.ts`.
- `src/app/robots.ts` interdit l'exploration des pages d'authentification, des liens d'email, de `/offline` et de `/landing` (servie sur `/`, canonical `/`).
- `src/app/(app)/layout.tsx` pose `noindex, nofollow` sur toute l'app.
- `metadataBase` (layout racine), le sitemap et la ligne `Sitemap:` de robots.txt dérivent de `NEXT_PUBLIC_APP_URL`, figée au build. Sans elle, le sitemap est vide et les URL ne sont pas absolues.
- La landing embarque des données structurées schema.org (`WebApplication`, JSON-LD).

La landing est **structurellement** séparée de l'app : le layout racine ne contient que html/body/polices. `AppShell` (AuthProvider, service worker, BottomNavbar) et `.status-bar` ne sont montés que par `src/app/(app)/layout.tsx`. Ce choix ne dépend pas de `usePathname()`, qui renvoie l'URL d'origine en cas de rewrite. Sur la landing, `?verified=true` et `?error=…` (redirections de l'API après un lien de vérification) affichent un message.

## Conventions

- **TypeScript strict**, imports absolus `@/…`.
- **Types de l'API en snake_case**, comme les réponses (`day_of_week`, `drop_sets`, `updated_at`). Pas de couche de conversion.
- **Nommage** :
  - composants en `PascalCase.tsx` ;
  - hooks en `useXxx.ts` ;
  - services en `xxx.service.ts` ;
  - utilitaires en `xxx.utils.ts` ;
  - types en `xxx.types.ts`.
- **Logique métier dans `utils/`**, en fonctions pures testées, par exemple :
  - jours (`days.utils`) ;
  - poids (`format.utils`) ;
  - payload d'exercice (`exercise-form.utils`) ;
  - totaux et regroupement par `set_number` (`workout.utils`) ;
  - difficulté (`difficulty.utils`).
- **Styles** :
  - Sass global, sans CSS Modules ;
  - classes BEM : `bloc__element--modificateur` (ex. `bottom-nav__link--active`) ;
  - un partiel par composant ou page, importé dans `main.scss`.
- **Pas d'`alert()` ni de `confirm()` natifs** : utiliser `useFeedback()`.
- **Textes de l'interface en français.**

## Ajouter un écran

1. Créer `src/app/(app)/(pages)/ma-route/page.tsx` (`"use client"`). La garde d'authentification est héritée de `(pages)/layout.tsx`.
2. Si de nouvelles données sont nécessaires :
   - ajouter le type dans `src/types/` ;
   - ajouter la fonction dans le service du domaine ;
   - ajouter un hook `useXxx` si l'écran doit charger, gérer une erreur et rafraîchir.
3. Créer `src/styles/pages/_ma-route.scss` et l'ajouter dans `src/styles/main.scss`.
4. Si l'écran doit être plein écran, sans bottom navbar, ajouter son motif dans `isBottomNavHidden` (`src/components/BottomNavbar.tsx`) et dans son test.
5. Si c'est un nouvel onglet, l'ajouter aux liens de `BottomNavbar`.

# AxTrack — application (PWA)

AxTrack est une application de suivi de musculation : on crée des **séances**, on y ajoute des **exercices** (séries, drop sets, supersets, réglages machine), puis on suit son entraînement en direct (chrono, séries cochées) jusqu'au **récapitulatif de fin de séance**.

Ce dépôt contient le front, une **Progressive Web App Next.js** installable sur iPhone et Android. Il remplace l'ancienne application React Native/Expo. Le backend est le dépôt **AxTrackApi**, en v2 avec better-auth.

## Fonctionnalités

- **Compte** : inscription, connexion par cookie de session, vérification de l'email, mot de passe oublié et réinitialisation.
- **Accueil** : semaine en cours, avec les jours où une séance est prévue.
- **Séances** : liste, création, modification et suppression ; catégorie et jour de la semaine.
- **Exercices** : création en une seule requête (N sets → N séries), avec dégressif, jusqu'à 5 supersets, prise et réglages Poulie, Banc, Dossier, Thoracique et Assise.
- **Entraînement** :
  - édition du poids et des reps de chaque série (sauvegarde automatique, mise à jour optimiste) ;
  - ajout de série et suppression par swipe ;
  - séries cochées ;
  - chrono persistant, qui survit au rechargement.
- **Fin de séance** : durée, charge soulevée, volume, difficulté, enregistrement dans l'historique.
- **Profil** : données personnelles, changement de mot de passe, contact, déconnexion, suppression du compte.
- **PWA** : installable (feuille « Ajouter à l'écran d'accueil » adaptée au navigateur), plein écran, safe areas iOS, page hors ligne.
- **Landing** : sur ordinateur et tablette, une page de présentation avec un QR code remplace l'app (choix fait par le middleware selon l'User-Agent).

## Stack

| Domaine | Outil |
|---|---|
| Framework | Next.js 16 (App Router, `output: "standalone"`), React 19 |
| Langage | TypeScript strict (alias `@/*` → `src/*`) |
| Styles | Sass global (BEM), Inter (comme Fylt) pour le texte, MangoGrotesque (`src/fonts/`) pour les titres |
| Icônes | lucide-react, plus des SVG maison dans `src/components/icons/` |
| Données | `fetch` natif (`apiFetch` / `apiFetchJson`), cookies `credentials: "include"` |
| Tests | Vitest, Testing Library, jsdom |
| Déploiement | Docker (Node 22 standalone), Traefik, GitHub Actions sur tag |

## Structure

```
src/
├── api/          client HTTP (config/) et services par domaine (services/)
├── app/          routes App Router : landing, (app)/{(auth), (pages), offline, AppShell}, layout
├── components/   composants UI génériques (ui/) et métier (workouts/, exercises/…)
├── context/      AuthContext, WorkoutSessionContext (chrono), RestTimerContext (repos), FeedbackContext
├── hooks/        useAuth, useWorkouts, useExercise…
├── styles/       main.scss, variables, components/, pages/, shared/
├── types/        types de l'API (snake_case)
├── utils/        fonctions pures (jours, durée, poids, difficulté, totaux…)
└── __tests__/    tests Vitest
```

Le détail se trouve dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Prérequis

- Node.js 22 ou plus et npm.
- L'API AxTrack v2 qui tourne en local (dépôt `AxTrackApi`, branche `refonte/v2`), sur le port 4000 par défaut.

## Installation

```bash
npm install
cp .env.example .env.local
```

| Variable | Exemple | Rôle |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | URL de base de l'API, injectée au build |
| `NEXT_PUBLIC_APP_URL` (optionnelle) | `https://app.axtrack.fr` | URL publique de l'app, encodée dans le QR code de la landing au build. Sans elle, le QR code est généré dans le navigateur à partir de l'origine courante. |

> Ne commitez jamais de fichier `.env*` : seul `.env.example` est versionné.

## Scripts

| Commande | Description |
|---|---|
| `npm run dev` | Serveur de développement sur http://localhost:3000 |
| `npm run build` | Build de production (standalone) |
| `npm start` | Lance le build de production |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Tests Vitest (une passe) |
| `npm run test:watch` | Tests en mode watch |
| `node scripts/generate-icons.mjs` | Régénère les icônes PWA |

## Lancer avec l'API locale

```bash
# 1. API (dans le dépôt AxTrackApi)
docker compose up -d db
npm run dev                 # → http://localhost:4000

# 2. Front (dans ce dépôt)
npm run dev                 # → http://localhost:3000
```

L'origine `http://localhost:3000` doit figurer dans la variable `CORS_ORIGINS` de l'API. En local, mettre `REQUIRE_EMAIL_VERIFICATION=false` côté API évite de devoir valider l'email.

## Tests

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Les tests couvrent :

- le client API (`buildApiError`, gestion des 401) ;
- les utilitaires (jours, durée, parsing du poids, totaux, difficulté, regroupement des séries) ;
- la génération du payload de création d'exercice ;
- les hooks utilisés hors de leur provider ;
- la visibilité de la barre de navigation ;
- le choix app / landing selon l'appareil, la détection du navigateur pour l'installation, l'URL du QR code.

## Installer la PWA

- **iPhone (Safari)** : bouton **Partager**, puis **Sur l'écran d'accueil**.
- **Android (Chrome)** : menu **⋮**, puis **Installer l'application**.

Sur smartphone, une feuille d'instructions s'ouvre automatiquement (une fois tous les 14 jours au plus), et reste accessible depuis **Profil → Installer l'application**. Voir [docs/PWA.md](docs/PWA.md#installation--ajouter-à-lécran-daccueil-).

Sur ordinateur, l'app affiche la landing. Pour tester l'app en local, activer la barre d'outils mobile des DevTools de Chrome (elle change l'User-Agent) puis recharger la page. `/landing` est accessible directement sur tous les appareils.

L'application s'ouvre alors en plein écran, sans barre d'adresse. Le service worker n'est enregistré qu'en production (`npm run build && npm start` ou Docker).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Authentification](docs/AUTH.md)
- [Utilisation de l'API](docs/API.md)
- [PWA](docs/PWA.md)
- [Guide de style](docs/STYLEGUIDE.md)
- [Déploiement](docs/DEPLOYMENT.md)

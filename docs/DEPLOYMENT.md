# Déploiement

Le front est livré sous forme d'**image Docker Next.js standalone**, derrière **Traefik**. Il est déployé automatiquement par **GitHub Actions** à chaque tag `v*`, sur un runner auto-hébergé.

## Image Docker (`Dockerfile`)

Le build se fait en trois étapes, sur `node:22-bookworm-slim` :

1. **deps** : `npm ci`.
2. **builder** : `npm run build`. Les arguments de build `NEXT_PUBLIC_API_URL` et `NEXT_PUBLIC_APP_URL` (URL du QR code de la landing, de `metadataBase`, du sitemap et de robots.txt ; optionnelle mais nécessaire au référencement) sont **figés dans le bundle**. Il faut donc reconstruire l'image si l'URL de l'API change.
3. **runner** :
   - copie de `.next/standalone`, `.next/static` et `public` ;
   - exécution en utilisateur `node`, non root, sur le port 3000 ;
   - `HEALTHCHECK` par `wget` sur `/`.

`.dockerignore` exclut `node_modules`, `.next`, `.git`, les tests et les `.env*`.

Build et lancement à la main :

```bash
docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t axtrack-frontend .
docker run --rm -p 3000:3000 axtrack-frontend
```

## docker-compose / Traefik

`docker-compose.yml` définit le service `frontend` (conteneur `axtrack-frontend`) :

- réseau externe `traefik-network` ;
- routeur `axtrack-front` : `Host(${APP_DOMAIN})`, entrypoint `websecure`, TLS Let's Encrypt ;
- middlewares `secure-headers@file` et `web-ratelimit@file`, qui doivent exister dans la configuration dynamique de Traefik ;
- durcissement :
  - `read_only` ;
  - `tmpfs /tmp` ;
  - `cap_drop: ALL` ;
  - `no-new-privileges` ;
  - limites de mémoire, CPU et nombre de processus.

### Variables (`.env` sur le serveur, jamais commité)

| Variable | Exemple | Rôle |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.axtrack.fr` | URL publique de l'API, passée en argument de build |
| `APP_DOMAIN` | `app.axtrack.fr` | Domaine servi par Traefik. Également passé au build sous la forme `NEXT_PUBLIC_APP_URL=https://${APP_DOMAIN}` (QR code de la landing) |

Côté API, il faut ajouter `https://${APP_DOMAIN}` à `CORS_ORIGINS` et servir l'API en HTTPS, avec des cookies `Secure`. Voir [AUTH.md](AUTH.md).

## Workflow GitHub (`.github/workflows/deploy.yml`)

Déclencheur : `push` d'un tag `v*`. Runner : `[self-hosted, axtrack, prod]`.

| Variable | Valeur |
|---|---|
| `DEPLOY_DIR` | `/home/mariusyvt/apps/axtrack/axtrack-app` |
| `COMPOSE_PROJECT_NAME` | `axtrack-app` |
| `CONTAINER_NAME` | `axtrack-frontend` |

Étapes :

1. `git fetch --tags`, puis checkout du tag poussé dans `DEPLOY_DIR`.
2. `docker compose up -d --build --remove-orphans`.
3. Attente du statut `healthy` : 30 essais espacés de 2 s. En cas d'échec, les logs sont affichés et le job échoue.
4. `docker image prune -f`.

### Mettre en production

```bash
git tag v2.0.0
git push origin v2.0.0
```

Prérequis sur le serveur :

- le dépôt est cloné dans `DEPLOY_DIR`, avec son `.env` ;
- Traefik tourne sur le réseau `traefik-network` ;
- le runner GitHub est enregistré avec les labels `axtrack` et `prod`.

### Après un déploiement

Si la stratégie du service worker ou la liste des assets précachés change, incrémentez `CACHE_NAME` dans `public/sw.js` (voir [PWA.md](PWA.md)). Les clients récupèrent ainsi un cache propre.

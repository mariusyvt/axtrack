// Service worker AxTrack — l'app reste utilisable sans réseau, sans rien afficher de différent.
// Incrémenter CACHE_NAME à chaque changement de stratégie / d'assets précachés :
// l'activation supprime alors les anciens caches.
const CACHE_NAME = "axtrack-v7";
// Fichiers JS/CSS de Next (hash dans le nom) : gardés d'une version à l'autre, pour qu'une page
// restée en cache (ancienne version) démarre encore hors ligne après un déploiement.
const STATIC_CACHE = "axtrack-static";
const MAX_STATIC_ENTRIES = 600;
const OFFLINE_URL = "/offline";
const STATIC_ASSETS = ["/offline", "/manifest.json", "/icons/axtrack-192x192.png", "/images/DumbellCross.webp"];
// Réseau trop lent (salle de sport) : on sert la copie en cache plutôt que de faire attendre.
const NETWORK_TIMEOUT_MS = 4000;
// Pages fixes de l'app, téléchargées à l'avance : disponibles hors ligne même jamais ouvertes.
// Les pages avec un identifiant (/workouts/7…) sont mises en cache quand Next les précharge ou les ouvre,
// ou quand l'app les demande (message "warm-pages", séances de tous les splits).
const APP_PAGES = [
  "/",
  "/workouts",
  "/workouts/new",
  "/history",
  "/history/session",
  "/profile",
  "/profile/account",
  "/profile/informations",
  "/profile/email",
  "/profile/password",
  "/profile/delete",
  "/profile/contact",
  "/profile/cgu",
  "/profile/mentions-legales",
];
// Rafraîchies au plus une fois par jour (nouvelle version déployée sans changement de ce fichier).
const PRECACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const PRECACHE_STAMP = "/__precache-stamp";

// Best effort : une page en échec n'empêche pas l'installation.
const precachePages = async () => {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(
    APP_PAGES.map(async (page) => {
      const response = await fetch(page, { credentials: "same-origin", headers: { Accept: "text/html" } });
      if (!response.ok || response.redirected) return;
      await cache.put(page, response.clone());
      await cacheAssetsOf(response);
    })
  );
  await cache.put(PRECACHE_STAMP, new Response(String(Date.now())));
};

let precacheChecked = false;
const refreshPrecacheIfStale = async () => {
  if (precacheChecked) return;
  precacheChecked = true;
  const stamp = await match(PRECACHE_STAMP);
  const last = stamp ? Number(await stamp.text()) : 0;
  if (Date.now() - last > PRECACHE_MAX_AGE_MS) await precachePages();
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => precachePages().catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== STATIC_CACHE).map((k) => caches.delete(k)))
      )
      .then(pruneStatic)
      .catch(() => {})
  );
  self.clients.claim();
});

// Seules les requêtes GET de la même origine sont mises en cache :
// jamais l'API (autre origine, données privées), jamais les mutations.
const isCacheableRequest = (request) => {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith("/api")) return false;
  return true;
};

const isRscRequest = (request) => request.headers.get("RSC") === "1";

const match = (key) => caches.match(key, { ignoreVary: true });

const isHtml = (response) => (response.headers.get("Content-Type") ?? "").includes("text/html");

const store = (key, response) => {
  if (!response.ok || response.type !== "basic" || response.redirected) return;
  const clone = response.clone();
  caches.open(CACHE_NAME).then((cache) => cache.put(key, clone)).catch(() => {});
  if (isHtml(response)) cacheAssetsOf(response.clone()).catch(() => {});
};

const storeStatic = async (key, response) => {
  if (!response.ok || response.type !== "basic") return;
  const cache = await caches.open(STATIC_CACHE);
  await cache.put(key, response);
};

// Fichiers JS/CSS chargés par une page : téléchargés tout de suite (pas seulement à la première utilisation),
// sinon une page en cache resterait blanche hors ligne si l'un d'eux manque.
const ASSET_RE = /\/_next\/static\/[^"'\s)\\]+\.(?:js|css)/g;
const cacheAssetsOf = async (response) => {
  if (!isHtml(response)) return;
  const html = await response.text();
  const urls = [...new Set(html.match(ASSET_RE) ?? [])];
  const cache = await caches.open(STATIC_CACHE);
  for (const path of urls) {
    const url = new URL(path, self.location.origin).toString();
    if (await cache.match(url)) continue;
    try {
      await storeStatic(url, await fetch(url, { credentials: "same-origin" }));
    } catch {
      // réessayé au prochain enregistrement de la page
    }
  }
};

// Les plus anciens fichiers partent quand il y en a trop (versions déployées depuis longtemps).
const pruneStatic = async () => {
  const cache = await caches.open(STATIC_CACHE);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES)).map((k) => cache.delete(k)));
};

// Fichiers versionnés de Next (hash dans le nom) : jamais modifiés, le cache suffit.
const cacheFirst = async (request) => {
  const cached = await match(request);
  if (cached) return cached;
  const response = await fetch(request);
  storeStatic(request, response.clone()).catch(() => {});
  return response;
};

// Page complète d'une URL naviguée ou préchargée par Next : mise en cache une fois,
// pour qu'un rechargement ou une réouverture hors ligne fonctionne.
const warmHtml = async (request) => {
  const url = new URL(request.url);
  url.searchParams.delete("_rsc");
  await warmPage(url.toString());
};

const warmPage = async (pageUrl) => {
  if (await match(pageUrl)) return;
  try {
    store(pageUrl, await fetch(pageUrl, { credentials: "same-origin", headers: { Accept: "text/html" } }));
  } catch {
    // réessayé à la prochaine navigation
  }
};

// Payload RSC : dépend de la page d'origine, jamais servi depuis le cache (sinon Next boucle).
// Sans réseau, l'erreur fait recharger la page complète par Next, servie depuis le cache.
const rsc = async (request) => {
  const response = await fetch(request);
  if (response.ok) warmHtml(request);
  return response;
};

// Page sans copie exacte (filtres, identifiant en paramètre) : même page, paramètres lus côté client.
const matchPage = async (request) =>
  (await match(request)) ??
  (request.mode === "navigate" ? caches.match(request, { ignoreSearch: true, ignoreVary: true }) : undefined);

const networkFirst = async (request) => {
  const cached = await matchPage(request);
  if (cached && self.navigator.onLine === false) return cached;

  const network = fetch(request).then((response) => {
    store(request, response);
    if (request.mode === "navigate" && response.ok) refreshPrecacheIfStale().catch(() => {});
    return response;
  });
  network.catch(() => {});

  try {
    if (!cached) return await network;
    return await Promise.race([
      network,
      new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS)),
    ]);
  } catch {
    if (cached) return cached;
    if (request.mode === "navigate") {
      const offline = await match(OFFLINE_URL);
      if (offline) return offline;
    }
    return Response.error();
  }
};

// Pages demandées par l'app : une à la fois, pour ne pas saturer le réseau.
self.addEventListener("message", (event) => {
  const { data } = event;
  if (data?.type !== "warm-pages" || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter((u) => typeof u === "string" && u.startsWith("/") && !u.startsWith("//"));
  event.waitUntil(
    (async () => {
      for (const u of urls) await warmPage(new URL(u, self.location.origin).toString());
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (!isCacheableRequest(request)) return;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/_next/static/")) event.respondWith(cacheFirst(request));
  else if (isRscRequest(request)) event.respondWith(rsc(request).catch(() => Response.error()));
  else event.respondWith(networkFirst(request));
});

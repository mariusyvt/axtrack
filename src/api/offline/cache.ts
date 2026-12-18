import { STORAGE_KEYS } from "@/utils/constants";

/**
 * Cache hors ligne des réponses GET de l'API (localStorage), cloisonné par utilisateur.
 * Chaque entrée est une clé `axtrack.cache.<userId>:<endpoint>` ; un index (dernier accès)
 * permet d'évincer les plus anciennes au-delà de `MAX_ENTRIES`.
 */

const MAX_ENTRIES = 200;

const hasStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";

/** Utilisateur dont on lit / écrit le cache : persisté pour retrouver ses données au démarrage hors ligne. */
export const getOfflineUser = (): string | null =>
    hasStorage() ? window.localStorage.getItem(STORAGE_KEYS.offlineUser) : null;

export const setOfflineUser = (userId: string | null) => {
    if (!hasStorage()) return;
    if (userId) window.localStorage.setItem(STORAGE_KEYS.offlineUser, userId);
    else window.localStorage.removeItem(STORAGE_KEYS.offlineUser);
};

const prefix = (userId: string) => `${STORAGE_KEYS.cachePrefix}${userId}:`;
const indexKey = (userId: string) => `${STORAGE_KEYS.cacheIndexPrefix}${userId}`;

type CacheIndex = Record<string, number>;

const readIndex = (userId: string): CacheIndex => {
    try {
        return JSON.parse(window.localStorage.getItem(indexKey(userId)) ?? "{}") as CacheIndex;
    } catch {
        return {};
    }
};

const writeIndex = (userId: string, index: CacheIndex) => {
    try {
        window.localStorage.setItem(indexKey(userId), JSON.stringify(index));
    } catch {
        // best effort
    }
};

/** Endpoints mis en cache : données de l'utilisateur utiles pendant une séance et pour l'historique récent. */
const CACHEABLE = [
    /^\/users\/me$/,
    /^\/workouts/,
    /^\/splits/,
    /^\/exercises/,
    /^\/sessions/,
    /^\/library/,
    /^\/exercise-categories/,
];

export const isCacheable = (endpoint: string) => CACHEABLE.some((re) => re.test(endpoint));

export const readCache = <T>(endpoint: string): T | undefined => {
    const userId = getOfflineUser();
    if (!userId || !hasStorage()) return undefined;
    try {
        const raw = window.localStorage.getItem(prefix(userId) + endpoint);
        return raw === null ? undefined : (JSON.parse(raw) as T);
    } catch {
        return undefined;
    }
};

const evictOldest = (userId: string, index: CacheIndex, count: number) => {
    const oldest = Object.entries(index)
        .sort((a, b) => a[1] - b[1])
        .slice(0, count);
    for (const [endpoint] of oldest) {
        window.localStorage.removeItem(prefix(userId) + endpoint);
        delete index[endpoint];
    }
};

export const writeCache = (endpoint: string, data: unknown) => {
    const userId = getOfflineUser();
    if (!userId || !hasStorage()) return;
    const index = readIndex(userId);
    index[endpoint] = Date.now();
    const overflow = Object.keys(index).length - MAX_ENTRIES;
    if (overflow > 0) evictOldest(userId, index, overflow);
    const raw = JSON.stringify(data);
    try {
        window.localStorage.setItem(prefix(userId) + endpoint, raw);
    } catch {
        // Quota atteint : on libère le quart le plus ancien et on réessaie une fois.
        evictOldest(userId, index, Math.ceil(Object.keys(index).length / 4));
        try {
            window.localStorage.setItem(prefix(userId) + endpoint, raw);
        } catch {
            delete index[endpoint];
        }
    }
    writeIndex(userId, index);
};

const WORKOUT_RE = /^\/workouts\/\d+$/;

/**
 * `GET /workouts/:id` contient le détail complet de chaque exercice : on en déduit `GET /exercises/:id`,
 * pour qu'un exercice jamais ouvert en ligne soit quand même disponible hors ligne.
 */
export const cacheResponse = (endpoint: string, body: unknown) => {
    writeCache(endpoint, body);
    if (!WORKOUT_RE.test(endpoint)) return;
    const exercises = (body as { data?: { exercises?: { id: number }[] } } | null)?.data?.exercises;
    if (!Array.isArray(exercises)) return;
    const { status, message } = body as { status: string; message: string };
    for (const exercise of exercises) writeCache(`/exercises/${exercise.id}`, { status, message, data: exercise });
};

/** Endpoints présents dans le cache de l'utilisateur et vérifiant `match`. */
export const cachedEndpoints = (match: (endpoint: string) => boolean): string[] => {
    const userId = getOfflineUser();
    if (!userId || !hasStorage()) return [];
    return Object.keys(readIndex(userId)).filter(match);
};

export const removeCache = (endpoint: string) => {
    const userId = getOfflineUser();
    if (!userId || !hasStorage()) return;
    window.localStorage.removeItem(prefix(userId) + endpoint);
    const index = readIndex(userId);
    delete index[endpoint];
    writeIndex(userId, index);
};

/** Réécrit les entrées en cache dont l'endpoint vérifie `match` (modification faite hors ligne). */
export const updateCachedEntries = (
    match: (endpoint: string) => boolean,
    update: (data: unknown, endpoint: string) => unknown,
) => {
    const userId = getOfflineUser();
    if (!userId || !hasStorage()) return;
    for (const endpoint of Object.keys(readIndex(userId))) {
        if (!match(endpoint)) continue;
        const data = readCache<unknown>(endpoint);
        if (data === undefined) continue;
        const next = update(data, endpoint);
        if (next !== data) writeCache(endpoint, next);
    }
};

/** Supprime tout le cache de l'utilisateur (déconnexion). */
export const clearCache = (userId: string | null = getOfflineUser()) => {
    if (!userId || !hasStorage()) return;
    const p = prefix(userId);
    Object.keys(window.localStorage)
        .filter((k) => k.startsWith(p))
        .forEach((k) => window.localStorage.removeItem(k));
    window.localStorage.removeItem(indexKey(userId));
};

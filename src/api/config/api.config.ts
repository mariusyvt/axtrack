import { ApiError, FieldError } from "@/types/api.types";
import { cacheResponse, isCacheable, readCache, removeCache } from "@/api/offline/cache";
import { applyPending } from "@/api/offline/queue";
import { deriveHistory, isHistoryEndpoint } from "@/api/offline/history";

export const API_CONFIG = {
    baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
};

export const apiUrl = (endpoint: string) => {
    const base = (API_CONFIG.baseUrl || "").replace(/\/$/, "");
    return `${base}${endpoint}`;
};

/** Lit le corps d'erreur `{ status, message, errors[], requestId }` de l'API et lève une `ApiError`. */
export const buildApiError = async (response: Response): Promise<never> => {
    const data = await response.json().catch(() => ({}));
    const message = Array.isArray(data.errors) && data.errors.length > 0
        ? data.errors.map((e: FieldError) => e.message).join("\n")
        : data.message || data.error || `Erreur ${response.status}`;

    const error = new Error(message) as ApiError;
    error.status = response.status;
    if (Array.isArray(data.errors)) error.errors = data.errors;
    if (data.requestId) error.requestId = data.requestId;
    throw error;
};

/** Message d'erreur du champ `field` renvoyé par l'API (validation Zod). */
export const getFieldError = (error: unknown, field: string): string | undefined =>
    (error as ApiError | undefined)?.errors?.find((e) => e.field === field)?.message;

export const getErrorMessage = (error: unknown, fallback = "Une erreur est survenue. Veuillez réessayer.") =>
    error instanceof Error && error.message ? error.message : fallback;

// Un 401 sur ces routes signifie « identifiants invalides », pas « session expirée ».
const UNAUTHORIZED_IGNORED = ["/auth/"];

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Enregistré par l'AuthContext : appelé sur tout 401 (session expirée ou révoquée). */
export const setUnauthorizedHandler = (handler: UnauthorizedHandler | null) => {
    unauthorizedHandler = handler;
};

interface ApiFetchOptions extends Omit<RequestInit, "body"> {
    json?: unknown;
    body?: BodyInit | null;
    /** Ne pas déclencher la déconnexion globale sur 401 (ex. vérification initiale de session). */
    skipUnauthorizedHandler?: boolean;
}

export const apiFetch = async (endpoint: string, options: ApiFetchOptions = {}): Promise<Response> => {
    const { json, headers, body, skipUnauthorizedHandler, ...rest } = options;

    const finalHeaders: Record<string, string> = { ...(headers as Record<string, string> | undefined) };
    let finalBody = body;

    if (json !== undefined) {
        finalHeaders["Content-Type"] = "application/json";
        finalBody = JSON.stringify(json);
    }

    const response = await fetch(apiUrl(endpoint), {
        credentials: "include",
        ...rest,
        headers: finalHeaders,
        body: finalBody,
    });

    if (
        response.status === 401 &&
        !skipUnauthorizedHandler &&
        !UNAUTHORIZED_IGNORED.some((prefix) => endpoint.startsWith(prefix))
    ) {
        unauthorizedHandler?.();
    }

    if (!response.ok) await buildApiError(response);
    return response;
};

/** Délai au-delà duquel on sert la copie en cache plutôt que d'attendre un réseau trop lent. */
const CACHED_GET_TIMEOUT_MS = 6000;

/** Erreur réseau (pas de réponse de l'API) : hors ligne, DNS, délai dépassé… */
export const isNetworkError = (error: unknown) =>
    error instanceof Error &&
    (error as ApiError).status === undefined &&
    (error.name === "TypeError" || error.name === "AbortError");

/**
 * GET mis en cache : le réseau d'abord, la dernière réponse connue sinon (hors ligne ou réseau trop lent).
 * Les modifications encore en file d'attente sont réappliquées sur la réponse du serveur.
 */
const cachedGetJson = async <T>(endpoint: string, options: ApiFetchOptions): Promise<T> => {
    const history = isHistoryEndpoint(endpoint);
    const cached = readCache<T>(endpoint);
    // Historique : recalculé à partir de toutes les séances en cache, plus celles en attente d'envoi.
    const fallback = (): T | undefined => {
        if (!history) return cached;
        const derived = deriveHistory(endpoint);
        return derived === undefined ? undefined : (applyPending(endpoint, derived) as T);
    };
    const hasFallback = history || cached !== undefined;
    if (hasFallback && typeof navigator !== "undefined" && navigator.onLine === false) {
        const offline = fallback();
        if (offline !== undefined) return offline;
    }

    const controller = hasFallback && !options.signal ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), CACHED_GET_TIMEOUT_MS) : null;
    try {
        const response = await apiFetch(endpoint, { ...options, signal: controller?.signal ?? options.signal });
        const raw = await response.json();
        const data = applyPending(endpoint, raw) as T;
        // Historique : réponse brute du serveur, les séances en attente sont réappliquées à chaque lecture.
        cacheResponse(endpoint, history ? raw : data);
        return data;
    } catch (error) {
        if (hasFallback && isNetworkError(error)) {
            const offline = fallback();
            if (offline !== undefined) return offline;
        }
        if ((error as ApiError).status === 404) removeCache(endpoint);
        throw error;
    } finally {
        if (timer) clearTimeout(timer);
    }
};

export const apiFetchJson = async <T = unknown>(endpoint: string, options: ApiFetchOptions = {}): Promise<T> => {
    if ((options.method ?? "GET").toUpperCase() === "GET" && isCacheable(endpoint)) {
        return cachedGetJson<T>(endpoint, options);
    }
    const response = await apiFetch(endpoint, options);
    return response.json();
};

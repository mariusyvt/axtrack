import { apiFetch, isNetworkError } from "@/api/config/api.config";
import { ApiError, ApiResponse } from "@/types/api.types";
import {
    discardOp,
    enqueue,
    hasUnresolvedId,
    OutboxOp,
    readOutbox,
    rememberId,
    remapSetId,
    removeOp,
    toRequest,
} from "@/api/offline/queue";

/**
 * Envoi en arrière-plan de la file d'attente : dans l'ordre, une opération à la fois.
 * Réseau absent / lent, 5xx, 401, 408, 429 : on s'arrête et on réessaie plus tard.
 * Autre 4xx : l'API refuse définitivement l'opération, on l'abandonne, l'affichage revient
 * aux données du serveur (`discardOp` puis rechargement des écrans abonnés) et on prévient.
 */

const SEND_TIMEOUT_MS = 15000;
const MIN_RETRY_MS = 15000;
const MAX_RETRY_MS = 120000;

type DroppedListener = (op: OutboxOp, error: ApiError) => void;
const droppedListeners = new Set<DroppedListener>();

/** Notifié quand une modification est refusée par l'API (ex. ressource supprimée entre-temps), cache déjà rétabli. */
export const onOpDropped = (listener: DroppedListener) => {
    droppedListeners.add(listener);
    return () => {
        droppedListeners.delete(listener);
    };
};

const isRetryable = (error: unknown) => {
    if (isNetworkError(error)) return true;
    const status = (error as ApiError).status;
    return status === undefined || status >= 500 || status === 401 || status === 408 || status === 429;
};

let flushing: Promise<boolean> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = MIN_RETRY_MS;
let running = false;

const scheduleRetry = () => {
    if (!running || retryTimer) return;
    retryTimer = setTimeout(() => {
        retryTimer = null;
        void flushOutbox();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
};

/** Corps de la réponse pour un POST (identifiant de la série créée), `null` sinon. */
const send = async (op: OutboxOp): Promise<unknown> => {
    const { endpoint, method, json } = toRequest(op);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
    try {
        const response = await apiFetch(endpoint, { method, json, signal: controller.signal });
        return method === "POST" ? await response.json().catch(() => null) : null;
    } finally {
        clearTimeout(timer);
    }
};

/** Série créée : elle prend son identifiant définitif ; supprimée entre-temps, on la supprime aussi côté API. */
const onSetCreated = (op: Extract<OutboxOp, { type: "add-set" }>, body: unknown, stillQueued: boolean) => {
    const realId = (body as ApiResponse<{ id: number }> | null)?.data?.id;
    if (typeof realId !== "number") return;
    remapSetId(op.exerciseId, op.tempId, realId);
    if (!stillQueued) enqueue({ type: "delete-set", exerciseId: op.exerciseId, kind: op.kind, setId: realId });
};

/** Séance enregistrée : son identifiant définitif est retenu ; supprimée entre-temps, on la supprime aussi côté API. */
const onSessionCreated = (op: Extract<OutboxOp, { type: "create-session" }>, body: unknown, stillQueued: boolean) => {
    const realId = (body as ApiResponse<{ id: number }> | null)?.data?.id;
    if (typeof realId !== "number" || typeof op.tempId !== "number") return;
    rememberId(op.tempId, realId);
    if (!stillQueued) enqueue({ type: "delete-session", sessionId: realId });
};

const run = async (): Promise<boolean> => {
    for (;;) {
        const op = readOutbox()[0];
        if (!op) {
            retryDelay = MIN_RETRY_MS;
            return true;
        }
        if (hasUnresolvedId(op)) {
            removeOp(op.id);
            continue;
        }
        try {
            const body = await send(op);
            const stillQueued = removeOp(op.id, op);
            if (op.type === "add-set") onSetCreated(op, body, stillQueued);
            if (op.type === "create-session") onSessionCreated(op, body, stillQueued);
        } catch (error) {
            // Suppression renvoyée après une coupure : la série / séance n'existe déjà plus.
            if ((op.type === "delete-set" || op.type === "delete-session") && (error as ApiError).status === 404) {
                removeOp(op.id);
                continue;
            }
            if (isRetryable(error)) {
                scheduleRetry();
                return false;
            }
            removeOp(op.id);
            discardOp(op);
            droppedListeners.forEach((listener) => listener(op, error as ApiError));
        }
    }
};

/** Envoie toute la file ; `true` si elle est vide à la fin. Un seul envoi à la fois. */
export const flushOutbox = (): Promise<boolean> => {
    if (!flushing) {
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
        flushing = run().finally(() => {
            flushing = null;
        });
    }
    return flushing;
};

/** Enregistre une modification (écran et cache à jour tout de suite) puis tente l'envoi. */
export const queueWrite = (op: Parameters<typeof enqueue>[0]) => {
    const queued = enqueue(op);
    // Aucun utilisateur connu (cas limite) : envoi direct, sans file d'attente.
    if (!queued) void send({ ...op, id: "" } as OutboxOp).catch(() => {});
    else void flushOutbox();
    return queued;
};

/** Démarre la synchronisation (retour réseau, retour sur l'app, au lancement). Renvoie la fonction d'arrêt. */
export const startOfflineSync = () => {
    running = true;
    const flush = () => void flushOutbox();
    const onVisible = () => {
        if (document.visibilityState === "visible") flush();
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onVisible);
    flush();
    return () => {
        running = false;
        window.removeEventListener("online", flush);
        document.removeEventListener("visibilitychange", onVisible);
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
    };
};

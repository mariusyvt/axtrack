/**
 * Après un déploiement, une app restée ouverte peut demander un fichier JS de l'ancienne version, supprimé du serveur.
 * En ligne : on recharge la page une fois pour passer à la nouvelle version (au plus une fois par minute).
 */

const RELOAD_KEY = "axtrack:chunk-reload";
const MIN_INTERVAL_MS = 60 * 1000;
const CHUNK_ERROR_RE =
    /ChunkLoadError|Loading chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i;

export const isChunkLoadError = (error: unknown) => {
    if (!error) return false;
    const { name, message } = error as { name?: string; message?: string };
    return CHUNK_ERROR_RE.test(`${name ?? ""} ${message ?? String(error)}`);
};

const isNextScript = (target: EventTarget | null) =>
    target instanceof HTMLScriptElement && target.src.includes("/_next/static/");

export const reloadForNewVersion = () => {
    if (navigator.onLine === false) return false;
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < MIN_INTERVAL_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    window.location.reload();
    return true;
};

/** Surveille les fichiers JS introuvables. Renvoie la fonction d'arrêt. */
export const watchStaleChunks = () => {
    const onError = (event: Event) => {
        if (isNextScript(event.target) || isChunkLoadError((event as ErrorEvent).error)) reloadForNewVersion();
    };
    const onRejection = (event: PromiseRejectionEvent) => {
        if (isChunkLoadError(event.reason)) reloadForNewVersion();
    };
    window.addEventListener("error", onError, true);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
        window.removeEventListener("error", onError, true);
        window.removeEventListener("unhandledrejection", onRejection);
    };
};

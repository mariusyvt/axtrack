import { getSplits } from "@/api/services/split.service";
import { getWorkout, getWorkouts } from "@/api/services/workout.service";
import { getPerformedExercises, getSessions } from "@/api/services/session.service";

/**
 * En ligne, en arrière-plan : télécharge les séances de chaque split (et leur détail, donc les exercices)
 * pour qu'elles restent disponibles hors ligne, y compris après un changement de split.
 * Et les dernières séances réalisées : tout l'historique hors ligne en est recalculé (`history.ts`).
 */

/** Mêmes pages que l'historique (`useSessionsHistory`), donc les mêmes entrées de cache. */
const HISTORY_PAGE_SIZE = 20;
const HISTORY_MAX_SESSIONS = 100;

const MIN_INTERVAL_MS = 30 * 60 * 1000;
let lastRun = 0;
let running = false;

/** Le service worker met ces pages en cache (celles déjà en cache sont ignorées). */
const warmPages = async (urls: string[]) => {
    if (!urls.length || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    registration?.active?.postMessage({ type: "warm-pages", urls });
};

const warmHistory = async () => {
    await getPerformedExercises().catch(() => undefined);
    for (let offset = 0; offset < HISTORY_MAX_SESSIONS; offset += HISTORY_PAGE_SIZE) {
        const page = (await getSessions({ limit: HISTORY_PAGE_SIZE, offset })).data;
        if (offset + page.items.length >= page.total || page.items.length < HISTORY_PAGE_SIZE) break;
    }
};

export const warmOfflineCache = async () => {
    if (running || Date.now() - lastRun < MIN_INTERVAL_MS) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    running = true;
    lastRun = Date.now();
    try {
        const pages: string[] = [];
        const splits = (await getSplits()).data ?? [];
        for (const split of splits) {
            const workouts = (await getWorkouts(split.id)).data ?? [];
            for (const workout of workouts) {
                pages.push(`/workouts/${workout.id}`, `/workouts/${workout.id}/finish`);
                const detail = await getWorkout(workout.id).catch(() => undefined);
                for (const exercise of detail?.data?.exercises ?? []) pages.push(`/exercises/${exercise.id}`);
            }
        }
        await warmPages(pages);
        await warmHistory();
    } catch {
        lastRun = 0; // réessayé au prochain retour sur l'app
    } finally {
        running = false;
    }
};

/** Tests et déconnexion : le prochain lancement refait le préchargement. */
export const resetOfflineWarmup = () => {
    lastRun = 0;
};

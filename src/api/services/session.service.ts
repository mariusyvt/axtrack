import { apiFetchJson } from "@/api/config/api.config";
import { ApiResponse } from "@/types/api.types";
import { findPendingSession, resolveTempId } from "@/api/offline/queue";
import { queueWrite } from "@/api/offline/sync";
import { PerformedExercise, SessionList, SessionQuery, WorkoutSessionRecord } from "@/types/session.types";

/** Historique des séances réalisées, plus récentes en premier. */
export const getSessions = async (query: SessionQuery = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined) params.set(key, String(value));
    const qs = params.toString();
    return apiFetchJson<ApiResponse<SessionList>>(`/sessions${qs ? `?${qs}` : ""}`, { method: "GET" });
};

/** Détail d'une séance ; identifiant négatif = séance validée hors ligne, pas encore enregistrée. */
export const getSession = async (id: number): Promise<ApiResponse<WorkoutSessionRecord>> => {
    const resolved = resolveTempId(id);
    if (resolved < 0) {
        const pending = findPendingSession(resolved);
        if (!pending) throw new Error("Séance introuvable.");
        return { status: "success", message: "", data: pending };
    }
    return apiFetchJson<ApiResponse<WorkoutSessionRecord>>(`/sessions/${resolved}`, { method: "GET" });
};

/** Supprimée localement tout de suite, envoyée à l'API dès que possible. */
export const deleteSession = (id: number) => queueWrite({ type: "delete-session", sessionId: id });

/** Exercices présents dans l'historique, dernier réalisé en premier. */
export const getPerformedExercises = async () =>
    apiFetchJson<ApiResponse<PerformedExercise[]>>("/sessions/exercises", { method: "GET" });

import { apiFetchJson } from "@/api/config/api.config";
import { ApiResponse } from "@/types/api.types";
import { PerformedExercise, SessionList, SessionQuery, WorkoutSessionRecord } from "@/types/session.types";

/** Historique des séances réalisées, plus récentes en premier. */
export const getSessions = async (query: SessionQuery = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined) params.set(key, String(value));
    const qs = params.toString();
    return apiFetchJson<ApiResponse<SessionList>>(`/sessions${qs ? `?${qs}` : ""}`, { method: "GET" });
};

export const getSession = async (id: number) =>
    apiFetchJson<ApiResponse<WorkoutSessionRecord>>(`/sessions/${id}`, { method: "GET" });

export const deleteSession = async (id: number) => apiFetchJson<ApiResponse<{ id: number }>>(`/sessions/${id}`, { method: "DELETE" });

/** Exercices présents dans l'historique, dernier réalisé en premier. */
export const getPerformedExercises = async () =>
    apiFetchJson<ApiResponse<PerformedExercise[]>>("/sessions/exercises", { method: "GET" });

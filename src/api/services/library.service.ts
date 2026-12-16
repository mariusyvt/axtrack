import { apiFetchJson } from "@/api/config/api.config";
import { ApiResponse } from "@/types/api.types";
import { ExerciseType, LibraryExercise, LibraryExerciseDetail } from "@/types/exercise.types";
import { ExerciseHistoryList, LastPerformance } from "@/types/session.types";

/** Exercices de la bibliothèque (triés par nom), filtrés par nom partiel et type. */
export const getLibraryExercises = async (query: { search?: string; type?: ExerciseType } = {}) => {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.type) params.set("type", query.type);
    const qs = params.toString();
    return apiFetchJson<ApiResponse<LibraryExercise[]>>(`/library/exercises${qs ? `?${qs}` : ""}`, { method: "GET" });
};

export const getLibraryExercise = async (id: number) =>
    apiFetchJson<ApiResponse<LibraryExerciseDetail>>(`/library/exercises/${id}`, { method: "GET" });

/** Renomme l'exercice dans toutes les séances (`409` si le nom est déjà pris). */
export const renameLibraryExercise = async (id: number, name: string) =>
    apiFetchJson<ApiResponse<LibraryExercise>>(`/library/exercises/${id}`, { method: "PATCH", json: { name } });

/** `409` si l'exercice est encore utilisé dans une séance. */
export const deleteLibraryExercise = async (id: number) =>
    apiFetchJson<ApiResponse<unknown>>(`/library/exercises/${id}`, { method: "DELETE" });

/** Séances où l'exercice a été réalisé (toutes séances confondues), plus récentes en premier. */
export const getLibraryExerciseHistory = async (id: number, { limit = 20, offset = 0 } = {}) =>
    apiFetchJson<ApiResponse<ExerciseHistoryList>>(`/library/exercises/${id}/history?limit=${limit}&offset=${offset}`, {
        method: "GET",
    });

export const getLibraryLastPerformance = async (id: number) =>
    apiFetchJson<ApiResponse<LastPerformance | null>>(`/library/exercises/${id}/last-performance`, { method: "GET" });

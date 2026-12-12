import { apiFetchJson } from "@/api/config/api.config";
import { ApiResponse } from "@/types/api.types";
import {
    AddSetPayload,
    CreateExercisePayload,
    CreateSettingPayload,
    Exercise,
    ExerciseSet,
    ExerciseSetting,
    PatchExercisePayload,
    PatchSettingPayload,
    PatchSetPayload,
    SetKind,
    SupersetSet,
} from "@/types/exercise.types";
import { ExerciseHistoryList, LastPerformance } from "@/types/session.types";

export const createExercise = async (workoutId: number, payload: CreateExercisePayload) =>
    apiFetchJson<ApiResponse<Exercise>>(`/workouts/${workoutId}/exercises`, { method: "POST", json: payload });

export const getExercise = async (id: number) =>
    apiFetchJson<ApiResponse<Exercise>>(`/exercises/${id}`, { method: "GET" });

export const updateExercise = async (id: number, payload: PatchExercisePayload) =>
    apiFetchJson<ApiResponse<Exercise>>(`/exercises/${id}`, { method: "PATCH", json: payload });

/** Séances où l'exercice a été réalisé, plus récentes en premier. */
export const getExerciseHistory = async (id: number, { limit = 20, offset = 0 } = {}) =>
    apiFetchJson<ApiResponse<ExerciseHistoryList>>(`/exercises/${id}/history?limit=${limit}&offset=${offset}`, { method: "GET" });

/** Séries de la dernière séance où l'exercice a été réalisé (`data: null` si jamais). */
export const getLastPerformance = async (id: number) =>
    apiFetchJson<ApiResponse<LastPerformance | null>>(`/exercises/${id}/last-performance`, { method: "GET" });

export const deleteExercise = async (id: number) =>
    apiFetchJson<ApiResponse<unknown>>(`/exercises/${id}`, { method: "DELETE" });

// --- Séries (sets), drop sets et supersets : même contrat sous /exercises/:id/{kind} ---

/** Ajoute une série en fin de liste ; sans poids/reps, l'API recopie la dernière série. */
export const addSet = async (exerciseId: number, kind: SetKind, payload: AddSetPayload = {}) =>
    apiFetchJson<ApiResponse<ExerciseSet>>(`/exercises/${exerciseId}/${kind}`, { method: "POST", json: payload });

/** Ajoute une série au superset `name` (poids/reps recopiés de sa dernière série). */
export const addSupersetSet = async (exerciseId: number, name: string) =>
    apiFetchJson<ApiResponse<SupersetSet>>(`/exercises/${exerciseId}/supersets`, {
        method: "POST",
        json: { name },
    });

export const updateSetRow = async (exerciseId: number, kind: SetKind, setId: number, payload: PatchSetPayload) =>
    apiFetchJson<ApiResponse<ExerciseSet>>(`/exercises/${exerciseId}/${kind}/${setId}`, {
        method: "PATCH",
        json: payload,
    });

export const deleteSetRow = async (exerciseId: number, kind: SetKind, setId: number) =>
    apiFetchJson<ApiResponse<unknown>>(`/exercises/${exerciseId}/${kind}/${setId}`, { method: "DELETE" });

// --- Réglages machine ---

export const createSetting = async (exerciseId: number, payload: CreateSettingPayload) =>
    apiFetchJson<ApiResponse<ExerciseSetting>>(`/exercises/${exerciseId}/settings`, { method: "POST", json: payload });

export const updateSetting = async (exerciseId: number, settingId: number, payload: PatchSettingPayload) =>
    apiFetchJson<ApiResponse<ExerciseSetting>>(`/exercises/${exerciseId}/settings/${settingId}`, {
        method: "PATCH",
        json: payload,
    });

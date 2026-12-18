import { apiFetchJson } from "@/api/config/api.config";
import { ApiResponse } from "@/types/api.types";
import { Workout, WorkoutDetail, WorkoutPayload, WorkoutSummary } from "@/types/workout.types";
import { WorkoutSessionPayload, WorkoutSessionRecord } from "@/types/session.types";

/** Sans `splitId` : séances du split actif. */
export const getWorkouts = async (splitId?: number) =>
    apiFetchJson<ApiResponse<WorkoutSummary[]>>(splitId ? `/workouts?split_id=${splitId}` : "/workouts", {
        method: "GET",
    });

export const getWorkout = async (id: number) =>
    apiFetchJson<ApiResponse<WorkoutDetail>>(`/workouts/${id}`, { method: "GET" });

export const createWorkout = async (payload: WorkoutPayload) =>
    apiFetchJson<ApiResponse<Workout>>("/workouts", { method: "POST", json: payload });

export const updateWorkout = async (id: number, payload: Partial<WorkoutPayload>) =>
    apiFetchJson<ApiResponse<Workout>>(`/workouts/${id}`, { method: "PATCH", json: payload });

export const deleteWorkout = async (id: number) =>
    apiFetchJson<ApiResponse<{ id: number }>>(`/workouts/${id}`, { method: "DELETE" });

export const createWorkoutSession = async (workoutId: number, payload: WorkoutSessionPayload) =>
    apiFetchJson<ApiResponse<WorkoutSessionRecord>>(`/workouts/${workoutId}/sessions`, {
        method: "POST",
        json: payload,
    });

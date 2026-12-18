"use client";

import { useCallback, useEffect, useState } from "react";
import { getWorkout } from "@/api/services/workout.service";
import { WorkoutDetail } from "@/types/workout.types";
import { getErrorMessage } from "@/api/config/api.config";
import { useRefreshOnDrop } from "@/hooks/useRefreshOnDrop";

/** Séance complète avec ses exercices (`GET /workouts/:id`). */
export const useWorkout = (workoutId: number) => {
    const [workout, setWorkout] = useState<WorkoutDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(
        async (silent = false) => {
            if (!Number.isInteger(workoutId) || workoutId <= 0) {
                setError("Séance introuvable.");
                setLoading(false);
                return;
            }
            if (!silent) setLoading(true);
            setError(null);
            try {
                const res = await getWorkout(workoutId);
                setWorkout({
                    ...res.data,
                    exercises: [...(res.data.exercises ?? [])].sort((a, b) => a.position - b.position),
                });
            } catch (err) {
                setError(getErrorMessage(err, "Impossible de charger la séance."));
            } finally {
                setLoading(false);
            }
        },
        [workoutId]
    );

    useEffect(() => {
        load();
    }, [load]);
    useRefreshOnDrop(() => load(true));

    return { workout, setWorkout, loading, error, refresh: (silent = true) => load(silent) };
};

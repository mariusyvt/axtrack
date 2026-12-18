"use client";

import { useCallback, useEffect, useState } from "react";
import { getWorkouts } from "@/api/services/workout.service";
import { WorkoutSummary } from "@/types/workout.types";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/api/config/api.config";
import { useRefreshOnDrop } from "@/hooks/useRefreshOnDrop";

let cache: WorkoutSummary[] | null = null;
let inflight: Promise<WorkoutSummary[]> | null = null;

const fetchWorkouts = (): Promise<WorkoutSummary[]> => {
    if (cache) return Promise.resolve(cache);
    if (inflight) return inflight;

    inflight = getWorkouts()
        .then((res) => {
            cache = res.data ?? [];
            inflight = null;
            return cache;
        })
        .catch((err) => {
            inflight = null;
            throw err;
        });

    return inflight;
};

/** À appeler après toute création / modification / suppression de séance. */
export const invalidateWorkoutsCache = () => {
    cache = null;
    inflight = null;
};

/** Liste des séances de l'utilisateur (`GET /workouts`), partagée entre l'accueil et l'onglet Séance. */
export const useWorkouts = () => {
    const { isAuthenticated } = useAuth();
    const [workouts, setWorkouts] = useState<WorkoutSummary[]>(cache ?? []);
    const [loading, setLoading] = useState(!cache);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(
        async (force = false) => {
            if (!isAuthenticated) return;
            if (force) invalidateWorkoutsCache();
            setLoading(!cache);
            setError(null);
            try {
                setWorkouts(await fetchWorkouts());
            } catch (err) {
                setError(getErrorMessage(err, "Impossible de charger les séances."));
            } finally {
                setLoading(false);
            }
        },
        [isAuthenticated]
    );

    useEffect(() => {
        load();
    }, [load]);
    useRefreshOnDrop(() => load(true));

    return { workouts, loading, error, refresh: () => load(true) };
};

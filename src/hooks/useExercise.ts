"use client";

import { useCallback, useEffect, useState } from "react";
import { getExercise } from "@/api/services/exercise.service";
import { Exercise } from "@/types/exercise.types";
import { getErrorMessage } from "@/api/config/api.config";
import { useRefreshOnDrop } from "@/hooks/useRefreshOnDrop";

/** Exercice complet : séries, drop sets, supersets et réglages (`GET /exercises/:id`). */
export const useExercise = (exerciseId: number) => {
    const [exercise, setExercise] = useState<Exercise | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(
        async (silent = false): Promise<Exercise | null> => {
            if (!Number.isInteger(exerciseId) || exerciseId <= 0) {
                setError("Exercice introuvable.");
                setLoading(false);
                return null;
            }
            if (!silent) setLoading(true);
            setError(null);
            try {
                const res = await getExercise(exerciseId);
                setExercise(res.data);
                return res.data;
            } catch (err) {
                setError(getErrorMessage(err, "Impossible de charger l'exercice."));
                return null;
            } finally {
                setLoading(false);
            }
        },
        [exerciseId]
    );

    useEffect(() => {
        load();
    }, [load]);
    useRefreshOnDrop(() => load(true));

    return { exercise, setExercise, loading, error, refresh: (silent = true) => load(silent) };
};

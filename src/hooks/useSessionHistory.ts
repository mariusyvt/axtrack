"use client";

import { useEffect, useState } from "react";
import { getLastPerformance } from "@/api/services/exercise.service";
import { getSessions } from "@/api/services/session.service";
import { LastPerformance, WorkoutSessionRecord } from "@/types/session.types";

/** Dernière séance où l'exercice a été réalisé. Information secondaire : une erreur réseau donne `null`. */
export const useLastPerformance = (exerciseId: number) => {
    const [last, setLast] = useState<LastPerformance | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLast(null);
        if (!Number.isInteger(exerciseId) || exerciseId <= 0) return;
        getLastPerformance(exerciseId)
            .then((res) => !cancelled && setLast(res.data))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [exerciseId]);

    return last;
};

/** Dernière séance enregistrée pour un entraînement (`null` si aucune ou en cas d'erreur). */
export const useLastSession = (workoutId: number) => {
    const [last, setLast] = useState<WorkoutSessionRecord | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLast(null);
        if (!Number.isInteger(workoutId) || workoutId <= 0) return;
        getSessions({ workout_id: workoutId, limit: 1 })
            .then((res) => !cancelled && setLast(res.data.items[0] ?? null))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [workoutId]);

    return last;
};

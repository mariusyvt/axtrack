"use client";

import { useCallback, useEffect, useState } from "react";
import { readCheckedSets, writeCheckedSets } from "@/utils/storage.utils";

/** Séries cochées d'un exercice, persistées en localStorage tant que la séance est en cours. */
export const useCheckedSets = (exerciseId: number) => {
    const [checked, setChecked] = useState<number[]>([]);

    useEffect(() => {
        setChecked(readCheckedSets(exerciseId));
    }, [exerciseId]);

    const toggle = useCallback(
        (setId: number) => {
            setChecked((current) => {
                const next = current.includes(setId) ? current.filter((id) => id !== setId) : [...current, setId];
                writeCheckedSets(exerciseId, next);
                return next;
            });
        },
        [exerciseId]
    );

    /** Retire les identifiants qui n'existent plus (série supprimée). */
    const prune = useCallback(
        (existingIds: number[]) => {
            setChecked((current) => {
                const next = current.filter((id) => existingIds.includes(id));
                if (next.length === current.length) return current;
                writeCheckedSets(exerciseId, next);
                return next;
            });
        },
        [exerciseId]
    );

    /** Relit les séries cochées (identifiants remplacés après un ajout hors ligne). */
    const reload = useCallback(() => setChecked(readCheckedSets(exerciseId)), [exerciseId]);

    return { checked, toggle, prune, reload };
};

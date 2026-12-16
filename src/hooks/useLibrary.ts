"use client";

import { useEffect, useState } from "react";
import { getLibraryExercise, getLibraryExercises } from "@/api/services/library.service";
import { LibraryExercise, LibraryExerciseDetail } from "@/types/exercise.types";

/** Bibliothèque complète (suggestions). Secondaire : liste vide en cas d'erreur. */
export const useLibraryExercises = (enabled = true) => {
    const [exercises, setExercises] = useState<LibraryExercise[]>([]);

    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        getLibraryExercises()
            .then((res) => !cancelled && setExercises(res.data ?? []))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [enabled]);

    return exercises;
};

/** Exercice de la bibliothèque (utilisations, réglages). Secondaire : `null` en cas d'erreur. */
export const useLibraryExercise = (id: number | null | undefined) => {
    const [exercise, setExercise] = useState<LibraryExerciseDetail | null>(null);

    useEffect(() => {
        let cancelled = false;
        setExercise(null);
        if (!id || !Number.isInteger(id) || id <= 0) return;
        getLibraryExercise(id)
            .then((res) => !cancelled && setExercise(res.data))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [id]);

    return exercise;
};

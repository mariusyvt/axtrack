"use client";

import { useCallback, useContext } from "react";
import { RestTimerContext } from "@/context/RestTimerContext";

/** Minuteur de repos de l'exercice `exerciseId` (état global, cf. `RestTimerProvider`). */
export const useRestTimer = (exerciseId: number, durationSeconds: number) => {
    const context = useContext(RestTimerContext);
    if (!context) {
        throw new Error("useRestTimer must be used within a RestTimerProvider");
    }
    const { timer, remaining, start: startTimer, stop } = context;

    const running = timer?.exerciseId === exerciseId;
    const start = useCallback(() => startTimer(exerciseId, durationSeconds), [startTimer, exerciseId, durationSeconds]);

    return {
        running,
        remaining: running ? remaining : durationSeconds,
        /** Durée du repos lancé (peut différer si le réglage de l'exercice a changé entre-temps). */
        total: running ? timer.durationSeconds : durationSeconds,
        start,
        stop,
    };
};

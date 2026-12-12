"use client";

import { createContext, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useFeedback } from "@/hooks/useFeedback";
import { readJson, removeKey, writeJson } from "@/utils/storage.utils";
import { STORAGE_KEYS } from "@/utils/constants";
import { getRestRemaining } from "@/utils/rest-timer.utils";

const TICK_MS = 250;

export interface ActiveRestTimer {
    exerciseId: number;
    durationSeconds: number;
    /** Heure de fin (ms) : reste juste si l'onglet est mis en veille. */
    endAt: number;
}

export interface RestTimerContextType {
    timer: ActiveRestTimer | null;
    /** Secondes restantes du minuteur en cours (0 sans minuteur). */
    remaining: number;
    start: (exerciseId: number, durationSeconds: number) => void;
    stop: () => void;
}

export const RestTimerContext = createContext<RestTimerContextType | null>(null);

const persist = (timer: ActiveRestTimer | null) => {
    if (timer) writeJson(STORAGE_KEYS.restTimer, timer);
    else removeKey(STORAGE_KEYS.restTimer);
};

/**
 * Minuteur de repos global (un seul à la fois) : survit à la navigation entre pages
 * (ex. retour sur la séance pour la lancer) et au rechargement de la PWA.
 */
export const RestTimerProvider = ({ children }: { children: ReactNode }) => {
    const userId = useAuth().user?.id ?? null;
    const { toast } = useFeedback();
    const [timer, setTimer] = useState<ActiveRestTimer | null>(null);
    const [now, setNow] = useState(() => Date.now());

    // Relu à chaque changement d'utilisateur ; un repos déjà terminé (PWA rouverte plus tard) est oublié sans alerte.
    useEffect(() => {
        const stored = userId ? readJson<ActiveRestTimer>(STORAGE_KEYS.restTimer) : null;
        const current = Date.now();
        if (stored && stored.endAt <= current) removeKey(STORAGE_KEYS.restTimer);
        setNow(current);
        setTimer(stored && stored.endAt > current ? stored : null);
    }, [userId]);

    useEffect(() => {
        if (!timer) return;
        const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
        return () => window.clearInterval(id);
    }, [timer]);

    const remaining = timer ? getRestRemaining(timer.endAt, now) : 0;

    useEffect(() => {
        if (!timer || remaining > 0) return;
        persist(null);
        setTimer(null);
        if (typeof navigator !== "undefined") navigator.vibrate?.([200, 100, 200]);
        toast("Repos terminé");
    }, [timer, remaining, toast]);

    const start = useCallback((exerciseId: number, durationSeconds: number) => {
        const startedAt = Date.now();
        const next = { exerciseId, durationSeconds, endAt: startedAt + durationSeconds * 1000 };
        persist(next);
        setNow(startedAt);
        setTimer(next);
    }, []);

    const stop = useCallback(() => {
        persist(null);
        setTimer(null);
    }, []);

    const value = useMemo(() => ({ timer, remaining, start, stop }), [timer, remaining, start, stop]);

    return <RestTimerContext.Provider value={value}>{children}</RestTimerContext.Provider>;
};

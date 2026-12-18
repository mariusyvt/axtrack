"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/api/config/api.config";
import { getLibraryExerciseHistory } from "@/api/services/library.service";
import { getPerformedExercises, getSession, getSessions } from "@/api/services/session.service";
import { ExerciseHistoryEntry, PerformedExercise, WorkoutSessionRecord } from "@/types/session.types";
import { computeWeekStats, WeekStats } from "@/utils/stats.utils";
import { getMonthStart } from "@/utils/history.utils";

const PAGE_SIZE = 20;

type PageFetcher<T> = (offset: number) => Promise<{ items: T[]; total: number }>;

/** Liste paginée (« Voir plus ») rechargée quand `fetchPage` change. */
const usePaginated = <T>(fetchPage: PageFetcher<T> | null) => {
    const [items, setItems] = useState<T[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Ignore les réponses d'un filtre précédent.
    const generation = useRef(0);

    const reload = useCallback(async () => {
        const gen = ++generation.current;
        setItems([]);
        setTotal(0);
        setError(null);
        if (!fetchPage) return setLoading(false);
        setLoading(true);
        try {
            const page = await fetchPage(0);
            if (gen !== generation.current) return;
            setItems(page.items);
            setTotal(page.total);
        } catch (err) {
            if (gen === generation.current) setError(getErrorMessage(err, "Impossible de charger l'historique."));
        } finally {
            if (gen === generation.current) setLoading(false);
        }
    }, [fetchPage]);

    const loadMore = async () => {
        if (!fetchPage || loadingMore) return;
        const gen = generation.current;
        setLoadingMore(true);
        try {
            const page = await fetchPage(items.length);
            if (gen !== generation.current) return;
            setItems((prev) => [...prev, ...page.items]);
            setTotal(page.total);
        } catch (err) {
            if (gen === generation.current) setError(getErrorMessage(err, "Impossible de charger la suite."));
        } finally {
            setLoadingMore(false);
        }
    };

    useEffect(() => {
        reload();
    }, [reload]);

    return { items, total, loading, loadingMore, error, hasMore: items.length < total, loadMore, reload };
};

/** Séances réalisées (toutes ou d'un entraînement), plus récentes en premier. */
export const useSessionsHistory = (workoutId: number | null) => {
    const fetchPage = useCallback<PageFetcher<WorkoutSessionRecord>>(
        async (offset) => (await getSessions({ workout_id: workoutId ?? undefined, limit: PAGE_SIZE, offset })).data,
        [workoutId]
    );
    return usePaginated(fetchPage);
};

/** Séances où l'exercice a été réalisé. */
/** Historique d'un exercice de la bibliothèque, toutes séances confondues. */
export const useExerciseHistory = (libraryExerciseId: number | null) => {
    const fetchPage = useCallback<PageFetcher<ExerciseHistoryEntry>>(
        async (offset) => (await getLibraryExerciseHistory(libraryExerciseId!, { limit: PAGE_SIZE, offset })).data,
        [libraryExerciseId]
    );
    return usePaginated(libraryExerciseId ? fetchPage : null);
};

/** Totaux du mois en cours (toutes séances ou un entraînement). Secondaire : `null` en cas d'erreur. */
export const useMonthStats = (workoutId: number | null) => {
    const [stats, setStats] = useState<WeekStats | null>(null);

    useEffect(() => {
        let cancelled = false;
        setStats(null);
        getSessions({ from: getMonthStart().toISOString(), workout_id: workoutId ?? undefined, limit: 100 })
            .then((res) => !cancelled && setStats(computeWeekStats(res.data.items ?? [])))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [workoutId]);

    return stats;
};

/** Dernières séances (aperçu de l'accueil). Secondaire : liste vide en cas d'erreur. */
export const useRecentSessions = (limit: number) => {
    const [sessions, setSessions] = useState<WorkoutSessionRecord[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        getSessions({ limit })
            .then((res) => !cancelled && setSessions(res.data.items ?? []))
            .catch(() => undefined)
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [limit]);

    return { sessions, loading };
};

export const usePerformedExercises = () => {
    const [exercises, setExercises] = useState<PerformedExercise[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setExercises((await getPerformedExercises()).data ?? []);
        } catch (err) {
            setError(getErrorMessage(err, "Impossible de charger les exercices."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    return { exercises, loading, error, reload: load };
};

export const useSessionDetail = (sessionId: number) => {
    const [session, setSession] = useState<WorkoutSessionRecord | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setSession((await getSession(sessionId)).data);
        } catch (err) {
            setError(getErrorMessage(err, "Impossible de charger la séance."));
        } finally {
            setLoading(false);
        }
    }, [sessionId]);

    useEffect(() => {
        if (Number.isInteger(sessionId) && sessionId !== 0) load();
        else {
            setLoading(false);
            setError("Séance introuvable.");
        }
    }, [sessionId, load]);

    return { session, loading, error, reload: load };
};

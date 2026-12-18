"use client";

import { useCallback, useEffect, useState } from "react";
import { getSplits } from "@/api/services/split.service";
import { Split } from "@/types/split.types";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/api/config/api.config";
import { useRefreshOnDrop } from "@/hooks/useRefreshOnDrop";

let cache: Split[] | null = null;

/** Splits de l'utilisateur (`GET /splits`, le split actif en premier). */
export const useSplits = () => {
    const { isAuthenticated } = useAuth();
    const [splits, setSplits] = useState<Split[]>(cache ?? []);
    const [error, setError] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        if (!isAuthenticated) return;
        setError(null);
        try {
            cache = (await getSplits()).data ?? [];
            setSplits(cache);
        } catch (err) {
            setError(getErrorMessage(err, "Impossible de charger les splits."));
        }
    }, [isAuthenticated]);

    useEffect(() => {
        refresh();
    }, [refresh]);
    useRefreshOnDrop(refresh);

    const active = splits.find((s) => s.is_active) ?? null;

    return { splits, active, error, refresh };
};

"use client";

import { useEffect, useRef } from "react";
import { onOpDropped } from "@/api/offline/sync";

/** Recharge l'écran quand une modification faite hors ligne est refusée par l'API (l'affichage revient au serveur). */
export const useRefreshOnDrop = (refresh: () => unknown) => {
    const latest = useRef(refresh);
    useEffect(() => {
        latest.current = refresh;
    });
    useEffect(() => onOpDropped(() => void latest.current()), []);
};

"use client";

import { useEffect } from "react";
import { onOpDropped, startOfflineSync } from "@/api/offline/sync";
import { warmOfflineCache } from "@/api/offline/prefetch";
import { requestPersistentStorage } from "@/api/offline/persist";
import { useFeedback } from "@/hooks/useFeedback";

/** Envoie en arrière-plan les modifications faites sans réseau ; rien n'est affiché sauf un refus de l'API. */
export default function OfflineSync() {
    const { toast } = useFeedback();

    useEffect(() => {
        const stop = startOfflineSync();
        void requestPersistentStorage();
        const unsubscribe = onOpDropped(() => toast("Une modification n'a pas pu être enregistrée, elle a été annulée", "error"));
        const warm = () => {
            if (document.visibilityState === "visible") void warmOfflineCache();
        };
        warm();
        document.addEventListener("visibilitychange", warm);
        window.addEventListener("online", warm);
        return () => {
            unsubscribe();
            stop();
            document.removeEventListener("visibilitychange", warm);
            window.removeEventListener("online", warm);
        };
    }, [toast]);

    return null;
}

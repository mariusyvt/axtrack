import { isStandalone } from "@/utils/install.utils";

/**
 * Demande au navigateur de ne pas effacer les données de l'app (cache hors ligne, modifications en attente)
 * quand l'espace manque ou après quelques jours sans ouverture (Safari / iOS).
 * Seulement pour l'app installée : accordé sans question, alors que Firefox afficherait une demande dans un onglet.
 */
export const requestPersistentStorage = async () => {
    if (typeof navigator === "undefined" || !navigator.storage?.persist || !isStandalone()) return;
    try {
        if (!(await navigator.storage.persisted())) await navigator.storage.persist();
    } catch {
        // best effort
    }
};

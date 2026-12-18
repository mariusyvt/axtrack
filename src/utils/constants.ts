
/** Clés localStorage. */
export const STORAGE_KEYS = {
    activeSession: "axtrack.active-session",
    restTimer: "axtrack.rest-timer",
    checkedPrefix: "axtrack.checked.",
    workoutsSort: "axtrack.workouts-sort",
    // Mode hors ligne : utilisateur courant, réponses GET en cache et modifications en attente (par utilisateur).
    offlineUser: "axtrack.offline-user",
    cachePrefix: "axtrack.cache.",
    cacheIndexPrefix: "axtrack.cache-index.",
    outboxPrefix: "axtrack.outbox.",
    /** Identifiants temporaires (séries ajoutées hors ligne) → identifiants attribués par l'API. */
    outboxIdsPrefix: "axtrack.outbox-ids.",
    // Conservée à la déconnexion (clearLocalData ne vide que la séance, le repos et les séries cochées).
    installPromptDismissedAt: "axtrack.install-prompt.dismissed-at",
} as const;

/** Contact affiché dans les pages légales (accessibles sans compte). */
export const LEGAL_CONTACT_EMAIL = "contact@axtrack.fr";

/** Pages légales publiques (landing, inscription) : accessibles sans compte, sur tous les appareils. */
export const LEGAL_LINKS = [
    { href: "/legal/mentions-legales", label: "Mentions légales" },
    { href: "/legal/cgu", label: "CGU" },
    { href: "/legal/confidentialite", label: "Confidentialité" },
] as const;

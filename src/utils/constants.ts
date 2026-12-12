
/** Clés localStorage. */
export const STORAGE_KEYS = {
    activeSession: "axtrack.active-session",
    restTimer: "axtrack.rest-timer",
    checkedPrefix: "axtrack.checked.",
    workoutsSort: "axtrack.workouts-sort",
    // Conservée à la déconnexion (clearLocalData ne vide que la séance, le repos et les séries cochées).
    installPromptDismissedAt: "axtrack.install-prompt.dismissed-at",
} as const;
